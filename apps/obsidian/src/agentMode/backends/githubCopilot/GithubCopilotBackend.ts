import type { App } from "obsidian";
import { getSettings } from "@/settings/model";
import type { AcpBackend, AcpListedModels, AcpSpawnDescriptor } from "@/agentMode/acp/types";
import { logWarn } from "@/logger";
import { buildSimpleSpawnDescriptor } from "@/agentMode/backends/shared/simpleBinaryBackend";
import { buildAgentSystemPrompt } from "@/agentMode/backends/shared/agentSystemPrompt";
import { pythonUtf8Env } from "@/agentMode/backends/shared/pythonUtf8Env";
import {
  buildBuiltinSkillEnv,
  sanitizeBuiltinSkillEnvOverrides,
} from "@/agentMode/backends/shared/builtinSkillEnv";
import { resolveGithubCopilotBinary } from "./githubCopilotBinary";
import {
  appendInstructionsDir,
  GITHUB_COPILOT_INSTRUCTIONS_ENV,
  writeGithubCopilotInstructions,
} from "./githubCopilotInstructions";
import {
  githubCopilotStartModel,
  requestGithubCopilotModelList,
  toGithubCopilotListedModels,
} from "./githubCopilotModels";

export const GITHUB_COPILOT_ACP_ARGS: readonly string[] = Object.freeze(["--acp", "--stdio"]);

export const GITHUB_COPILOT_NOT_SET_UP =
  "GitHub Copilot CLI isn't set up. Install or detect it in Settings → Copilot → Basic → Agents.";

export class GithubCopilotBackend implements AcpBackend {
  readonly id = "githubCopilot" as const;
  readonly displayName = "GitHub Copilot";

  private spawned: { descriptor: AcpSpawnDescriptor; cwd: string } | null = null;

  constructor(
    private readonly app: App,
    private readonly clientVersion = ""
  ) {}

  async buildSpawnDescriptor(ctx: { vaultBasePath: string }): Promise<AcpSpawnDescriptor> {
    const settings = getSettings();
    const descriptor = buildSimpleSpawnDescriptor(
      resolveGithubCopilotBinary(settings) ?? undefined,
      GITHUB_COPILOT_NOT_SET_UP,
      sanitizeBuiltinSkillEnvOverrides(settings.agentMode?.backends?.githubCopilot?.envOverrides),
      {
        ...pythonUtf8Env(),
        ...(await buildBuiltinSkillEnv(this.clientVersion)),
      }
    );
    const instructionsDir = await writeGithubCopilotInstructions(
      ctx.vaultBasePath,
      buildAgentSystemPrompt(this.id, this.app)
    );
    descriptor.env[GITHUB_COPILOT_INSTRUCTIONS_ENV] = appendInstructionsDir(
      descriptor.env[GITHUB_COPILOT_INSTRUCTIONS_ENV],
      instructionsDir
    );
    const spawned = {
      ...descriptor,
      args: [...GITHUB_COPILOT_ACP_ARGS, "--model", githubCopilotStartModel(descriptor.env)],
    };
    this.spawned = { descriptor: spawned, cwd: ctx.vaultBasePath };
    return spawned;
  }

  async listModels(): Promise<AcpListedModels> {
    if (!this.spawned) throw new Error("GitHub Copilot CLI has not started.");
    const { descriptor, cwd } = this.spawned;
    const startModel = githubCopilotStartModel(descriptor.env);
    try {
      return toGithubCopilotListedModels(
        await requestGithubCopilotModelList(descriptor, cwd),
        startModel
      );
    } catch (error) {
      logWarn("[AgentMode] GitHub Copilot model list unavailable; offering Auto only", error);
      return toGithubCopilotListedModels(null, startModel);
    }
  }
}
