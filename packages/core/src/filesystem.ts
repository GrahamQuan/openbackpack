import { constants } from "node:fs";
import type { Stats } from "node:fs";
import { access, copyFile, cp, lstat, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";

import { Context, Effect, Layer } from "effect";

import { FileSystemError, isEnoent } from "./errors.js";

export type RemoveOptions = {
  readonly recursive?: boolean;
  readonly force?: boolean;
};

export interface FileSystemService {
  readonly copyDirectory: (sourcePath: string, targetPath: string) => Effect.Effect<void, FileSystemError>;
  readonly copyFile: (sourcePath: string, targetPath: string) => Effect.Effect<void, FileSystemError>;
  readonly lstat: (filePath: string) => Effect.Effect<Stats, FileSystemError>;
  readonly lstatIfExists: (filePath: string) => Effect.Effect<Stats | undefined, FileSystemError>;
  readonly makeDirectory: (directoryPath: string) => Effect.Effect<void, FileSystemError>;
  readonly pathExists: (filePath: string) => Effect.Effect<boolean, FileSystemError>;
  readonly readFile: (filePath: string) => Effect.Effect<string, FileSystemError>;
  readonly readFileBuffer: (filePath: string) => Effect.Effect<Buffer, FileSystemError>;
  readonly remove: (filePath: string, options?: RemoveOptions) => Effect.Effect<void, FileSystemError>;
  readonly symlinkDirectory: (sourcePath: string, targetPath: string) => Effect.Effect<void, FileSystemError>;
  readonly targetExists: (filePath: string) => Effect.Effect<boolean, FileSystemError>;
  readonly writeFile: (filePath: string, content: string) => Effect.Effect<void, FileSystemError>;
}

export class FileSystem extends Context.Tag("@openbackpack/core/FileSystem")<FileSystem, FileSystemService>() {}

export const NodeFileSystemLive = Layer.succeed(FileSystem, {
  copyDirectory: (sourcePath, targetPath) =>
    tryFileSystem("copy directory", targetPath, () => cp(sourcePath, targetPath, { recursive: true })),

  copyFile: (sourcePath, targetPath) => tryFileSystem("copy file", targetPath, () => copyFile(sourcePath, targetPath)),

  lstat: (filePath) => tryFileSystem("read file metadata", filePath, () => lstat(filePath)),

  lstatIfExists: (filePath) =>
    tryFileSystem("read file metadata", filePath, async () => {
      try {
        return await lstat(filePath);
      } catch (cause) {
        if (isEnoent(cause)) {
          return undefined;
        }

        throw cause;
      }
    }),

  makeDirectory: (directoryPath) =>
    tryFileSystem("create directory", directoryPath, async () => {
      await mkdir(directoryPath, { recursive: true });
    }),

  pathExists: (filePath) =>
    tryFileSystem("check path", filePath, async () => {
      try {
        await access(filePath, constants.F_OK);
        return true;
      } catch (cause) {
        if (isEnoent(cause)) {
          return false;
        }

        throw cause;
      }
    }),

  readFile: (filePath) => tryFileSystem("read file", filePath, () => readFile(filePath, "utf8")),

  readFileBuffer: (filePath) => tryFileSystem("read file", filePath, () => readFile(filePath)),

  remove: (filePath, options = {}) =>
    tryFileSystem("remove path", filePath, () =>
      rm(filePath, {
        force: Boolean(options.force),
        recursive: Boolean(options.recursive),
      }),
    ),

  symlinkDirectory: (sourcePath, targetPath) =>
    tryFileSystem("create symlink", targetPath, () => symlink(sourcePath, targetPath, "dir")),

  targetExists: (filePath) =>
    tryFileSystem("check target", filePath, async () => {
      try {
        await lstat(filePath);
        return true;
      } catch (cause) {
        if (isEnoent(cause)) {
          return false;
        }

        throw cause;
      }
    }),

  writeFile: (filePath, content) => tryFileSystem("write file", filePath, () => writeFile(filePath, content, "utf8")),
});

const tryFileSystem = <A>(operation: string, filePath: string, tryPromise: () => Promise<A>) =>
  Effect.tryPromise({
    try: tryPromise,
    catch: (cause) => new FileSystemError({ operation, path: filePath, cause }),
  });
