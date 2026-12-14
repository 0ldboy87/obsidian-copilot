import { requireNodeModule } from "@/utils/desktopRuntime";
import type { AcpListedModel, AcpListedModels, AcpSpawnDescriptor } from "@/agentMode/acp/types";

export const GITHUB_COPILOT_AUTO_MODEL = "auto";
export const GITHUB_COPILOT_HEADLESS_ARGS: readonly string[] = Object.freeze([
  "--headless",
  "--no-auto-update",
  "--stdio",
]);
const MODEL_LIST_TIMEOUT_MS = 20_000;

interface AutoTier {
  id?: unknown;
  description?: unknown;
}

interface ModelListResult {
  models?: unknown;
  auto?: { defaultTier?: unknown; tiers?: unknown };
}

interface CopilotModel {
  id?: unknown;
  name?: unknown;
  policy?: { state?: unknown };
}

export function githubCopilotStartModel(env: NodeJS.ProcessEnv): string {
  return env.COPILOT_MODEL?.trim() || GITHUB_COPILOT_AUTO_MODEL;
}

function autoModel(result: ModelListResult | null): AcpListedModel {
  const tiers = Array.isArray(result?.auto?.tiers) ? (result.auto.tiers as AutoTier[]) : [];
  const defaultTier = tiers.find((tier) => tier.id === result?.auto?.defaultTier);
  return {
    id: GITHUB_COPILOT_AUTO_MODEL,
    name: "Auto",
    ...(typeof defaultTier?.description === "string"
      ? { description: defaultTier.description }
      : {}),
  };
}

export function toGithubCopilotListedModels(
  result: unknown,
  currentModelId: string
): AcpListedModels {
  const list = result && typeof result === "object" ? (result as ModelListResult) : null;
  const reported = Array.isArray(list?.models) ? (list.models as CopilotModel[]) : [];
  const models: AcpListedModel[] = [autoModel(list)];
  for (const model of reported) {
    if (typeof model.id !== "string" || model.id === GITHUB_COPILOT_AUTO_MODEL) continue;
    if (model.policy?.state === "disabled") continue;
    models.push({ id: model.id, name: typeof model.name === "string" ? model.name : model.id });
  }
  if (!models.some((model) => model.id === currentModelId)) {
    models.push({ id: currentModelId, name: currentModelId });
  }
  return { currentModelId, models };
}

export function encodeRpcFrame(message: unknown): string {
  const body = JSON.stringify(message);
  return `Content-Length: ${new TextEncoder().encode(body).length}\r\n\r\n${body}`;
}

export class RpcFrameReader {
  private buffer: Uint8Array = new Uint8Array(0);

  push(chunk: Uint8Array): unknown[] {
    const merged = new Uint8Array(this.buffer.length + chunk.length);
    merged.set(this.buffer);
    merged.set(chunk, this.buffer.length);
    this.buffer = merged;
    const messages: unknown[] = [];
    const decoder = new TextDecoder();
    for (;;) {
      const headerEnd = indexOfHeaderEnd(this.buffer);
      if (headerEnd < 0) return messages;
      const header = decoder.decode(this.buffer.subarray(0, headerEnd));
      const length = Number(/Content-Length:\s*(\d+)/i.exec(header)?.[1]);
      if (!Number.isFinite(length)) throw new Error(`Malformed frame header: ${header}`);
      const bodyStart = headerEnd + 4;
      if (this.buffer.length < bodyStart + length) return messages;
      messages.push(
        JSON.parse(decoder.decode(this.buffer.subarray(bodyStart, bodyStart + length)))
      );
      this.buffer = this.buffer.slice(bodyStart + length);
    }
  }
}

function indexOfHeaderEnd(buffer: Uint8Array): number {
  for (let i = 0; i + 3 < buffer.length; i++) {
    if (buffer[i] === 13 && buffer[i + 1] === 10 && buffer[i + 2] === 13 && buffer[i + 3] === 10) {
      return i;
    }
  }
  return -1;
}

interface RpcReply {
  id?: unknown;
  result?: unknown;
  error?: { message?: unknown };
}

export function requestGithubCopilotModelList(
  spawn: Pick<AcpSpawnDescriptor, "command" | "env">,
  cwd: string
): Promise<unknown> {
  const { spawn: spawnProcess } =
    requireNodeModule<typeof import("node:child_process")>("child_process");
  const child = spawnProcess(spawn.command, [...GITHUB_COPILOT_HEADLESS_ARGS], {
    cwd,
    env: spawn.env,
    stdio: ["pipe", "pipe", "ignore"],
  });
  const reader = new RpcFrameReader();
  const send = (id: number, method: string): void => {
    child.stdin.write(encodeRpcFrame({ jsonrpc: "2.0", id, method, params: {} }));
  };
  return new Promise<unknown>((resolve, reject) => {
    const timer = window.setTimeout(
      () => finish(new Error("GitHub Copilot CLI did not list its models in time.")),
      MODEL_LIST_TIMEOUT_MS
    );
    let settled = false;
    function finish(error: Error | null, result?: unknown): void {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      child.kill();
      if (error) reject(error);
      else resolve(result);
    }
    child.on("error", (error: Error) => finish(error));
    child.on("exit", () => finish(new Error("GitHub Copilot CLI exited before listing models.")));
    child.stdout.on("data", (chunk: Uint8Array) => {
      let replies: unknown[];
      try {
        replies = reader.push(chunk);
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      for (const reply of replies as RpcReply[]) {
        if (reply.error) {
          const message = reply.error.message;
          finish(
            new Error(
              typeof message === "string" ? message : "GitHub Copilot CLI returned an error."
            )
          );
        } else if (reply.id === 1) {
          send(2, "models.list");
        } else if (reply.id === 2) {
          finish(null, reply.result);
        }
      }
    });
    send(1, "connect");
  });
}
