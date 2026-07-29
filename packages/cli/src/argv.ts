import type { OpenBackpackCommand } from "@openbackpack/core";
import { openBackpackCommandName, openBackpackFullCommandName, openBackpackVersion } from "@openbackpack/core";
import { Data, Effect } from "effect";

type Flags = {
  force: boolean;
  global: boolean;
  help: boolean;
  name?: string;
  project?: string;
  rest: ReadonlyArray<string>;
};

type HumanCliAction =
  | {
      readonly type: "help";
    }
  | {
      readonly type: "command";
      readonly command: OpenBackpackCommand;
    };

export class CliUsageError extends Data.TaggedError("CliUsageError")<{
  readonly message: string;
}> {}

export const helpText = `
OpenBackpack ${openBackpackVersion}

Usage:
  ${openBackpackCommandName} init [--force]
  ${openBackpackCommandName} add <local-path> [--name <skill>] [--force]
  ${openBackpackCommandName} link --global <skill> [--force]
  ${openBackpackCommandName} copy --project <repo> <skill> [--force]
  ${openBackpackCommandName} list
  ${openBackpackCommandName} unlink <skill>
  ${openBackpackCommandName} --version

Aliases:
  ${openBackpackCommandName} is the short alias for ${openBackpackFullCommandName}.

MVP constraints:
  - Local folders only
  - SKILL.md only
  - Codex adapter only
  - No script execution
  - No overwrite unless --force
`;

export const parseHumanCliArgs = (argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const [command, ...commandArgs] = stripOptionSeparator(argv);

    if (!command || command === "help" || command === "--help" || command === "-h") {
      return {
        type: "help",
      } satisfies HumanCliAction;
    }

    if (command === "--version" || command === "-v") {
      return {
        type: "command",
        command: {
          type: "version",
        },
      } satisfies HumanCliAction;
    }

    const flags = yield* parseFlags(commandArgs);
    if (flags.help) {
      return {
        type: "help",
      } satisfies HumanCliAction;
    }

    switch (command) {
      case "init":
        yield* expectNoExtraArgs(flags);
        return {
          type: "command",
          command: {
            type: "init",
            force: flags.force,
          },
        } satisfies HumanCliAction;

      case "add":
        return {
          type: "command",
          command: {
            type: "add",
            localPath: yield* expectOneArg(flags, `${openBackpackCommandName} add <local-path>`),
            force: flags.force,
            name: flags.name,
          },
        } satisfies HumanCliAction;

      case "link":
        if (!flags.global) {
          return yield* failUsage("MVP link only supports --global.");
        }

        return {
          type: "command",
          command: {
            type: "linkGlobal",
            skill: yield* expectOneArg(flags, `${openBackpackCommandName} link --global <skill>`),
            force: flags.force,
          },
        } satisfies HumanCliAction;

      case "copy":
        if (!flags.project) {
          return yield* failUsage("MVP copy requires --project <repo>.");
        }

        return {
          type: "command",
          command: {
            type: "copyProject",
            repoPath: flags.project,
            skill: yield* expectOneArg(flags, `${openBackpackCommandName} copy --project <repo> <skill>`),
            force: flags.force,
          },
        } satisfies HumanCliAction;

      case "list":
        yield* expectNoExtraArgs(flags);
        return {
          type: "command",
          command: {
            type: "list",
          },
        } satisfies HumanCliAction;

      case "unlink":
        return {
          type: "command",
          command: {
            type: "unlinkGlobal",
            skill: yield* expectOneArg(flags, `${openBackpackCommandName} unlink <skill>`),
          },
        } satisfies HumanCliAction;

      default:
        return yield* failUsage(`Unknown command: ${command}`);
    }
  });

const stripOptionSeparator = (args: ReadonlyArray<string>) => (args[0] === "--" ? args.slice(1) : [...args]);

const parseFlags = (args: ReadonlyArray<string>) =>
  Effect.suspend(() => {
    const rest: Array<string> = [];
    const flags: Flags = {
      force: false,
      global: false,
      help: false,
      rest,
    };

    for (let index = 0; index < args.length; index += 1) {
      const arg = args[index];

      switch (arg) {
        case "--force":
          flags.force = true;
          break;

        case "--global":
          flags.global = true;
          break;

        case "--help":
        case "-h":
          flags.help = true;
          break;

        case "--name": {
          const value = readOptionValue(args, index, "--name");
          if (value instanceof CliUsageError) {
            return Effect.fail(value);
          }

          flags.name = value;
          index += 1;
          break;
        }

        case "--project": {
          const value = readOptionValue(args, index, "--project");
          if (value instanceof CliUsageError) {
            return Effect.fail(value);
          }

          flags.project = value;
          index += 1;
          break;
        }

        default:
          if (arg.startsWith("--")) {
            return Effect.fail(new CliUsageError({ message: `Unknown option: ${arg}` }));
          }

          rest.push(arg);
          break;
      }
    }

    return Effect.succeed(flags);
  });

const readOptionValue = (args: ReadonlyArray<string>, index: number, name: string) => {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    return new CliUsageError({ message: `Missing value for ${name}.` });
  }

  return value;
};

const expectOneArg = (flags: Flags, usage: string) => {
  if (flags.rest.length !== 1) {
    return failUsage(`Expected exactly one argument. Usage: ${usage}`);
  }

  return Effect.succeed(flags.rest[0]);
};

const expectNoExtraArgs = (flags: Flags) => {
  if (flags.rest.length > 0) {
    return failUsage(`Unexpected argument: ${flags.rest[0]}`);
  }

  return Effect.void;
};

const failUsage = (message: string) => Effect.fail(new CliUsageError({ message }));
