import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { npmRoot, packageRoot, piTestRoot } from "./npm-host.mts";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "npm host-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function addPackage(root, name) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), "{}");
  return dir;
}

test("explicit SDK directories never fall back to another installation", t => {
  const root = fixture(t);
  for (const path of ["", "relative/path", root]) assert.throws(() => piTestRoot(path));
  addPackage(root, "@earendil-works/pi-coding-agent");
  assert.equal(piTestRoot(root), root);
});

test("npm's nested dependency takes precedence over a flat fixture", t => {
  const root = fixture(t);
  const pi = addPackage(root, "@earendil-works/pi-coding-agent");
  const flat = addPackage(root, "typebox");
  assert.equal(packageRoot(root, "typebox"), flat);
  const nested = addPackage(join(pi, "node_modules"), "typebox");
  assert.equal(packageRoot(root, "typebox"), nested);
});

test("an npm script's local --prefix does not redirect global lookup", t => {
  const root = fixture(t);
  const local = join(root, "extension");
  const previous = process.env;
  t.after(() => { process.env = previous; });
  writeFileSync(join(root, "npm"), `#!/bin/sh
test "$1" = root && test "$2" = -g || exit 1
test -z "$npm_config_prefix" && test -z "$npm_config_global_prefix" || exit 2
printf '%s\\n' "$PATH"
`, { mode: 0o700 });
  process.env = { ...previous, PATH: root, npm_config_prefix: local,
    npm_config_global_prefix: local, npm_config_local_prefix: local };
  assert.equal(npmRoot(), root);
  assert.equal(process.env.npm_config_prefix, local);
});
