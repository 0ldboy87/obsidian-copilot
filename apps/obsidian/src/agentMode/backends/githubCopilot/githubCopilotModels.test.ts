import { EventEmitter } from "node:events";
import {
  encodeRpcFrame,
  githubCopilotStartModel,
  requestGithubCopilotModelList,
  RpcFrameReader,
  toGithubCopilotListedModels,
} from "./githubCopilotModels";

class FakeCli extends EventEmitter {
  readonly stdout = new EventEmitter();
  readonly written: unknown[] = [];
  readonly reader = new RpcFrameReader();
  kill = jest.fn();
  readonly stdin = {
    write: (frame: string) => {
      for (const message of this.reader.push(new TextEncoder().encode(frame))) {
        this.written.push(message);
        this.onRequest(message as { id: number; method: string });
      }
    },
  };

  constructor(private readonly onRequest: (request: { id: number; method: string }) => void) {
    super();
  }

  reply(message: unknown): void {
    this.stdout.emit("data", new TextEncoder().encode(encodeRpcFrame(message)));
  }
}

let fakeCli: FakeCli;
const mockSpawn = jest.fn(() => fakeCli);
jest.mock("@/utils/desktopRuntime", () => ({
  requireNodeModule: () => ({ spawn: mockSpawn }),
}));

const MODEL_LIST = {
  models: [
    { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5", policy: { state: "enabled" } },
    { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", policy: { state: "disabled" } },
    { id: "gemini-4-neon", name: "Gemini 4 Neon" },
  ],
  auto: {
    defaultTier: "balance",
    tiers: [
      { id: "balance", description: "Everyday coding." },
      { id: "hydrafusion", description: "Hard tasks." },
    ],
  },
};

describe("githubCopilotModels", () => {
  describe("githubCopilotStartModel()", () => {
    it("starts on Auto when no model is configured", () => {
      expect(githubCopilotStartModel({})).toBe("auto");
      expect(githubCopilotStartModel({ COPILOT_MODEL: "  " })).toBe("auto");
    });

    it("starts on the model named in COPILOT_MODEL", () => {
      expect(githubCopilotStartModel({ COPILOT_MODEL: " gpt-6.2-sol " })).toBe("gpt-6.2-sol");
    });
  });

  describe("toGithubCopilotListedModels()", () => {
    it("offers Auto first, then every model the plan does not disable", () => {
      expect(toGithubCopilotListedModels(MODEL_LIST, "auto")).toEqual({
        currentModelId: "auto",
        models: [
          { id: "auto", name: "Auto", description: "Everyday coding." },
          { id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5" },
          { id: "gemini-4-neon", name: "Gemini 4 Neon" },
        ],
      });
    });

    it("offers only Auto to an account without a subscription, whose model list is empty", () => {
      expect(
        toGithubCopilotListedModels({ models: [], auto: MODEL_LIST.auto }, "auto").models
      ).toEqual([{ id: "auto", name: "Auto", description: "Everyday coding." }]);
    });

    it("offers only Auto when the CLI's answer is missing", () => {
      expect(toGithubCopilotListedModels(null, "auto").models).toEqual([
        { id: "auto", name: "Auto" },
      ]);
    });

    it("keeps a configured start model the CLI did not list, so the picker shows what runs", () => {
      expect(toGithubCopilotListedModels(null, "my-model").models).toEqual([
        { id: "auto", name: "Auto" },
        { id: "my-model", name: "my-model" },
      ]);
    });
  });

  describe("encodeRpcFrame()", () => {
    it("prefixes the JSON body with its byte length", () => {
      expect(encodeRpcFrame({ a: "é" })).toBe('Content-Length: 10\r\n\r\n{"a":"é"}');
    });
  });

  describe("RpcFrameReader", () => {
    describe("push()", () => {
      it("returns each message once its whole frame has arrived", () => {
        const reader = new RpcFrameReader();
        const bytes = new TextEncoder().encode(
          encodeRpcFrame({ id: 1 }) + encodeRpcFrame({ id: 2 })
        );
        expect(reader.push(bytes.subarray(0, 10))).toEqual([]);
        expect(reader.push(bytes.subarray(10, 30))).toEqual([{ id: 1 }]);
        expect(reader.push(bytes.subarray(30))).toEqual([{ id: 2 }]);
      });

      it("rejects a frame header without a length", () => {
        expect(() =>
          new RpcFrameReader().push(new TextEncoder().encode("Bogus: 1\r\n\r\n{}"))
        ).toThrow("Malformed frame header");
      });
    });
  });

  describe("requestGithubCopilotModelList()", () => {
    it("connects to the headless CLI, then returns its model list and stops it", async () => {
      fakeCli = new FakeCli((request) => {
        fakeCli.reply({
          jsonrpc: "2.0",
          id: request.id,
          result: request.id === 1 ? { ok: true } : MODEL_LIST,
        });
      });
      const result = await requestGithubCopilotModelList(
        { command: "/bin/copilot", env: { A: "1" } },
        "/vault"
      );
      expect(result).toEqual(MODEL_LIST);
      expect(mockSpawn).toHaveBeenCalledWith(
        "/bin/copilot",
        ["--headless", "--no-auto-update", "--stdio"],
        expect.objectContaining({ cwd: "/vault", env: { A: "1" } })
      );
      expect(fakeCli.written.map((m) => (m as { method: string }).method)).toEqual([
        "connect",
        "models.list",
      ]);
      expect(fakeCli.kill).toHaveBeenCalled();
    });

    it("fails with the CLI's error message when a request is refused", async () => {
      fakeCli = new FakeCli((request) => {
        fakeCli.reply({ jsonrpc: "2.0", id: request.id, error: { message: "not signed in" } });
      });
      await expect(
        requestGithubCopilotModelList({ command: "/bin/copilot", env: {} }, "/vault")
      ).rejects.toThrow("not signed in");
    });

    it("fails when the CLI exits before answering", async () => {
      fakeCli = new FakeCli(() => fakeCli.emit("exit", 1));
      await expect(
        requestGithubCopilotModelList({ command: "/bin/copilot", env: {} }, "/vault")
      ).rejects.toThrow("exited before listing models");
    });
  });
});
