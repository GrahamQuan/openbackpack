import { Effect } from "effect";
import type { z } from "zod";

import { JsonParseError, ValidationError } from "./errors.js";
import { capabilityManifestSchema, capabilityNameSchema, lockFileSchema } from "./schemas.js";

export const parseCapabilityName = (value: string) =>
  parseWithSchema(capabilityNameSchema, value, `Invalid capability name "${value}"`);

export const parseCapabilityManifest = (value: unknown) =>
  parseWithSchema(capabilityManifestSchema, value, "Invalid capability manifest.");

export const parseLockFile = (value: unknown) => parseWithSchema(lockFileSchema, value, "Invalid lock file.");

export const parseJson = (raw: string, filePath: string) =>
  Effect.try({
    try: () => JSON.parse(raw) as unknown,
    catch: (cause) => new JsonParseError({ path: filePath, cause }),
  });

const parseWithSchema = <Schema extends z.ZodTypeAny>(schema: Schema, value: unknown, message: string) =>
  Effect.suspend(() => {
    const parsed = schema.safeParse(value);

    if (parsed.success) {
      return Effect.succeed(parsed.data as z.infer<Schema>);
    }

    return Effect.fail(
      new ValidationError({
        message: `${message}: ${parsed.error.issues[0]?.message ?? "Validation failed."}`,
        cause: parsed.error,
      }),
    );
  });
