import { FullBleedReactModal } from "@/components/modals/ReactModal";
import { useSettingsValue } from "@/settings/model";
import { validateExecutableFile } from "@/utils/detectBinary";
import { Notice } from "obsidian";
import React from "react";
import { getGithubCopilotInstallState, updateGithubCopilotFields } from "./descriptor";
import {
  detectGithubCopilotPath,
  githubCopilotSearchDirs,
  resolveGithubCopilotBinary,
} from "./githubCopilotBinary";
import { GithubCopilotConfigView } from "./ui/GithubCopilotConfigView";

async function saveGithubCopilotPath(path: string): Promise<string | null> {
  const err = await validateExecutableFile(path);
  if (err) return err;
  updateGithubCopilotFields({ binaryPath: path });
  new Notice("GitHub Copilot CLI path saved.");
  return null;
}

function clearGithubCopilotPath(): void {
  updateGithubCopilotFields({ binaryPath: undefined });
  new Notice("GitHub Copilot CLI path cleared. Auto-detection will be used.");
}

const GithubCopilotConfigContainer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const settings = useSettingsValue();
  const override = settings.agentMode?.backends?.githubCopilot?.binaryPath;
  return (
    <GithubCopilotConfigView
      state={getGithubCopilotInstallState(settings)}
      binaryPath={resolveGithubCopilotBinary(settings) ?? override ?? ""}
      hasBinaryPathOverride={Boolean(override)}
      onSavePath={saveGithubCopilotPath}
      onClearPath={clearGithubCopilotPath}
      detect={detectGithubCopilotPath}
      searchedDirs={githubCopilotSearchDirs}
      onClose={onClose}
    />
  );
};

export class GithubCopilotInstallModal extends FullBleedReactModal {
  protected renderContent(close: () => void): React.ReactElement {
    return <GithubCopilotConfigContainer onClose={close} />;
  }
}
