import {
  formatOpenBackpackError,
  openBackpackCommandSchema,
  openBackpackCommandResultSchema,
  runOpenBackpackToolCall,
  type OpenBackpackCommandResult,
  type RuntimeOptions,
} from "@openbackpack/core";
import { tool } from "ai";
import { z } from "zod";

export const openBackpackAgentToolResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    result: openBackpackCommandResultSchema,
  }),
  z.object({
    ok: z.literal(false),
    error: z.object({
      message: z.string(),
    }),
  }),
]);

export type OpenBackpackAgentToolResult =
  | {
      readonly ok: true;
      readonly result: OpenBackpackCommandResult;
    }
  | {
      readonly ok: false;
      readonly error: {
        readonly message: string;
      };
    };

export type CreateOpenBackpackToolOptions = RuntimeOptions & {
  readonly description?: string;
};

export const createOpenBackpackTool = (options: CreateOpenBackpackToolOptions = {}) =>
  tool({
    description:
      options.description ??
      "Run OpenBackpack commands for capability management and agent target installation. Returns structured result or error information for the calling AI agent.",
    inputSchema: openBackpackCommandSchema,
    outputSchema: openBackpackAgentToolResultSchema,
    execute: async (input): Promise<OpenBackpackAgentToolResult> => {
      try {
        return {
          ok: true,
          result: await runOpenBackpackToolCall(input, options),
        };
      } catch (error) {
        return {
          ok: false,
          error: {
            message: formatOpenBackpackError(error),
          },
        };
      }
    },
  });

export const openBackpackTool = createOpenBackpackTool();

export const openBackpackTools = {
  openbackpack: openBackpackTool,
};
