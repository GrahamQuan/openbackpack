import { formatOpenBackpackError, openBackpackCommandName, runOpenBackpack } from "@openbackpack/core";
import { Console, Effect } from "effect";

import { CliUsageError, helpText, parseHumanCliArgs } from "./argv.js";
import { runHumanCliCommand } from "./render.js";

export const runCLI = () =>
  runOpenBackpack(program).catch((error: unknown) => {
    console.error(`${openBackpackCommandName}: ${formatCliError(error)}`);
    process.exitCode = 1;
  });

const program = Effect.gen(function* () {
  const action = yield* parseHumanCliArgs(process.argv.slice(2));

  switch (action.type) {
    case "help":
      yield* Console.log(helpText.trim());
      return;

    case "command":
      yield* runHumanCliCommand(action.command);
      return;
  }
});

const formatCliError = (error: unknown) => {
  if (error instanceof CliUsageError) {
    return error.message;
  }

  return formatOpenBackpackError(error);
};
