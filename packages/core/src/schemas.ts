import { z } from "zod";

export const capabilityManifestSchemaId = "https://schemas.openbackpack.org/capability/v1/schema.json";

export const capabilityNameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Use letters, numbers, dots, underscores, or hyphens only.");

export const agentNameSchema = z.enum(["codex"]);

export const targetScopeSchema = z.enum(["global", "project"]);

export const installModeSchema = z.enum(["link", "copy"]);

export const targetRecordSchema = z.object({
  agent: agentNameSchema,
  scope: targetScopeSchema,
  mode: installModeSchema,
  path: z.string(),
  updatedAt: z.string(),
});

export const capabilityRecordSchema = z.object({
  name: capabilityNameSchema,
  sourcePath: z.string(),
  storePath: z.string(),
  hash: z.string(),
  addedAt: z.string(),
  updatedAt: z.string(),
  targets: z.array(targetRecordSchema).default([]),
});

export const lockFileSchema = z.object({
  version: z.literal(1),
  capabilities: z.record(z.string(), capabilityRecordSchema).default({}),
});

export const capabilityManifestSchema = z.object({
  $schema: z.literal(capabilityManifestSchemaId).optional(),
  schemaVersion: z.literal(1),
  name: capabilityNameSchema,
  sourcePath: z.string(),
  hash: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  supportedFiles: z.array(z.literal("SKILL.md")),
});

export type CapabilityManifest = z.infer<typeof capabilityManifestSchema>;
export type CapabilityRecord = z.infer<typeof capabilityRecordSchema>;
export type LockFile = z.infer<typeof lockFileSchema>;
export type TargetRecord = z.infer<typeof targetRecordSchema>;
export type AgentName = z.infer<typeof agentNameSchema>;
export type InstallMode = z.infer<typeof installModeSchema>;
export type TargetScope = z.infer<typeof targetScopeSchema>;

export const defaultLockFile = (): LockFile => ({
  version: 1,
  capabilities: {},
});
