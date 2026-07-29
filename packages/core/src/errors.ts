import { Data } from "effect";

export class ValidationError extends Data.TaggedError("ValidationError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

export class JsonParseError extends Data.TaggedError("JsonParseError")<{
  readonly path: string;
  readonly cause: unknown;
}> {}

export class FileSystemError extends Data.TaggedError("FileSystemError")<{
  readonly operation: string;
  readonly path: string;
  readonly cause: unknown;
}> {}

export class MissingFolderError extends Data.TaggedError("MissingFolderError")<{
  readonly path: string;
}> {}

export class MissingSkillFileError extends Data.TaggedError("MissingSkillFileError")<{
  readonly path: string;
}> {}

export class NotDirectoryError extends Data.TaggedError("NotDirectoryError")<{
  readonly path: string;
}> {}

export class NotFileError extends Data.TaggedError("NotFileError")<{
  readonly path: string;
}> {}

export class CapabilityAlreadyExistsError extends Data.TaggedError("CapabilityAlreadyExistsError")<{
  readonly name: string;
}> {}

export class UnknownCapabilityError extends Data.TaggedError("UnknownCapabilityError")<{
  readonly name: string;
}> {}

export class CapabilityStoreMissingError extends Data.TaggedError("CapabilityStoreMissingError")<{
  readonly path: string;
}> {}

export class TargetAlreadyExistsError extends Data.TaggedError("TargetAlreadyExistsError")<{
  readonly path: string;
}> {}

export class NonSymlinkTargetError extends Data.TaggedError("NonSymlinkTargetError")<{
  readonly path: string;
}> {}

export type OpenBackpackError =
  | ValidationError
  | JsonParseError
  | FileSystemError
  | MissingFolderError
  | MissingSkillFileError
  | NotDirectoryError
  | NotFileError
  | CapabilityAlreadyExistsError
  | UnknownCapabilityError
  | CapabilityStoreMissingError
  | TargetAlreadyExistsError
  | NonSymlinkTargetError;

export const formatOpenBackpackError = (error: unknown): string => {
  if (!isTaggedError(error)) {
    return error instanceof Error ? error.message : String(error);
  }

  switch (error["_tag"]) {
    case "ValidationError":
      return error.message;

    case "JsonParseError":
      return `Could not parse JSON at ${error.path}: ${formatCause(error.cause)}`;

    case "FileSystemError":
      return `${error.operation} failed for ${error.path}: ${formatCause(error.cause)}`;

    case "MissingFolderError":
      return `Folder does not exist: ${error.path}`;

    case "MissingSkillFileError":
      return `Only local folders with SKILL.md are supported. Missing: ${error.path}`;

    case "NotDirectoryError":
      return `Expected a folder: ${error.path}`;

    case "NotFileError":
      return `SKILL.md must be a file: ${error.path}`;

    case "CapabilityAlreadyExistsError":
      return `Capability already exists: ${error.name}. Use --force to replace it.`;

    case "UnknownCapabilityError":
      return `Unknown capability: ${error.name}. Add it first with openbp add <local-path>.`;

    case "CapabilityStoreMissingError":
      return `Capability store folder is missing: ${error.path}`;

    case "TargetAlreadyExistsError":
      return `Target already exists: ${error.path}. Use --force to replace it.`;

    case "NonSymlinkTargetError":
      return `Refusing to unlink non-symlink target: ${error.path}`;
  }
};

export const isEnoent = (cause: unknown) =>
  typeof cause === "object" && cause !== null && "code" in cause && cause.code === "ENOENT";

const isTaggedError = (error: unknown): error is OpenBackpackError =>
  typeof error === "object" && error !== null && "_tag" in error;

const formatCause = (cause: unknown) => {
  if (cause instanceof Error) {
    return cause.message;
  }

  return String(cause);
};
