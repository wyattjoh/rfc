#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
plugin=claude-plugin

if [ "${1:-}" = "--check" ]; then
  grep -Fq '"source": "./claude-plugin"' .claude-plugin/marketplace.json
  bun -e '
    import { readFileSync } from "node:fs";

    const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
    const version = readFileSync("claude-plugin/version.txt", "utf8").trim();
    const marketplacePlugin = readJson(".claude-plugin/marketplace.json").plugins.find(
      ({ name }) => name === "rfc",
    );
    const releaseConfig = readJson("release-please-config.json").packages["claude-plugin"];
    const versions = [
      [".release-please-manifest.json", readJson(".release-please-manifest.json")["claude-plugin"]],
      [".claude-plugin/plugin.json", readJson(".claude-plugin/plugin.json").version],
      [".claude-plugin/marketplace.json", marketplacePlugin?.version],
      ["claude-plugin/.claude-plugin/plugin.json", readJson("claude-plugin/.claude-plugin/plugin.json").version],
    ];
    const requiredExtraFiles = [
      [".claude-plugin/plugin.json", "$.version"],
      [".claude-plugin/marketplace.json", "$.plugins[0].version"],
      ["claude-plugin/.claude-plugin/plugin.json", "$.version"],
    ];
    const configuredExtraFiles = releaseConfig["extra-files"] ?? [];
    const missingExtraFiles = requiredExtraFiles.filter(([path, jsonpath]) =>
      !configuredExtraFiles.some((file) =>
        file.type === "json" && file.path === path && file.jsonpath === jsonpath,
      ),
    );

    const mismatches = versions.filter(([, actual]) => actual !== version);
    if (!version || releaseConfig["release-type"] !== "simple" || mismatches.length > 0 || missingExtraFiles.length > 0) {
      console.error(`Claude plugin version must match claude-plugin/version.txt (${version || "missing"}):`);
      for (const [path, actual] of mismatches) console.error(`  ${path}: ${actual ?? "missing"}`);
      for (const [path, jsonpath] of missingExtraFiles) console.error(`  Release Please extra-file missing: ${path} (${jsonpath})`);
      if (releaseConfig["release-type"] !== "simple") console.error("  Release Please release-type must be simple");
      process.exit(1);
    }
  '
  diff -u .claude-plugin/plugin.json "$plugin/.claude-plugin/plugin.json"
  diff -u .mcp.json "$plugin/.mcp.json"
  diff -r packages/rfc-pi/skills/rfc-lookup "$plugin/skills/rfc-lookup"
  exit
fi

mkdir -p "$plugin/.claude-plugin" "$plugin/skills/rfc-lookup"
cp .claude-plugin/plugin.json "$plugin/.claude-plugin/plugin.json"
cp .mcp.json "$plugin/.mcp.json"
cp -R packages/rfc-pi/skills/rfc-lookup/. "$plugin/skills/rfc-lookup/"
