import { mkdtemp, mkdir, readFile, realpath, rm, writeFile, lstat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { runOpenBackpackToolCall, type RuntimeOptions } from "../src/index.js";

type TestWorkspace = {
  readonly codexGlobalSkillsDir: string;
  readonly repoDir: string;
  readonly root: string;
  readonly sourceDir: string;
  readonly runtimeOptions: RuntimeOptions;
  readonly skillName: string;
  readonly skillText: string;
  readonly storeDir: string;
};

const tempRoots: Array<string> = [];

afterEach(async () => {
  await Promise.all(tempRoots.map((root) => rm(root, { force: true, recursive: true })));
  tempRoots.length = 0;
});

describe("core command execution", () => {
  it("adds a local skill folder to the store and lists it", async () => {
    const workspace = await createWorkspace("review-skill");

    const addResult = await runOpenBackpackToolCall(
      {
        type: "add",
        localPath: workspace.sourceDir,
      },
      workspace.runtimeOptions,
    );

    expect(addResult).toMatchObject({
      type: "add",
      name: workspace.skillName,
      sourcePath: workspace.sourceDir,
    });

    if (addResult.type !== "add") {
      throw new Error(`Expected add result, received ${addResult.type}`);
    }

    await expect(readFile(path.join(addResult.storePath, "SKILL.md"), "utf8")).resolves.toBe(workspace.skillText);

    const listResult = await runOpenBackpackToolCall(
      {
        type: "list",
      },
      workspace.runtimeOptions,
    );

    expect(listResult).toMatchObject({
      type: "list",
      capabilities: [
        {
          hash: addResult.hash,
          name: workspace.skillName,
          sourcePath: workspace.sourceDir,
          storePath: addResult.storePath,
          targets: [],
        },
      ],
    });
  });

  it("installs a capability to a Codex project target using the neutral install command", async () => {
    const workspace = await createWorkspace("project-skill");
    await addWorkspaceSkill(workspace);

    const installResult = await runOpenBackpackToolCall(
      {
        type: "install",
        skill: workspace.skillName,
        target: {
          agent: "codex",
          mode: "copy",
          repoPath: workspace.repoDir,
          scope: "project",
        },
      },
      workspace.runtimeOptions,
    );

    const expectedTargetPath = path.join(workspace.repoDir, ".agents", "skills", workspace.skillName);

    expect(installResult).toMatchObject({
      type: "install",
      mode: "copy",
      name: workspace.skillName,
      target: {
        agent: "codex",
        mode: "copy",
        path: expectedTargetPath,
        scope: "project",
      },
      targetPath: expectedTargetPath,
    });

    const targetStat = await lstat(expectedTargetPath);
    expect(targetStat.isDirectory()).toBe(true);
    expect(targetStat.isSymbolicLink()).toBe(false);
    await expect(readFile(path.join(expectedTargetPath, "SKILL.md"), "utf8")).resolves.toBe(workspace.skillText);

    const listResult = await runOpenBackpackToolCall(
      {
        type: "list",
      },
      workspace.runtimeOptions,
    );

    expect(listResult).toMatchObject({
      type: "list",
      capabilities: [
        {
          name: workspace.skillName,
          targets: [
            {
              agent: "codex",
              mode: "copy",
              path: expectedTargetPath,
              scope: "project",
            },
          ],
        },
      ],
    });
  });

  it("links and uninstalls a Codex global target using neutral commands", async () => {
    const workspace = await createWorkspace("global-skill");
    const addResult = await addWorkspaceSkill(workspace);

    const installResult = await runOpenBackpackToolCall(
      {
        type: "install",
        skill: workspace.skillName,
        target: {
          agent: "codex",
          mode: "link",
          scope: "global",
        },
      },
      workspace.runtimeOptions,
    );

    const expectedTargetPath = path.join(workspace.codexGlobalSkillsDir, workspace.skillName);

    expect(installResult).toMatchObject({
      type: "install",
      mode: "link",
      name: workspace.skillName,
      targetPath: expectedTargetPath,
    });

    if (addResult.type !== "add") {
      throw new Error(`Expected add result, received ${addResult.type}`);
    }

    const targetStat = await lstat(expectedTargetPath);
    expect(targetStat.isSymbolicLink()).toBe(true);
    await expect(realpath(expectedTargetPath)).resolves.toBe(await realpath(addResult.storePath));

    const uninstallResult = await runOpenBackpackToolCall(
      {
        type: "uninstall",
        skill: workspace.skillName,
        target: {
          agent: "codex",
          scope: "global",
        },
      },
      workspace.runtimeOptions,
    );

    expect(uninstallResult).toMatchObject({
      type: "uninstall",
      name: workspace.skillName,
      removed: true,
      targetPath: expectedTargetPath,
    });
    await expect(lstat(expectedTargetPath)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("keeps Codex compatibility commands on top of the neutral target layer", async () => {
    const workspace = await createWorkspace("compat-skill");
    await addWorkspaceSkill(workspace);

    const copyResult = await runOpenBackpackToolCall(
      {
        type: "copyProject",
        repoPath: workspace.repoDir,
        skill: workspace.skillName,
      },
      workspace.runtimeOptions,
    );

    const expectedProjectPath = path.join(workspace.repoDir, ".agents", "skills", workspace.skillName);
    expect(copyResult).toMatchObject({
      type: "copyProject",
      mode: "copy",
      name: workspace.skillName,
      targetPath: expectedProjectPath,
    });

    const linkResult = await runOpenBackpackToolCall(
      {
        type: "linkGlobal",
        skill: workspace.skillName,
      },
      workspace.runtimeOptions,
    );

    const expectedGlobalPath = path.join(workspace.codexGlobalSkillsDir, workspace.skillName);
    expect(linkResult).toMatchObject({
      type: "linkGlobal",
      mode: "link",
      name: workspace.skillName,
      targetPath: expectedGlobalPath,
    });

    const unlinkResult = await runOpenBackpackToolCall(
      {
        type: "unlinkGlobal",
        skill: workspace.skillName,
      },
      workspace.runtimeOptions,
    );

    expect(unlinkResult).toMatchObject({
      type: "unlinkGlobal",
      name: workspace.skillName,
      removed: true,
      targetPath: expectedGlobalPath,
    });
  });
});

const createWorkspace = async (skillName: string): Promise<TestWorkspace> => {
  const root = await mkdtemp(path.join(os.tmpdir(), "openbackpack-core-"));
  tempRoots.push(root);

  const sourceDir = path.join(root, "sources", skillName);
  const repoDir = path.join(root, "repo");
  const storeDir = path.join(root, "store");
  const codexGlobalSkillsDir = path.join(root, "codex-global");
  const skillText = `# ${skillName}\n\nTest skill instructions.\n`;

  await mkdir(sourceDir, { recursive: true });
  await mkdir(repoDir, { recursive: true });
  await writeFile(path.join(sourceDir, "SKILL.md"), skillText, "utf8");

  return {
    codexGlobalSkillsDir,
    repoDir,
    root,
    sourceDir,
    runtimeOptions: {
      codexGlobalSkillsDir,
      cwd: root,
      env: {},
      homeDir: root,
      storeDir,
    },
    skillName,
    skillText,
    storeDir,
  };
};

const addWorkspaceSkill = (workspace: TestWorkspace) =>
  runOpenBackpackToolCall(
    {
      type: "add",
      localPath: workspace.sourceDir,
    },
    workspace.runtimeOptions,
  );
