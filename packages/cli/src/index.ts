#!/usr/bin/env node
import nodeModule from "node:module";

type CliEntryModule = {
  readonly runCLI?: () => Promise<void> | void;
};

// Keep this path centralized so alternate CLI entry files are easy to add or switch.
const cliEntryFile = "./cli.js";

const enableNodeCompileCache = () => {
  const { enableCompileCache } = nodeModule;

  if (!enableCompileCache) {
    return;
  }

  try {
    enableCompileCache();
  } catch {}
};

const runEntryFile = async (entryFile: string) => {
  const entryModule = (await import(entryFile)) as CliEntryModule;

  if (typeof entryModule.runCLI !== "function") {
    throw new TypeError(`CLI entry file ${entryFile} must export runCLI().`);
  }

  await entryModule.runCLI();
};

enableNodeCompileCache();
await runEntryFile(cliEntryFile);
