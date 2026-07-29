import os from "node:os";
import path from "node:path";

import { Context, Layer } from "effect";

export type StorePaths = {
  readonly storeDir: string;
  readonly capabilitiesDir: string;
  readonly lockFilePath: string;
};

export type RuntimeOptions = {
  readonly codexGlobalSkillsDir?: string;
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly homeDir?: string;
  readonly storeDir?: string;
};

export interface OpenBackpackConfigService {
  readonly codexGlobalSkillsDir: string;
  readonly resolvePath: (value: string) => string;
  readonly storePaths: StorePaths;
}

export class OpenBackpackConfig extends Context.Tag("@openbackpack/core/OpenBackpackConfig")<
  OpenBackpackConfig,
  OpenBackpackConfigService
>() {}

export const OpenBackpackConfigLive = (options: RuntimeOptions = {}) =>
  Layer.succeed(OpenBackpackConfig, makeOpenBackpackConfig(options));

const makeOpenBackpackConfig = (options: RuntimeOptions): OpenBackpackConfigService => {
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os.homedir();
  const cwd = options.cwd ?? process.cwd();
  const resolvePath = makePathResolver(homeDir, cwd);
  const storeDir = resolvePath(options.storeDir ?? env.OPENBACKPACK_HOME ?? "~/.openbackpack");
  const codexGlobalSkillsDir = resolvePath(
    options.codexGlobalSkillsDir ?? env.OPENBACKPACK_CODEX_GLOBAL_SKILLS_DIR ?? "~/.agents/skills",
  );

  return {
    codexGlobalSkillsDir,
    resolvePath,
    storePaths: {
      storeDir,
      capabilitiesDir: path.join(storeDir, "capabilities"),
      lockFilePath: path.join(storeDir, "lock.json"),
    },
  };
};

const makePathResolver = (homeDir: string, cwd: string) => (value: string) => {
  if (value === "~") {
    return homeDir;
  }

  if (value.startsWith("~/")) {
    return path.join(homeDir, value.slice(2));
  }

  if (path.isAbsolute(value)) {
    return value;
  }

  return path.resolve(cwd, value);
};
