import { findGithubCopilotBinary, githubCopilotBinaryNames } from "./githubCopilotBinary";

const join = (dir: string, name: string): string => `${dir}/${name}`;

describe("githubCopilotBinary", () => {
  describe("githubCopilotBinaryNames()", () => {
    it("looks for a plain copilot executable on macOS and Linux", () => {
      expect(githubCopilotBinaryNames("linux")).toEqual(["copilot"]);
      expect(githubCopilotBinaryNames("darwin")).toEqual(["copilot"]);
    });

    it("prefers copilot.exe over the npm copilot.cmd shim on Windows", () => {
      expect(githubCopilotBinaryNames("win32")).toEqual(["copilot.exe", "copilot.cmd"]);
    });
  });

  describe("findGithubCopilotBinary()", () => {
    it("returns the copilot binary in the first directory that has one", () => {
      const files = new Set(["/home/u/.local/bin/copilot", "/usr/local/bin/copilot"]);
      expect(
        findGithubCopilotBinary(
          ["/opt/none", "/home/u/.local/bin", "/usr/local/bin"],
          "linux",
          (path) => files.has(path),
          join
        )
      ).toBe("/home/u/.local/bin/copilot");
    });

    it("returns null when no searched directory has the binary", () => {
      expect(findGithubCopilotBinary(["/a", "/b"], "linux", () => false, join)).toBeNull();
    });
  });
});
