import { executeOpenBackpackToolCall } from "./commands.js";
import { runOpenBackpack, type RuntimeOptions } from "./runtime.js";

export const runOpenBackpackToolCall = (input: unknown, options: RuntimeOptions = {}) =>
  runOpenBackpack(executeOpenBackpackToolCall(input), options);
