import path from "node:path";

import { Effect } from "effect";

import { OpenBackpackConfig } from "./config.js";
import { CapabilityStoreMissingError, UnknownCapabilityError } from "./errors.js";
import { FileSystem } from "./filesystem.js";
import type { CapabilityRecord, LockFile } from "./schemas.js";
import { defaultLockFile } from "./schemas.js";
import { parseJson, parseLockFile } from "./validation.js";

export const readLockFile = (createIfMissing: boolean) =>
  Effect.gen(function* () {
    const config = yield* OpenBackpackConfig;
    const fs = yield* FileSystem;

    if (createIfMissing) {
      yield* fs.makeDirectory(config.storePaths.capabilitiesDir);
    }

    const lockExists = yield* fs.pathExists(config.storePaths.lockFilePath);
    if (!lockExists) {
      return defaultLockFile();
    }

    const raw = yield* fs.readFile(config.storePaths.lockFilePath);
    const parsedJson = yield* parseJson(raw, config.storePaths.lockFilePath);

    return yield* parseLockFile(parsedJson);
  });

export const writeLockFile = (lockFile: LockFile) =>
  Effect.gen(function* () {
    const config = yield* OpenBackpackConfig;
    const validLockFile = yield* parseLockFile(lockFile);

    yield* writeJson(config.storePaths.lockFilePath, validLockFile);
  });

export const writeJson = (filePath: string, value: unknown) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem;

    yield* fs.makeDirectory(path.dirname(filePath));
    yield* fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`);
  });

export const getCapability = (name: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem;
    const lock = yield* readLockFile(false);
    const capability = lock.capabilities[name];

    if (!capability) {
      return yield* Effect.fail(new UnknownCapabilityError({ name }));
    }

    const storeExists = yield* fs.pathExists(capability.storePath);
    if (!storeExists) {
      return yield* Effect.fail(new CapabilityStoreMissingError({ path: capability.storePath }));
    }

    return {
      lock,
      capability,
    };
  });

export const upsertTarget = (lock: LockFile, name: string, target: CapabilityRecord["targets"][number]): LockFile => {
  const capability = lock.capabilities[name];

  if (!capability) {
    return lock;
  }

  const targets = [
    ...capability.targets.filter(
      (existing) =>
        existing.agent !== target.agent ||
        existing.scope !== target.scope ||
        existing.mode !== target.mode ||
        existing.path !== target.path,
    ),
    target,
  ];

  return {
    ...lock,
    capabilities: {
      ...lock.capabilities,
      [name]: {
        ...capability,
        targets,
        updatedAt: target.updatedAt,
      },
    },
  };
};

export const removeTarget = (lock: LockFile, name: string, targetPath: string): LockFile => {
  const capability = lock.capabilities[name];

  if (!capability) {
    return lock;
  }

  return {
    ...lock,
    capabilities: {
      ...lock.capabilities,
      [name]: {
        ...capability,
        targets: capability.targets.filter((target) => target.path !== targetPath),
      },
    },
  };
};
