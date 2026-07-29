import { createHash } from "node:crypto";
import path from "node:path";

import { Effect } from "effect";

import { AgentTargets, type CapabilityInstallTarget, type CapabilityUninstallTarget } from "./agents.js";
import { OpenBackpackConfig } from "./config.js";
import {
  CapabilityAlreadyExistsError,
  MissingFolderError,
  MissingSkillFileError,
  NonSymlinkTargetError,
  NotDirectoryError,
  NotFileError,
  TargetAlreadyExistsError,
} from "./errors.js";
import { FileSystem } from "./filesystem.js";
import type { CapabilityRecord, LockFile, TargetRecord } from "./schemas.js";
import { capabilityManifestSchemaId, defaultLockFile } from "./schemas.js";
import { getCapability, readLockFile, removeTarget, upsertTarget, writeJson, writeLockFile } from "./store.js";
import { parseCapabilityManifest, parseCapabilityName } from "./validation.js";

export type InitOptions = {
  readonly force?: boolean;
};

export type AddOptions = {
  readonly force?: boolean;
  readonly name?: string;
};

export type LinkOptions = {
  readonly force?: boolean;
};

export type CopyOptions = {
  readonly force?: boolean;
};

export type InstallOptions = {
  readonly force?: boolean;
};

export type InitResult = {
  readonly capabilitiesDir: string;
  readonly lockCreated: boolean;
  readonly lockFilePath: string;
  readonly storeDir: string;
};

export type AddResult = {
  readonly hash: string;
  readonly name: string;
  readonly sourcePath: string;
  readonly storePath: string;
};

export type LinkResult = {
  readonly mode: "link";
  readonly name: string;
  readonly storePath: string;
  readonly targetPath: string;
};

export type CopyResult = {
  readonly mode: "copy";
  readonly name: string;
  readonly storePath: string;
  readonly targetPath: string;
};

export type InstallResult = {
  readonly mode: "copy" | "link";
  readonly name: string;
  readonly storePath: string;
  readonly target: TargetRecord;
  readonly targetPath: string;
};

export type UnlinkResult = {
  readonly name: string;
  readonly removed: boolean;
  readonly targetPath: string;
};

export type UninstallResult = {
  readonly name: string;
  readonly removed: boolean;
  readonly target: CapabilityUninstallTarget;
  readonly targetPath: string;
};

export const getStorePaths = Effect.gen(function* () {
  const config = yield* OpenBackpackConfig;

  return config.storePaths;
});

export const getCodexGlobalSkillPath = (skill: string) =>
  getCapabilityTargetPath(skill, {
    agent: "codex",
    mode: "link",
    scope: "global",
  });

export const getCodexProjectSkillPath = (repoPath: string, skill: string) =>
  getCapabilityTargetPath(skill, {
    agent: "codex",
    mode: "copy",
    repoPath,
    scope: "project",
  });

export const getCapabilityTargetPath = (skill: string, target: CapabilityInstallTarget | CapabilityUninstallTarget) =>
  Effect.gen(function* () {
    const agentTargets = yield* AgentTargets;

    return yield* agentTargets.resolveCapabilityTargetPath({
      ...target,
      capability: skill,
    });
  });

export const initStore = (options: InitOptions = {}) =>
  Effect.gen(function* () {
    const config = yield* OpenBackpackConfig;
    const fs = yield* FileSystem;

    yield* fs.makeDirectory(config.storePaths.capabilitiesDir);

    const lockExists = yield* fs.pathExists(config.storePaths.lockFilePath);
    if (!lockExists || options.force) {
      yield* writeJson(config.storePaths.lockFilePath, defaultLockFile());
    }

    return {
      ...config.storePaths,
      lockCreated: !lockExists || Boolean(options.force),
    } satisfies InitResult;
  });

export const addCapability = (localPath: string, options: AddOptions = {}) =>
  Effect.gen(function* () {
    const config = yield* OpenBackpackConfig;
    const fs = yield* FileSystem;
    const sourcePath = config.resolvePath(localPath);

    yield* assertSkillFolder(sourcePath);

    const name = yield* parseCapabilityName(options.name ?? path.basename(sourcePath));
    yield* fs.makeDirectory(config.storePaths.capabilitiesDir);

    const lock = yield* readLockFile(true);
    const storePath = path.join(config.storePaths.capabilitiesDir, name);
    const storeExists = yield* fs.pathExists(storePath);

    if ((storeExists || lock.capabilities[name]) && !options.force) {
      return yield* Effect.fail(new CapabilityAlreadyExistsError({ name }));
    }

    if (storeExists && options.force) {
      yield* fs.remove(storePath, { force: true, recursive: true });
    }

    yield* fs.makeDirectory(storePath);
    yield* fs.copyFile(path.join(sourcePath, "SKILL.md"), path.join(storePath, "SKILL.md"));

    const hash = yield* hashSkillFolder(storePath);
    const now = yield* nowIso;
    const previousTargets = lock.capabilities[name]?.targets ?? [];
    const previousAddedAt = lock.capabilities[name]?.addedAt ?? now;

    const manifest = yield* parseCapabilityManifest({
      $schema: capabilityManifestSchemaId,
      schemaVersion: 1,
      name,
      sourcePath,
      hash,
      createdAt: previousAddedAt,
      updatedAt: now,
      supportedFiles: ["SKILL.md"],
    });

    yield* writeJson(path.join(storePath, "openbackpack.json"), manifest);
    yield* writeLockFile({
      ...lock,
      capabilities: {
        ...lock.capabilities,
        [name]: {
          name,
          sourcePath,
          storePath,
          hash,
          addedAt: previousAddedAt,
          updatedAt: now,
          targets: previousTargets,
        },
      },
    });

    return {
      name,
      sourcePath,
      storePath,
      hash,
    } satisfies AddResult;
  });

