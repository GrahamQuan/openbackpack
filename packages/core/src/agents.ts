import path from "node:path";

import { Context, Effect, Layer } from "effect";

import { OpenBackpackConfig } from "./config.js";
import type { ValidationError } from "./errors.js";
import { parseCapabilityName } from "./validation.js";

export type CapabilityInstallTarget =
  | {
      readonly agent: "codex";
      readonly scope: "global";
      readonly mode: "link";
    }
  | {
      readonly agent: "codex";
      readonly scope: "project";
      readonly mode: "copy";
      readonly repoPath: string;
    };

export type CapabilityUninstallTarget = {
  readonly agent: "codex";
  readonly scope: "global";
};

export type CapabilityTargetPathRequest =
  | {
      readonly agent: "codex";
      readonly capability: string;
      readonly mode?: "link";
      readonly scope: "global";
    }
  | {
      readonly agent: "codex";
      readonly capability: string;
      readonly mode?: "copy";
      readonly repoPath: string;
      readonly scope: "project";
    };

export interface AgentTargetsService {
  readonly resolveCapabilityTargetPath: (
    request: CapabilityTargetPathRequest,
  ) => Effect.Effect<string, ValidationError, OpenBackpackConfig>;
}

export class AgentTargets extends Context.Tag("@openbackpack/core/AgentTargets")<AgentTargets, AgentTargetsService>() {}

export const AgentTargetsLive = Layer.succeed(AgentTargets, {
  resolveCapabilityTargetPath: (request) =>
    Effect.gen(function* () {
      const config = yield* OpenBackpackConfig;
      const name = yield* parseCapabilityName(request.capability);

      switch (request.agent) {
        case "codex":
          if (request.scope === "global") {
            return path.join(config.codexGlobalSkillsDir, name);
          }

          return path.join(config.resolvePath(request.repoPath), ".agents", "skills", name);
      }
    }),
});
