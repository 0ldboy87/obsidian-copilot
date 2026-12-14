import type { BackendConfigOption, RawModeState } from "@/agentMode/session/types";
import {
  buildGithubCopilotModeMapping,
  buildGithubCopilotModeState,
  GITHUB_COPILOT_AGENT_MODE,
  GITHUB_COPILOT_PLAN_MODE,
} from "./githubCopilotModeMapping";

const AUTOPILOT_MODE = "https://agentclientprotocol.com/protocol/session-modes#autopilot";

function modes(currentModeId: string): RawModeState {
  return {
    currentModeId,
    availableModes: [GITHUB_COPILOT_AGENT_MODE, GITHUB_COPILOT_PLAN_MODE, AUTOPILOT_MODE].map(
      (id) => ({ id, name: id })
    ),
  };
}

function permissions(value: "off" | "auto" | "on"): BackendConfigOption {
  return {
    id: "allow_all",
    type: "select",
    category: "permissions",
    currentValue: value,
    options: [
      { value: "off", name: "Manual" },
      { value: "auto", name: "Assisted" },
      { value: "on", name: "Allow All" },
    ],
  };
}

describe("githubCopilotModeMapping", () => {
  describe("buildGithubCopilotModeMapping()", () => {
    it("maps Default to Copilot's agent mode and Plan to its plan mode", () => {
      expect(buildGithubCopilotModeMapping()).toEqual({
        kind: "setMode",
        canonical: { default: GITHUB_COPILOT_AGENT_MODE, plan: GITHUB_COPILOT_PLAN_MODE },
      });
    });
  });

  describe("buildGithubCopilotModeState()", () => {
    it("reads agent mode with manual permissions as Default", () => {
      expect(
        buildGithubCopilotModeState(modes(GITHUB_COPILOT_AGENT_MODE), [permissions("off")])?.current
      ).toBe("default");
    });

    it("reads agent mode with assisted permissions as Auto", () => {
      expect(
        buildGithubCopilotModeState(modes(GITHUB_COPILOT_AGENT_MODE), [permissions("auto")])
          ?.current
      ).toBe("auto");
    });

    it("reads plan mode as Plan", () => {
      expect(
        buildGithubCopilotModeState(modes(GITHUB_COPILOT_PLAN_MODE), [permissions("off")])?.current
      ).toBe("plan");
    });

    it("shows no current mode for autopilot or allow-all, which no picker choice selects", () => {
      expect(
        buildGithubCopilotModeState(modes(AUTOPILOT_MODE), [permissions("on")])?.current
      ).toBeNull();
      expect(
        buildGithubCopilotModeState(modes(GITHUB_COPILOT_AGENT_MODE), [permissions("on")])?.current
      ).toBeNull();
    });

    it("switches to Auto by entering agent mode, then turning on assisted permissions", () => {
      const state = buildGithubCopilotModeState(modes(GITHUB_COPILOT_PLAN_MODE), [
        permissions("off"),
      ]);
      expect(state?.apply.auto).toEqual({
        kind: "sequence",
        steps: [
          { kind: "setMode", nativeId: GITHUB_COPILOT_AGENT_MODE },
          { kind: "setConfigOption", configId: "allow_all", value: "auto" },
        ],
      });
    });

    it("turns permissions back to manual before entering Default or Plan", () => {
      const state = buildGithubCopilotModeState(modes(GITHUB_COPILOT_AGENT_MODE), [
        permissions("auto"),
      ]);
      expect(state?.apply.default).toEqual({
        kind: "sequence",
        steps: [
          { kind: "setConfigOption", configId: "allow_all", value: "off" },
          { kind: "setMode", nativeId: GITHUB_COPILOT_AGENT_MODE },
        ],
      });
      expect(state?.apply.plan).toEqual({
        kind: "sequence",
        steps: [
          { kind: "setConfigOption", configId: "allow_all", value: "off" },
          { kind: "setMode", nativeId: GITHUB_COPILOT_PLAN_MODE },
        ],
      });
    });

    it("offers no mode picker when the session lacks the permissions option", () => {
      expect(buildGithubCopilotModeState(modes(GITHUB_COPILOT_AGENT_MODE), null)).toBeNull();
    });

    it("offers no mode picker when the session reports no modes", () => {
      expect(buildGithubCopilotModeState(null, [permissions("off")])).toBeNull();
    });
  });
});
