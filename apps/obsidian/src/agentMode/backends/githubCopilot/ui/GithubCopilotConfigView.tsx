import { BinaryPathSetting } from "@/agentMode/backends/shared/BinaryPathSetting";
import { ConfigDialogShell, ConfigSection } from "@/agentMode/backends/shared/ui/ConfigDialogShell";
import { CommandBlock } from "@/agentMode/backends/shared/ui/SetupSteps";
import type { InstallState } from "@/agentMode/session/types";
import React from "react";
import {
  GITHUB_COPILOT_BINARY_NAME,
  GITHUB_COPILOT_INSTALL_COMMAND,
} from "@/agentMode/backends/githubCopilot/githubCopilotBinary";

export interface GithubCopilotConfigViewProps {
  state: InstallState;
  binaryPath: string;
  hasBinaryPathOverride: boolean;
  onSavePath: (path: string) => Promise<string | null>;
  onClearPath: () => void;
  detect: () => Promise<string | null>;
  searchedDirs: () => string[];
  onClose: () => void;
}

const PATH_PLACEHOLDER =
  process.platform === "win32" ? "C:\\path\\to\\copilot.exe" : "/absolute/path/to/copilot";

export const GithubCopilotConfigView: React.FC<GithubCopilotConfigViewProps> = ({
  state,
  binaryPath,
  hasBinaryPathOverride,
  onSavePath,
  onClearPath,
  detect,
  searchedDirs,
  onClose,
}) => (
  <ConfigDialogShell title="Configure GitHub Copilot" state={state} onClose={onClose}>
    <ConfigSection title="GitHub Copilot CLI installation">
      <p className="tw-my-0 tw-text-sm tw-text-muted">
        Copilot uses the GitHub Copilot CLI installed on this computer. Auto-detect looks in the
        usual install locations.
      </p>
      <BinaryPathSetting
        binaryName={GITHUB_COPILOT_BINARY_NAME}
        placeholder={PATH_PLACEHOLDER}
        initialPath={binaryPath}
        hasPersistedPath={hasBinaryPathOverride}
        notFoundHint="GitHub Copilot CLI wasn't found. Install it with the command below, then select Auto-detect again."
        onSave={onSavePath}
        onClear={onClearPath}
        persistOnAutoDetect
        detect={detect}
        searchedDirs={searchedDirs}
      />
    </ConfigSection>
    <ConfigSection title="Install GitHub Copilot CLI">
      <CommandBlock command={GITHUB_COPILOT_INSTALL_COMMAND} />
    </ConfigSection>
    <ConfigSection title="Sign in">
      <p className="tw-my-0 tw-text-sm tw-text-muted">
        Sign in once in a terminal. Copilot also accepts a token in COPILOT_GITHUB_TOKEN, GH_TOKEN
        or GITHUB_TOKEN, which you can set under environment variables.
      </p>
      <CommandBlock command={`${binaryPath || GITHUB_COPILOT_BINARY_NAME} login`} />
    </ConfigSection>
  </ConfigDialogShell>
);