export const listCapabilities = () =>
  Effect.gen(function* () {
    const lock = yield* readLockFile(false);

    return Object.values(lock.capabilities).toSorted((left, right) => left.name.localeCompare(right.name));
  });

export const linkGlobalCapability = (skill: string, options: LinkOptions = {}) =>
  Effect.gen(function* () {
    const result = yield* installCapability(
      skill,
      {
        agent: "codex",
        mode: "link",
        scope: "global",
      },
      options,
    );

    return {
      name: result.name,
      storePath: result.storePath,
      targetPath: result.targetPath,
      mode: "link",
    } satisfies LinkResult;
  });

export const copyCapabilityToProject = (repoPath: string, skill: string, options: CopyOptions = {}) =>
  Effect.gen(function* () {
    const result = yield* installCapability(
      skill,
      {
        agent: "codex",
        mode: "copy",
        repoPath,
        scope: "project",
      },
      options,
    );

    return {
      name: result.name,
      storePath: result.storePath,
      targetPath: result.targetPath,
      mode: "copy",
    } satisfies CopyResult;
  });

export const installCapability = (skill: string, target: CapabilityInstallTarget, options: InstallOptions = {}) =>
  Effect.gen(function* () {
    const name = yield* parseCapabilityName(skill);
    const { lock, capability } = yield* getCapability(name);
    const targetPath = yield* getCapabilityTargetPath(name, target);

    yield* replaceableTarget(targetPath, Boolean(options.force));

    const fs = yield* FileSystem;
    yield* fs.makeDirectory(path.dirname(targetPath));
    if (target.mode === "link") {
      yield* fs.symlinkDirectory(capability.storePath, targetPath);
    } else {
      yield* fs.copyDirectory(capability.storePath, targetPath);
    }

    const targetRecord = {
      agent: target.agent,
      scope: target.scope,
      mode: target.mode,
      path: targetPath,
      updatedAt: yield* nowIso,
    } satisfies TargetRecord;

    yield* writeLockFile(upsertTarget(lock, name, targetRecord));

    return {
      name,
      storePath: capability.storePath,
      targetPath,
      mode: target.mode,
      target: targetRecord,
    } satisfies InstallResult;
  });

export const unlinkGlobalCapability = (skill: string) =>
  Effect.gen(function* () {
    const result = yield* uninstallCapability(skill, {
      agent: "codex",
      scope: "global",
    });

    return {
      name: result.name,
      targetPath: result.targetPath,
      removed: result.removed,
    } satisfies UnlinkResult;
  });

export const uninstallCapability = (skill: string, target: CapabilityUninstallTarget) =>
  Effect.gen(function* () {
    const name = yield* parseCapabilityName(skill);
    const targetPath = yield* getCapabilityTargetPath(name, target);
    const fs = yield* FileSystem;
    const stat = yield* fs.lstatIfExists(targetPath);

    if (!stat) {
      return {
        name,
        targetPath,
        target,
        removed: false,
      } satisfies UninstallResult;
    }

    if (!stat.isSymbolicLink()) {
      return yield* Effect.fail(new NonSymlinkTargetError({ path: targetPath }));
    }

    yield* fs.remove(targetPath, { force: true });

    const lock = yield* readLockFile(false);
    yield* writeLockFile(removeTarget(lock, name, targetPath));

    return {
      name,
      targetPath,
      target,
      removed: true,
    } satisfies UninstallResult;
  });

const assertSkillFolder = (folderPath: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem;
    const folderStat = yield* fs.lstatIfExists(folderPath);

    if (!folderStat) {
      return yield* Effect.fail(new MissingFolderError({ path: folderPath }));
    }

    if (!folderStat.isDirectory()) {
      return yield* Effect.fail(new NotDirectoryError({ path: folderPath }));
    }

    const skillPath = path.join(folderPath, "SKILL.md");
    const skillStat = yield* fs.lstatIfExists(skillPath);

    if (!skillStat) {
      return yield* Effect.fail(new MissingSkillFileError({ path: skillPath }));
    }

    if (!skillStat.isFile()) {
      return yield* Effect.fail(new NotFileError({ path: skillPath }));
    }
  });

const hashSkillFolder = (folderPath: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem;
    const skill = yield* fs.readFileBuffer(path.join(folderPath, "SKILL.md"));

    return createHash("sha256").update("SKILL.md\0").update(skill).digest("hex");
  });

const replaceableTarget = (targetPath: string, force: boolean) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem;
    const exists = yield* fs.targetExists(targetPath);

    if (!exists) {
      return;
    }

    if (!force) {
      return yield* Effect.fail(new TargetAlreadyExistsError({ path: targetPath }));
    }

    yield* fs.remove(targetPath, { force: true, recursive: true });
  });

const nowIso = Effect.sync(() => new Date().toISOString());

export type { CapabilityRecord, LockFile, TargetRecord };
