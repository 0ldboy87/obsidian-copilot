import { EnvOverridesSetting } from "@/agentMode/backends/shared/EnvOverridesSetting";
import { useSettingsValue } from "@/settings/model";
import React from "react";
import { updateGithubCopilotFields } from "./descriptor";

export const GithubCopilotSettingsPanel: React.FC = () => {
  const settings = useSettingsValue();
  return (
    <EnvOverridesSetting
      backendDisplayName="GitHub Copilot"
      value={settings.agentMode?.backends?.githubCopilot?.envOverrides}
      onChange={(next) => updateGithubCopilotFields({ envOverrides: next })}
      hintExamples={["COPILOT_MODEL", "COPILOT_GITHUB_TOKEN"]}
    />
  );
};
