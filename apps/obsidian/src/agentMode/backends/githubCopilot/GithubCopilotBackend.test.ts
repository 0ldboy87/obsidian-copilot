import type { App } from "obsidian";
import { GithubCopilotBackend } from "./GithubCopilotBackend";

const mockRequestModelList = jest.fn();
jest.mock("./githubCopilotModels", () => ({
  ...jest.requireActual("./githubCopilotModels"),
  requestGithubCopilotModelList: (...args: unknown[]) => mockRequestModelList(...args),
}));
jest.mock("@/logger", () => ({ logWarn: jest.fn(), logInfo: jest.fn(), logError: jest.fn() }));
let mockEnvOverrides: Record<string, string> | undefined;
jest.mock("@/settings/model", () => ({
  getSettings: () => ({
    agentMode: { backends: { githubCopilot: { envOverrides: mockEnvOverrides } } },
  }),
}));
jest.mock("./githubCopilotBinary", () => ({ resolveGithubCopilotBinary: () => "/bin/copilot" }));
jest.mock("./githubCopilotInstructions", () => ({
  ...jest.requireActual("./githubCopilotInstructions"),
  writeGithubCopilotInstructions: jest.fn().mockResolvedValue("/tmp/instructions"),
}));
jest.mock("@/agentMode/backends/shared/agentSystemPrompt", () => ({
  buildAgentSystemPrompt: () => "vault prompt",
}));
jest.mock("@/agentMode/backends/shared/builtinSkillEnv", () => ({
  buildBuiltinSkillEnv: jest.fn().mockResolvedValue({}),
  sanitizeBuiltinSkillEnvOverrides: (overrides: unknown) => overrides,
}));
jest.mock("@/agentMode/backends/shared/pythonUtf8Env", () => ({ pythonUtf8Env: () => ({}) }));
jest.mock("@/agentMode/acp/nodeShebangPath", () => ({
  augmentPathForNodeShebang: (_binary: string, path: string | undefined) => path,
}));

const app = {} as App;

describe("GithubCopilotBackend", () => {
  describe("GithubCopilotBackend", () => {
    beforeEach(() => {
      mockEnvOverrides = undefined;
      mockRequestModelList.mockReset();
    });

    describe("buildSpawnDescriptor()", () => {
      it("runs the CLI as an ACP server on Auto, with the vault instructions folder listed", async () => {
        const spawn = await new GithubCopilotBackend(app).buildSpawnDescriptor({
          vaultBasePath: "/vault",
        });
        expect(spawn.command).toBe("/bin/copilot");
        expect(spawn.args).toEqual(["--acp", "--stdio", "--model", "auto"]);
        expect(spawn.env.COPILOT_CUSTOM_INSTRUCTIONS_DIRS).toBe("/tmp/instructions");
      });

      it("starts on the model set in the COPILOT_MODEL override", async () => {
        mockEnvOverrides = { COPILOT_MODEL: "claude-sonnet-5.5" };
        const spawn = await new GithubCopilotBackend(app).buildSpawnDescriptor({
          vaultBasePath: "/vault",
        });
        expect(spawn.args).toEqual(["--acp", "--stdio", "--model", "claude-sonnet-5.5"]);
      });
    });

    describe("listModels()", () => {
      it("lists the models the CLI reports for the account, after Auto", async () => {
        mockRequestModelList.mockResolvedValue({
          models: [{ id: "claude-sonnet-5.5", name: "Claude Sonnet 5.5" }],
        });
        const backend = new GithubCopilotBackend(app);
        await backend.buildSpawnDescriptor({ vaultBasePath: "/vault" });
        const listed = await backend.listModels();
        expect(listed.currentModelId).toBe("auto");
        expect(listed.models.map((m) => m.id)).toEqual(["auto", "claude-sonnet-5.5"]);
        expect(mockRequestModelList).toHaveBeenCalledWith(
          expect.objectContaining({ command: "/bin/copilot" }),
          "/vault"
        );
      });

      it("offers Auto alone when the CLI cannot list models, instead of no models at all", async () => {
        mockRequestModelList.mockRejectedValue(new Error("timed out"));
        const backend = new GithubCopilotBackend(app);
        await backend.buildSpawnDescriptor({ vaultBasePath: "/vault" });
        expect((await backend.listModels()).models).toEqual([{ id: "auto", name: "Auto" }]);
      });

      it("refuses to list models before the CLI has been started", async () => {
        await expect(new GithubCopilotBackend(app).listModels()).rejects.toThrow("not started");
      });
    });
  });
});
