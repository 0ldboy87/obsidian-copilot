import type {
  BackendConfigOption,
  BackendState,
  CopilotMode,
  ModeMapping,
  RawModeState,
} from "@/agentMode/session/types";

export const GITHUB_COPILOT_AGENT_MODE =
  "https://agentclientprotocol.com/protocol/session-modes#agent";
export const GITHUB_COPILOT_PLAN_MODE =
  "https://agentclientprotocol.com/protocol/session-modes#plan";
export const GITHUB_COPILOT_PERMISSIONS_CONFIG_ID = "allow_all";
export const GITHUB_COPILOT_MANUAL_PERMISSIONS = "off";
export const GITHUB_COPILOT_ASSISTED_PERMISSIONS = "auto";

export function buildGithubCopilotModeMapping(): ModeMapping {
  return {
    kind: "setMode",
    canonical: {
      default: GITHUB_COPILOT_AGENT_MODE,
      plan: GITHUB_COPILOT_PLAN_MODE,
    },
  };
}

function currentGithubCopilotMode(modeId: string, permissions: unknown): CopilotMode | null {
  if (modeId === GITHUB_COPILOT_PLAN_MODE) return "plan";
  if (modeId !== GITHUB_COPILOT_AGENT_MODE) return null;
  if (permissions === GITHUB_COPILOT_MANUAL_PERMISSIONS) return "default";
  if (permissions === GITHUB_COPILOT_ASSISTED_PERMISSIONS) return "auto";
  return null;
}

export function buildGithubCopilotModeState(
  modeState: RawModeState | null,
  configOptions: BackendConfigOption[] | null
): BackendState["mode"] {
  const advertised = new Set(modeState?.availableModes.map((mode) => mode.id));
  const permissions = configOptions?.find(
    (option) => option.id === GITHUB_COPILOT_PERMISSIONS_CONFIG_ID
  );
  if (
    !modeState ||
    !permissions ||
    !advertised.has(GITHUB_COPILOT_AGENT_MODE) ||
    !advertised.has(GITHUB_COPILOT_PLAN_MODE)
  ) {
    return null;
  }
  const configId = permissions.id;
  return {
    current: currentGithubCopilotMode(modeState.currentModeId, permissions.currentValue),
    options: [
      { value: "default", label: "Default" },
      { value: "plan", label: "Plan" },
      { value: "auto", label: "Auto" },
    ],
    apply: {
      default: {
        kind: "sequence",
        steps: [
          { kind: "setConfigOption", configId, value: GITHUB_COPILOT_MANUAL_PERMISSIONS },
          { kind: "setMode", nativeId: GITHUB_COPILOT_AGENT_MODE },
        ],
      },
      plan: {
        kind: "sequence",
        steps: [
          { kind: "setConfigOption", configId, value: GITHUB_COPILOT_MANUAL_PERMISSIONS },
          { kind: "setMode", nativeId: GITHUB_COPILOT_PLAN_MODE },
        ],
      },
      auto: {
        kind: "sequence",
        steps: [
          { kind: "setMode", nativeId: GITHUB_COPILOT_AGENT_MODE },
          { kind: "setConfigOption", configId, value: GITHUB_COPILOT_ASSISTED_PERMISSIONS },
        ],
      },
    },
  };
}
