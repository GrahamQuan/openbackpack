import {
  executeOpenBackpackCommand,
  type OpenBackpackCommand,
  type OpenBackpackCommandPreview,
  type OpenBackpackCommandResult,
  previewOpenBackpackCommand,
} from "@openbackpack/core";
import { Console, Effect } from "effect";

export const runHumanCliCommand = (command: OpenBackpackCommand) =>
  Effect.gen(function* () {
    yield* renderCommandPreview(yield* previewOpenBackpackCommand(command));
    yield* renderCommandResult(yield* executeOpenBackpackCommand(command));
  });

const renderCommandPreview = (preview: OpenBackpackCommandPreview) =>
  Effect.gen(function* () {
    switch (preview.type) {
      case "target":
        yield* Console.log(`Target: ${preview.targetPath}`);
        return;

      case "none":
        return;
    }
  });

const renderCommandResult = (result: OpenBackpackCommandResult) =>
  Effect.gen(function* () {
    switch (result.type) {
      case "version":
        yield* Console.log(result.version);
        return;

      case "init": {
        const verb = result.lockCreated ? "Initialized" : "Already initialized";

        yield* Console.log(`${verb}: ${result.storeDir}`);
        yield* Console.log(`Capabilities: ${result.capabilitiesDir}`);
        yield* Console.log(`Lockfile: ${result.lockFilePath}`);
        return;
      }

      case "add":
        yield* Console.log(`Added: ${result.name}`);
        yield* Console.log(`Source: ${result.sourcePath}`);
        yield* Console.log(`Store: ${result.storePath}`);
        yield* Console.log(`Hash: ${result.hash}`);
        return;

      case "install":
        yield* Console.log(`${formatInstallVerb(result.mode)}: ${result.name}`);
        return;

      case "linkGlobal":
        yield* Console.log(`Linked: ${result.name}`);
        return;

      case "copyProject":
        yield* Console.log(`Copied: ${result.name}`);
        return;

      case "list":
        if (result.capabilities.length === 0) {
          yield* Console.log("No capabilities added yet.");
          return;
        }

        for (const capability of result.capabilities) {
          yield* Console.log(`${capability.name}`);
          yield* Console.log(`  source: ${capability.sourcePath}`);
          yield* Console.log(`  hash: ${capability.hash}`);
          yield* Console.log(`  store: ${capability.storePath}`);
          for (const target of capability.targets) {
            yield* Console.log(`  target: ${target.agent}/${target.scope}/${target.mode} ${target.path}`);
          }
        }
        return;

      case "uninstall":
        if (result.removed) {
          yield* Console.log(`Uninstalled: ${result.name}`);
          yield* Console.log(`Target: ${result.targetPath}`);
          return;
        }

        yield* Console.log(`No target found: ${result.targetPath}`);
        return;

      case "unlinkGlobal":
        if (result.removed) {
          yield* Console.log(`Unlinked: ${result.name}`);
          yield* Console.log(`Target: ${result.targetPath}`);
          return;
        }

        yield* Console.log(`No global link found: ${result.targetPath}`);
        return;
    }
  });

const formatInstallVerb = (mode: "copy" | "link") => (mode === "link" ? "Linked" : "Copied");
