import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packagesRoot = path.join(repositoryRoot, "packages");
const expectedRepositoryUrl = "https://github.com/GrahamQuan/openbackpack";

type PackageManifest = {
  name?: string;
  version?: string;
  private?: boolean;
  license?: string;
  files?: string[];
  bin?: string | Record<string, string>;
  exports?: Record<string, unknown>;
  repository?: {
    type?: string;
    url?: string;
    directory?: string;
  };
  publishConfig?: {
    access?: string;
  };
};

const fail = (message: string): never => {
  throw new Error(message);
};

const readJson = async <T>(filePath: string): Promise<T> => JSON.parse(await readFile(filePath, "utf8")) as T;

const collectStringTargets = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value];
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  return Object.values(value).flatMap(collectStringTargets);
};

const assertBuiltTargetsExist = async (packageDirectory: string, manifest: PackageManifest) => {
  const binTargets =
    typeof manifest.bin === "string" ? [manifest.bin] : manifest.bin ? Object.values(manifest.bin) : [];
  const targets = [...binTargets, ...collectStringTargets(manifest.exports)];

  for (const target of targets) {
    const normalizedTarget = target.replace(/^\.\//, "");
    try {
      await readFile(path.join(packageDirectory, normalizedTarget));
    } catch {
      fail(`${manifest.name}: published target does not exist after build: ${target}`);
    }
  }
};

const assertManifest = (packageName: string, packageDirectoryName: string, manifest: PackageManifest) => {
  if (manifest.publishConfig?.access !== "public") {
    fail(`${packageName}: publishConfig.access must be public`);
  }

  if (manifest.license !== "MIT") {
    fail(`${packageName}: license must be MIT`);
  }

  if (JSON.stringify(manifest.files) !== JSON.stringify(["dist"])) {
    fail(`${packageName}: files must be exactly ["dist"]`);
  }

  if (manifest.repository?.type !== "git" || manifest.repository.url !== expectedRepositoryUrl) {
    fail(`${packageName}: repository must be ${expectedRepositoryUrl}`);
  }

  if (manifest.repository.directory !== `packages/${packageDirectoryName}`) {
    fail(`${packageName}: repository.directory must be packages/${packageDirectoryName}`);
  }
};

const assertTarball = async (packageDirectory: string, packageName: string, destination: string): Promise<void> => {
  const { stdout } = await execFileAsync("pnpm", ["pack", "--pack-destination", destination, "--json"], {
    cwd: packageDirectory,
  });
  const packResult = JSON.parse(stdout) as { filename?: string; files?: { path: string }[] };

  if (!packResult.filename) {
    fail(`${packageName}: pnpm pack did not return a tarball filename`);
  }

  const packedPaths = (packResult.files ?? []).map((file) => file.path);
  for (const requiredFile of ["LICENSE", "README.md", "package.json"]) {
    if (!packedPaths.includes(requiredFile)) {
      fail(`${packageName}: tarball is missing ${requiredFile}`);
    }
  }

  const unexpectedPath = packedPaths.find(
    (filePath) =>
      filePath !== "LICENSE" &&
      filePath !== "README.md" &&
      filePath !== "package.json" &&
      !filePath.startsWith("dist/"),
  );
  if (unexpectedPath) {
    fail(`${packageName}: tarball contains unexpected path ${unexpectedPath}`);
  }

  const { stdout: packedManifestText } = await execFileAsync(
    "tar",
    ["-xOf", packResult.filename, "package/package.json"],
    { cwd: repositoryRoot },
  );
  if (packedManifestText.includes("workspace:")) {
    fail(`${packageName}: packed manifest still contains a workspace: dependency`);
  }
};

const main = async () => {
  const packageDirectories = (await readdir(packagesRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();
  const temporaryDirectory = await mkdtemp(path.join(tmpdir(), "openbackpack-release-"));
  let checkedPackages = 0;

  try {
    for (const packageDirectoryName of packageDirectories) {
      const packageDirectory = path.join(packagesRoot, packageDirectoryName);
      const manifest = await readJson<PackageManifest>(path.join(packageDirectory, "package.json"));

      if (manifest.private) {
        continue;
      }
      if (!manifest.name || !manifest.version) {
        fail(`${packageDirectoryName}: publishable package must have a name and version`);
      }

      assertManifest(manifest.name, packageDirectoryName, manifest);
      await assertBuiltTargetsExist(packageDirectory, manifest);
      await assertTarball(packageDirectory, manifest.name, temporaryDirectory);
      checkedPackages += 1;
      console.log(`release check passed: ${manifest.name}@${manifest.version}`);
    }
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }

  if (checkedPackages === 0) {
    fail("No publishable packages were discovered");
  }
};

await main();
