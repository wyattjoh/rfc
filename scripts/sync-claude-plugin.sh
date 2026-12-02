#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
plugin=claude-plugin

if [ "${1:-}" = "--check" ]; then
  grep -Fq '"source": "./claude-plugin"' .claude-plugin/marketplace.json
  diff -u .claude-plugin/plugin.json "$plugin/.claude-plugin/plugin.json"
  diff -u .mcp.json "$plugin/.mcp.json"
  diff -r packages/rfc-pi/skills/rfc-lookup "$plugin/skills/rfc-lookup"
  exit
fi

mkdir -p "$plugin/.claude-plugin" "$plugin/skills/rfc-lookup"
cp .claude-plugin/plugin.json "$plugin/.claude-plugin/plugin.json"
cp .mcp.json "$plugin/.mcp.json"
cp -R packages/rfc-pi/skills/rfc-lookup/. "$plugin/skills/rfc-lookup/"
