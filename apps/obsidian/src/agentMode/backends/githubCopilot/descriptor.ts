import { subscribeToSettingsChange, updateAgentModeBackendFields } from "@/settings/model";
import type { CopilotSettings, GithubCopilotBackendSettings } from "@/settings/model";
import { simpleBinaryBackendProcess } from "@/agentMode/backends/shared/simpleBinaryBackend";
import { agentOriginEnabledModelEntries } from "@/agentMode/backends/shared/agentEnabledModels";
import type {
  BackendDescriptor,
  BackendProcess,
  EnabledModelEntry,
  InstallState,
  ModelSelection,
  ModelSelectionSession,
  ModelWireCodec,
} from "@/agentMode/session/types";
import type { Destination } from "@/types/destination";
import { GithubCopilotBackend } from "./GithubCopilotBackend";
import { resolveGithubCopilotBinary } from "./githubCopilotBinary";
import {
  buildGithubCopilotModeMapping,
  buildGithubCopilotModeState,
} from "./githubCopilotModeMapping";
import { GithubCopilotInstallModal } from "./GithubCopilotInstallModal";
import { GithubCopilotSettingsPanel } from "./GithubCopilotSettingsPanel";
import GithubCopilotLogo from "./logo.svg";

const ABSENT_INSTALL_STATE: InstallState = Object.freeze({ kind: "absent" });
const READY_INSTALL_STATE: InstallState = Object.freeze({ kind: "ready", source: "custom" });

export function updateGithubCopilotFields(partial: Partial<GithubCopilotBackendSettings>): void {
  updateAgentModeBackendFields("githubCopilot", partial);
}

export function getGithubCopilotInstallState(settings: CopilotSettings): InstallState {
  return resolveGithubCopilotBinary(settings) ? READY_INSTALL_STATE : ABSENT_INSTALL_STATE;
}

const githubCopilotWire: ModelWireCodec = {
  encode: (selection: ModelSelection) => selection.baseModelId,
  decode: (wireId: string) => ({
    selection: { baseModelId: wireId, effort: null },
    provider: null,
  }),
};

export const GithubCopilotBackendDescriptor: BackendDescriptor = {
  id: "githubCopilot",
  displayName: "GitHub Copilot",
  Icon: GithubCopilotLogo,
  selfHostable: false,
  routesCopilotModels: false,
  setupDescription:
    "Models from your GitHub Copilot subscription. Runs the copilot CLI already on your machine.",
  skillsProjectDir: ".github/skills",
  crossDiscoveredAgents: [],
  restartOnManagedSkillsChange: false,
  restartOnProviderConfigChange: false,
  restartOnSystemPromptChange: true,
  listsSummarizedSessionTitles: false,
  agentProductName: "GitHub Copilot CLI",
  wire: githubCopilotWire,
  initialEnabledModels: (models) => models.map((model) => model.baseModelId),
  showModelDescriptions: true,

  getEnabledModelEntries(settings: CopilotSettings): EnabledModelEntry[] {
    return [
      ...agentOriginEnabledModelEntries(settings, "githubCopilot", (wireId) =>
        githubCopilotWire.decode(wireId)
      ),
    ];
  },

  dataDestination(): Destination {
    return { kind: "cloud", label: "GitHub Copilot" };
  },

  getInstallState(settings: CopilotSettings): InstallState {
    return getGithubCopilotInstallState(settings);
  },

  getResolvedBinaryPath(settings: CopilotSettings): string | null {
    return resolveGithubCopilotBinary(settings);
  },

  subscribeInstallState(cb: () => void): () => void {
    return subscribeToSettingsChange((prev, next) => {
      if (
        prev.agentMode?.backends?.githubCopilot?.binaryPath !==
        next.agentMode?.backends?.githubCopilot?.binaryPath
      ) {
        cb();
      }
    });
  },

  openInstallUI(app): void {
    new GithubCopilotInstallModal(app).open();
  },

  async applySelection(session: ModelSelectionSession, selection: ModelSelection): Promise<void> {
    if (session.getState()?.model?.current.baseModelId !== selection.baseModelId) {
      await session.applyModelWireId(githubCopilotWire.encode(selection));
    }
  },

  createBackendProcess(args): BackendProcess {
    return simpleBinaryBackendProcess(args, new GithubCopilotBackend(args.app, args.clientVersion));
  },

  SettingsPanel: GithubCopilotSettingsPanel,

  getModeMapping() {
    return buildGithubCopilotModeMapping();
  },

  getModeState(modeState, configOptions) {
    return buildGithubCopilotModeState(modeState, configOptions);
  },
};
