import { Effect } from "effect";
import { z } from "zod";

import {
  addCapability,
  copyCapabilityToProject,
  getCapabilityTargetPath,
  getCodexGlobalSkillPath,
  getCodexProjectSkillPath,
  initStore,
  installCapability,
  linkGlobalCapability,
  listCapabilities,
  uninstallCapability,
  unlinkGlobalCapability,
} from "./capabilities.js";
import { openBackpackVersion } from "./constants.js";
import { ValidationError } from "./errors.js";
import { agentNameSchema, capabilityRecordSchema, targetRecordSchema } from "./schemas.js";

const installTargetSchema = z.discriminatedUnion("scope", [
  z.object({
    agent: agentNameSchema,
    mode: z.literal("link"),
    scope: z.literal("global"),
  }),
  z.object({
    agent: agentNameSchema,
    mode: z.literal("copy"),
    repoPath: z.string().min(1),
    scope: z.literal("project"),
  }),
]);

const uninstallTargetSchema = z.object({
  agent: agentNameSchema,
  scope: z.literal("global"),
});

export const openBackpackCommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("version"),
  }),
  z.object({
    type: z.literal("init"),
    force: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("add"),
    localPath: z.string().min(1),
    force: z.boolean().optional(),
    name: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal("install"),
    force: z.boolean().optional(),
    skill: z.string().min(1),
    target: installTargetSchema,
  }),
  z.object({
    type: z.literal("linkGlobal"),
    skill: z.string().min(1),
    force: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("copyProject"),
    repoPath: z.string().min(1),
    skill: z.string().min(1),
    force: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("list"),
  }),
  z.object({
    type: z.literal("uninstall"),
    skill: z.string().min(1),
    target: uninstallTargetSchema,
  }),
  z.object({
    type: z.literal("unlinkGlobal"),
    skill: z.string().min(1),
  }),
]);

export type OpenBackpackCommand = z.infer<typeof openBackpackCommandSchema>;

export const openBackpackCommandResultSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("version"),
    version: z.string(),
  }),
  z.object({
    type: z.literal("init"),
    capabilitiesDir: z.string(),
    lockCreated: z.boolean(),
    lockFilePath: z.string(),
    storeDir: z.string(),
  }),
  z.object({
    type: z.literal("add"),
    hash: z.string(),
    name: z.string(),
    sourcePath: z.string(),
    storePath: z.string(),
  }),
  z.object({
    type: z.literal("install"),
    mode: z.enum(["copy", "link"]),
    name: z.string(),
    storePath: z.string(),
    target: targetRecordSchema,
    targetPath: z.string(),
  }),
  z.object({
    type: z.literal("linkGlobal"),
    mode: z.literal("link"),
    name: z.string(),
    storePath: z.string(),
    targetPath: z.string(),
  }),
  z.object({
    type: z.literal("copyProject"),
    mode: z.literal("copy"),
    name: z.string(),
    storePath: z.string(),
    targetPath: z.string(),
  }),
  z.object({
    type: z.literal("list"),
    capabilities: z.array(capabilityRecordSchema),
  }),
  z.object({
    type: z.literal("uninstall"),
    name: z.string(),
    removed: z.boolean(),
    target: uninstallTargetSchema,
    targetPath: z.string(),
  }),
  z.object({
    type: z.literal("unlinkGlobal"),
    name: z.string(),
    removed: z.boolean(),
    targetPath: z.string(),
  }),
]);

export type OpenBackpackCommandResult = z.infer<typeof openBackpackCommandResultSchema>;

export type OpenBackpackCommandPreview =
  | {
      readonly type: "target";
      readonly commandType: "copyProject" | "install" | "linkGlobal" | "uninstall";
      readonly targetPath: string;
    }
  | {
      readonly type: "none";
    };

export const parseOpenBackpackCommand = (input: unknown) =>
  Effect.suspend(() => {
    const parsed = openBackpackCommandSchema.safeParse(input);

    if (parsed.success) {
      return Effect.succeed(parsed.data);
    }

    return Effect.fail(
      new ValidationError({
        message: `Invalid OpenBackpack command: ${parsed.error.issues[0]?.message ?? "Validation failed."}`,
        cause: parsed.error,
      }),
    );
  });

export const previewOpenBackpackCommand = (command: OpenBackpackCommand) =>
  Effect.gen(function* () {
    switch (command.type) {
      case "install":
        return {
          type: "target",
          commandType: "install",
          targetPath: yield* getCapabilityTargetPath(command.skill, command.target),
        } satisfies OpenBackpackCommandPreview;

      case "linkGlobal":
        return {
          type: "target",
          commandType: "linkGlobal",
          targetPath: yield* getCodexGlobalSkillPath(command.skill),
        } satisfies OpenBackpackCommandPreview;

      case "copyProject":
        return {
          type: "target",
          commandType: "copyProject",
          targetPath: yield* getCodexProjectSkillPath(command.repoPath, command.skill),
        } satisfies OpenBackpackCommandPreview;

      case "uninstall":
        return {
          type: "target",
          commandType: "uninstall",
          targetPath: yield* getCapabilityTargetPath(command.skill, command.target),
        } satisfies OpenBackpackCommandPreview;

      default:
        return {
          type: "none",
        } satisfies OpenBackpackCommandPreview;
    }
  });

export const executeOpenBackpackCommand = (command: OpenBackpackCommand) =>
  Effect.gen(function* () {
    switch (command.type) {
      case "version":
        return {
          type: "version",
          version: openBackpackVersion,
        } satisfies OpenBackpackCommandResult;

      case "init":
        return {
          type: "init",
          ...(yield* initStore({ force: command.force })),
        } satisfies OpenBackpackCommandResult;

      case "add":
        return {
          type: "add",
          ...(yield* addCapability(command.localPath, {
            force: command.force,
            name: command.name,
          })),
        } satisfies OpenBackpackCommandResult;

      case "install":
        return {
          type: "install",
          ...(yield* installCapability(command.skill, command.target, { force: command.force })),
        } satisfies OpenBackpackCommandResult;

      case "linkGlobal":
        return {
          type: "linkGlobal",
          ...(yield* linkGlobalCapability(command.skill, { force: command.force })),
        } satisfies OpenBackpackCommandResult;

      case "copyProject":
        return {
          type: "copyProject",
          ...(yield* copyCapabilityToProject(command.repoPath, command.skill, { force: command.force })),
        } satisfies OpenBackpackCommandResult;

      case "list":
        return {
          type: "list",
          capabilities: yield* listCapabilities(),
        } satisfies OpenBackpackCommandResult;

      case "uninstall":
        return {
          type: "uninstall",
          ...(yield* uninstallCapability(command.skill, command.target)),
        } satisfies OpenBackpackCommandResult;

      case "unlinkGlobal":
        return {
          type: "unlinkGlobal",
          ...(yield* unlinkGlobalCapability(command.skill)),
        } satisfies OpenBackpackCommandResult;
    }
  });

export const executeOpenBackpackToolCall = (input: unknown) =>
  Effect.gen(function* () {
    const command = yield* parseOpenBackpackCommand(input);

    return yield* executeOpenBackpackCommand(command);
  });
