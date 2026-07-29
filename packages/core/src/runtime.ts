import { Cause, Effect, Exit, Layer, Option } from "effect";

import { AgentTargets, AgentTargetsLive } from "./agents.js";
import { OpenBackpackConfig, OpenBackpackConfigLive, type RuntimeOptions } from "./config.js";
import { FileSystem, NodeFileSystemLive } from "./filesystem.js";

export type OpenBackpackServices = AgentTargets | FileSystem | OpenBackpackConfig;

export const OpenBackpackLive = (options: RuntimeOptions = {}) =>
  Layer.mergeAll(AgentTargetsLive, OpenBackpackConfigLive(options), NodeFileSystemLive);

export const provideOpenBackpack =
  (options: RuntimeOptions = {}) =>
  <A, E>(effect: Effect.Effect<A, E, OpenBackpackServices>) =>
    Effect.provide(effect, OpenBackpackLive(options));

export const runOpenBackpack = <A, E>(
  effect: Effect.Effect<A, E, OpenBackpackServices>,
  options: RuntimeOptions = {},
) =>
  Effect.runPromiseExit(effect.pipe(provideOpenBackpack(options))).then((exit) => {
    if (Exit.isSuccess(exit)) {
      return exit.value;
    }

    const failure = Cause.failureOption(exit.cause);
    if (Option.isSome(failure)) {
      throw failure.value;
    }

    throw new Error(Cause.pretty(exit.cause));
  });

export type { RuntimeOptions };
