import { requireNodeModule } from "@/utils/desktopRuntime";

export const GITHUB_COPILOT_INSTRUCTIONS_ENV = "COPILOT_CUSTOM_INSTRUCTIONS_DIRS";

export function githubCopilotInstructionsDir(tmpDir: string, vaultBasePath: string): string {
  const path = requireNodeModule<typeof import("node:path")>("path");
  const crypto = requireNodeModule<typeof import("node:crypto")>("crypto");
  const vaultHash = crypto.createHash("sha256").update(vaultBasePath).digest("hex").slice(0, 16);
  return path.join(tmpDir, "obsidian-copilot", "github-copilot", vaultHash);
}

export function appendInstructionsDir(existing: string | undefined, dir: string): string {
  const dirs = (existing ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && entry !== dir);
  return [...dirs, dir].join(",");
}

export async function writeGithubCopilotInstructions(
  vaultBasePath: string,
  instructions: string
): Promise<string> {
  const fs = requireNodeModule<typeof import("node:fs")>("fs");
  const os = requireNodeModule<typeof import("node:os")>("os");
  const path = requireNodeModule<typeof import("node:path")>("path");
  const dir = githubCopilotInstructionsDir(os.tmpdir(), vaultBasePath);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, "AGENTS.md"), `${instructions}\n`, "utf8");
  return dir;
}
