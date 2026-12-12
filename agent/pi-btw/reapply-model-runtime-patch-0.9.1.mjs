#!/usr/bin/env node
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Candidate only: an explicit extracted package under the isolated OS TMPDIR.
// No default/live target, dependency loading, subprocesses, or downloads.
// Verified pi-btw@0.9.1 archive:
// sha512-e3dI4NAFweXk2YmnfJ+72AYjpoTr7gEFBrQeT4XsvgZlO65CVJstXcuID+3o/cEVA9K3G3xPq8pdpTtHqUF0QA==
const fingerprints = [
  ["package.json", "741c0f6a12ddce128a1e24c9fc37663256846ed6fc9b770c2ffcb865b598321a"],
  ["extensions/btw.ts", "8e2784c5dacc75e590f2157453c82aea36960c019ef9ed10a3d7f842d46b3336"],
  ["extensions/btw-extension-tools.ts", "73981a403d8269f6a1f226036db4b53f63c413240d2a8ee80569ffa80306e46a"],
  ["extensions/btw-ssh-workspace.ts", "176aff249c75a46bc80c5c329a6c33ebfc99979f1fc039fb26670b85ada8b8db"],
  ["skills/btw/SKILL.md", "dc160c69ad1f3935c7f7b5b86853877e6b093a58d1c0b53afd30766543611a72"],
  ["README.md", "ab2cdaad715195904c3610b253f5ddc645bd1fc88e13658434cef06a1f118a5d"],
  ["LICENSE", "724b6178338d5b81f4f931d5d859dda625b961832c45f2b5eca71545bc6454bd"],
  ["docs/btw-overlay.png", "9beaf91173519378b3fbe866ebae349438a68b497e94aa7cc7204139c6a101b4"],
];
const patchedFingerprint = "a9e9ae8dd64790b949d1de95200fd721b042834bf23538d32cd8472c0cc1153d";
const stockCall = "await modelRuntime.setRuntimeApiKey(model.provider, auth.apiKey);";
const patchedCall = "await modelRuntime.setRuntimeApiKey(model.provider, auth.apiKey, { signal: ctx.signal });";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function isWithin(parent, path) {
  const rel = relative(parent, path);
  return rel !== "" && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
}

function readIsolatedFile(root, rel) {
  const path = join(root, rel);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path) {
    throw new Error(`Expected an unlinked regular file: ${rel}`);
  }
  return readFileSync(path);
}

function checkInventory(root, prefix = "") {
  const files = [];
  for (const name of readdirSync(join(root, prefix))) {
    const rel = join(prefix, name);
    const stat = lstatSync(join(root, rel));
    if (stat.isDirectory()) files.push(...checkInventory(root, rel));
    else {
      // Reject links before traversal or reading, including links in unchanged files.
      if (!stat.isFile() || stat.nlink !== 1) throw new Error(`Expected an unlinked regular file: ${rel}`);
      files.push(rel);
    }
  }
  return files;
}

export function reapplyModelRuntimePatch(target) {
  if (typeof target !== "string" || target.trim() === "") {
    throw new Error("Supply an explicit isolated pi-btw@0.9.1 package directory under TMPDIR.");
  }
  const root = resolve(target);
  const repository = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), "../.."));
  if (
    realpathSync(root) !== root ||
    !isWithin(realpathSync(tmpdir()), root) ||
    root === repository || isWithin(repository, root) ||
    root.split(sep).includes("node_modules")
  ) {
    throw new Error("Refusing a non-isolated target; use an unlinked extracted package under TMPDIR.");
  }

  const manifest = readIsolatedFile(root, "package.json");
  const pkg = JSON.parse(manifest);
  if (pkg.name !== "pi-btw" || pkg.version !== "0.9.1") {
    throw new Error("Expected exactly pi-btw@0.9.1; no files changed.");
  }
  const actualFiles = checkInventory(root).sort();
  const expectedFiles = fingerprints.map(([rel]) => rel).sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    throw new Error("Drifted whole-package inventory; no files changed.");
  }

  // Preflight every published file before ANY write, including an already-patched pass.
  let source;
  let alreadyPatched = false;
  for (const [rel, expected] of fingerprints) {
    const bytes = rel === "package.json" ? manifest : readIsolatedFile(root, rel);
    if (rel === "extensions/btw.ts") {
      source = bytes.toString("utf8");
      const stockCount = source.split(stockCall).length - 1;
      const patchedCount = source.split(patchedCall).length - 1;
      if (stockCount + patchedCount !== 1) throw new Error(`Mixed, duplicate, or missing patch anchor: ${rel}`);
      alreadyPatched = patchedCount === 1;
      if (sha256(bytes) !== (alreadyPatched ? patchedFingerprint : expected)) throw new Error(`Drifted file: ${rel}`);
    } else if (sha256(bytes) !== expected) {
      throw new Error(`Drifted file: ${rel}`);
    }
  }
  if (alreadyPatched) return "already patched: isolated pi-btw@0.9.1 cancellation-aware runtime auth";
  writeFileSync(join(root, "extensions", "btw.ts"), source.replace(stockCall, patchedCall));
  return "patched: isolated pi-btw@0.9.1 cancellation-aware runtime auth";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Usage: helper $TMPDIR/isolated-pi-btw-0.9.1-package");
  console.log(reapplyModelRuntimePatch(process.argv[2]));
}
