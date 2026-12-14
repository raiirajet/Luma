#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(node -p 'process.versions.node.split(".")[0]') == 22 ]] || { echo 'Node 22 required.' >&2; exit 1; }
output=${1:?Specify a new output directory for the candidate manifests.}
[[ ! -e "$output" ]] || { echo 'Output already exists.' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R functions "$work/functions"
rm -rf "$work/functions/node_modules"
cd "$work/functions"
# Candidate only; let npm resolve exact transitive dependencies.
npm view '@firebase/database-compat@2.1.7' engines dependencies --json --fetch-retries=0
npm pkg set 'overrides.@firebase/database-compat=2.1.7'
npm install --package-lock-only --ignore-scripts --engine-strict --fetch-retries=0
npm ci --engine-strict --fetch-retries=0
npm test
cd - >/dev/null
mkdir -p "$output"
cp "$work/functions/package.json" "$work/functions/package-lock.json" "$output/"
echo 'Candidate only: review dependency changes and run Firebase emulator CI before replacing the committed files.'
