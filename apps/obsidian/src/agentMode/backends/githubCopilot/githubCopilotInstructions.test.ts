import { appendInstructionsDir, githubCopilotInstructionsDir } from "./githubCopilotInstructions";

describe("githubCopilotInstructions", () => {
  describe("githubCopilotInstructionsDir()", () => {
    it("places each vault's instructions in its own folder under the temp directory", () => {
      const first = githubCopilotInstructionsDir("/tmp", "/vaults/work");
      const second = githubCopilotInstructionsDir("/tmp", "/vaults/home");
      expect(first).toMatch(/^\/tmp\/obsidian-copilot\/github-copilot\/[0-9a-f]{16}$/);
      expect(first).not.toBe(second);
      expect(githubCopilotInstructionsDir("/tmp", "/vaults/work")).toBe(first);
    });
  });

  describe("appendInstructionsDir()", () => {
    it("uses the folder alone when no instruction folders were set", () => {
      expect(appendInstructionsDir(undefined, "/tmp/x")).toBe("/tmp/x");
    });

    it("keeps the user's own instruction folders ahead of Copilot's", () => {
      expect(appendInstructionsDir("/mine, /team", "/tmp/x")).toBe("/mine,/team,/tmp/x");
    });

    it("lists the folder once when it is already set", () => {
      expect(appendInstructionsDir("/tmp/x,/mine", "/tmp/x")).toBe("/mine,/tmp/x");
    });
  });
});
