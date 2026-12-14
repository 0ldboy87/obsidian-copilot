import { requireNodeModule } from "@/utils/desktopRuntime";
import { detectionSearchDirs } from "@/utils/binaryPath";
import { detectBinary } from "@/utils/detectBinary";
import type { CopilotSettings } from "@/settings/model";

export const GITHUB_COPILOT_BINARY_NAME = "copilot";
export const GITHUB_COPILOT_INSTALL_COMMAND = "npm install -g @github/copilot";

export function githubCopilotBinaryNames(platform: NodeJS.Platform): readonly string[] {
  return platform === "win32" ? ["copilot.exe", "copilot.cmd"] : ["copilot"];
}

export function findGithubCopilotBinary(
  dirs: readonly string[],
  platform: NodeJS.Platform,
  isFile: (path: string) => boolean,
  join: (dir: string, name: string) => string
): string | null {
  for (const dir of dirs) {
    for (const name of githubCopilotBinaryNames(platform)) {
      const candidate = join(dir, name);
      if (isFile(candidate)) return candidate;
    }
  }
  return null;
}

function nodeIsFile(candidate: string): boolean {
  const fs = requireNodeModule<typeof import("node:fs")>("fs");
  try {
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

function searchKnownDirs(): string | null {
  const path = requireNodeModule<typeof import("node:path")>("path");
  return findGithubCopilotBinary(detectionSearchDirs(), process.platform, nodeIsFile, (dir, name) =>
    path.join(dir, name)
  );
}

export function resolveGithubCopilotBinary(settings: CopilotSettings): string | null {
  const configured = settings.agentMode?.backends?.githubCopilot?.binaryPath;
  if (configured) return nodeIsFile(configured) ? configured : null;
  return searchKnownDirs();
}

export async function detectGithubCopilotPath(): Promise<string | null> {
  return searchKnownDirs() ?? (await detectBinary(GITHUB_COPILOT_BINARY_NAME));
}

export function githubCopilotSearchDirs(): string[] {
  return detectionSearchDirs();
}
