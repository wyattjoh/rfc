import { copyFile, mkdir, readFile, readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import process from "node:process";

type ReleasePleaseExtraFile = {
  type: string;
  path: string;
  jsonpath: string;
};

type ReleasePleasePackage = {
  "release-type": string | undefined;
  "extra-files": ReleasePleaseExtraFile[] | undefined;
};

type PluginReleaseConfig = {
  packages: Record<string, ReleasePleasePackage | undefined>;
};

type PluginManifest = {
  version: string;
};

type MarketplaceManifest = {
  plugins: {
    name: string;
    source: string;
    version: string;
  }[];
};

const root = resolve(import.meta.dir, "..");
const pluginDirectory = "claude-plugin";
const sourceSkill = "packages/rfc-pi/skills/rfc-lookup";
const generatedSkill = join(pluginDirectory, "skills/rfc-lookup");

process.chdir(root);

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

async function checkVersions(): Promise<void> {
  const [releaseManifest, releaseConfig, pluginManifest, marketplace, generatedManifest] =
    await Promise.all([
      readJson<Record<string, string>>(".release-please-manifest.json"),
      readJson<PluginReleaseConfig>("release-please-config.json"),
      readJson<PluginManifest>(".claude-plugin/plugin.json"),
      readJson<MarketplaceManifest>(".claude-plugin/marketplace.json"),
      readJson<PluginManifest>(join(pluginDirectory, ".claude-plugin/plugin.json")),
    ]);
  const version = (await readFile(join(pluginDirectory, "version.txt"), "utf8")).trim();
  const marketplacePlugin = marketplace.plugins.find(({ name }) => name === "rfc");
  const releasePackage = releaseConfig.packages[pluginDirectory];
  const releaseType = releasePackage?.["release-type"];
  const extraFiles = releasePackage?.["extra-files"] ?? [];
  const versionCopies: { path: string; actual: string | undefined }[] = [
    {
      path: ".release-please-manifest.json",
      actual: releaseManifest[pluginDirectory],
    },
    {
      path: ".claude-plugin/plugin.json",
      actual: pluginManifest.version,
    },
    {
      path: ".claude-plugin/marketplace.json",
      actual: marketplacePlugin?.version,
    },
    {
      path: join(pluginDirectory, ".claude-plugin/plugin.json"),
      actual: generatedManifest.version,
    },
  ];
  const requiredExtraFiles: ReleasePleaseExtraFile[] = [
    {
      type: "json",
      path: ".claude-plugin/plugin.json",
      jsonpath: "$.version",
    },
    {
      type: "json",
      path: ".claude-plugin/marketplace.json",
      jsonpath: "$.plugins[0].version",
    },
    {
      type: "json",
      path: join(pluginDirectory, ".claude-plugin/plugin.json"),
      jsonpath: "$.version",
    },
  ];
  const errors: string[] = [];

  if (marketplacePlugin?.source !== `./${pluginDirectory}`) {
    errors.push(`Marketplace source must be ./${pluginDirectory}`);
  }
  if (version.length === 0) {
    errors.push(`${pluginDirectory}/version.txt must not be empty`);
  }
  if (releaseType !== "simple") {
    errors.push(`Release Please package ${pluginDirectory} must use release-type simple`);
  }

  for (const { path, actual } of versionCopies) {
    if (actual !== version) {
      errors.push(`${path} version is ${actual ?? "missing"}; expected ${version || "a version"}`);
    }
  }

  for (const required of requiredExtraFiles) {
    const configured = extraFiles.some(
      (file) =>
        file.type === required.type &&
        file.path === required.path &&
        file.jsonpath === required.jsonpath,
    );
    if (!configured) {
      errors.push(`Release Please extra-file missing: ${required.path} (${required.jsonpath})`);
    }
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
}

async function assertFilesEqual(source: string, generated: string): Promise<void> {
  const [sourceContent, generatedContent] = await Promise.all([
    readFile(source),
    readFile(generated),
  ]);
  if (!sourceContent.equals(generatedContent)) {
    throw new Error(`${generated} differs from ${source}`);
  }
}

async function listFiles(directory: string, currentDirectory = directory): Promise<string[]> {
  const entries = await readdir(currentDirectory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const currentPath = join(currentDirectory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(directory, currentPath)));
      continue;
    }
    if (!entry.isFile()) {
      throw new Error(`Unsupported entry in plugin skill: ${currentPath}`);
    }
    files.push(relative(directory, currentPath));
  }

  return files.sort();
}

async function assertDirectoriesEqual(source: string, generated: string): Promise<void> {
  const [sourceFiles, generatedFiles] = await Promise.all([
    listFiles(source),
    listFiles(generated),
  ]);
  const sourceFileSet = new Set(sourceFiles);
  const generatedFileSet = new Set(generatedFiles);
  const errors = [
    ...sourceFiles
      .filter((path) => !generatedFileSet.has(path))
      .map((path) => `Missing generated skill file: ${path}`),
    ...generatedFiles
      .filter((path) => !sourceFileSet.has(path))
      .map((path) => `Unexpected generated skill file: ${path}`),
  ];

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }

  for (const path of sourceFiles) {
    await assertFilesEqual(join(source, path), join(generated, path));
  }
}

async function checkPlugin(): Promise<void> {
  await checkVersions();
  await assertFilesEqual(
    ".claude-plugin/plugin.json",
    join(pluginDirectory, ".claude-plugin/plugin.json"),
  );
  await assertFilesEqual(".mcp.json", join(pluginDirectory, ".mcp.json"));
  await assertDirectoriesEqual(sourceSkill, generatedSkill);
}

async function copyDirectoryContents(source: string, destination: string): Promise<void> {
  await mkdir(destination, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = join(source, entry.name);
    const destinationPath = join(destination, entry.name);
    if (entry.isDirectory()) {
      await copyDirectoryContents(sourcePath, destinationPath);
      continue;
    }
    if (!entry.isFile()) {
      throw new Error(`Unsupported entry in plugin skill: ${sourcePath}`);
    }
    await copyFile(sourcePath, destinationPath);
  }
}

async function generatePlugin(): Promise<void> {
  await mkdir(join(pluginDirectory, ".claude-plugin"), { recursive: true });
  await mkdir(join(pluginDirectory, "skills"), { recursive: true });
  await copyFile(".claude-plugin/plugin.json", join(pluginDirectory, ".claude-plugin/plugin.json"));
  await copyFile(".mcp.json", join(pluginDirectory, ".mcp.json"));
  await copyDirectoryContents(sourceSkill, generatedSkill);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) {
    throw new Error("Usage: bun scripts/sync-claude-plugin.ts [--check]");
  }

  if (args[0] === "--check") {
    await checkPlugin();
    return;
  }

  await generatePlugin();
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
