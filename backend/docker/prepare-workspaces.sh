#!/bin/sh
# npm ci requires package.json and package-lock.json to list the same
# workspaces. Unimplemented services are declared at the repo root but have
# no directory yet, so the image install keeps only workspaces that exist
# in the build context. This does not change the files on the host.
set -eu
node << 'JS'
const fs = require('node:fs');

function existingWorkspaces(names) {
  return names.filter((name) => fs.existsSync(`${name}/package.json`));
}

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
pkg.workspaces = existingWorkspaces(pkg.workspaces);
fs.writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`);

const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
const root = lock.packages?.[''];
if (root && Array.isArray(root.workspaces)) {
  root.workspaces = existingWorkspaces(root.workspaces);
}
fs.writeFileSync('package-lock.json', JSON.stringify(lock));
JS
