#!/usr/bin/env node
import { createHash } from "node:crypto";
import { closeSync, fstatSync, ftruncateSync, lstatSync, openSync, readFileSync, realpathSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Isolated preparation only. Apply the accepted percentage and header helpers first.
// Usage: node reapply-context-edit-compaction-patch-0.5.20.mjs "$TMPDIR/isolated-package"
// No default target, live install, dependency loading, or subprocesses.
const rel = "src/hooks/before-compact.ts";
const stockHash = "f0ceead1f5ce47c0c1c4bfb6f925e9b091a556dba1d912c9cbbabb4c7b8a2b1a";
const patchedHash = "f0d3bad645eae0d78dd55b562e49d068f83998204b99ba38da94f4e92b624c54";
const patches = [
  [
    'import { convertToLlm, estimateTokens } from "@earendil-works/pi-coding-agent";',
    'import { buildSessionProjection, convertToLlm, estimateTokens } from "@earendil-works/pi-coding-agent";',
  ],
  [
    'import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";',
    'import type { ExtensionAPI, ExtensionContext, SessionEntry, SessionMessageEntry } from "@earendil-works/pi-coding-agent";',
  ],
  [
    '  entry: { id: string; type: string };\n  message: { role: string; content: unknown };',
    '  entry: SessionMessageEntry;\n  message: SessionMessageEntry["message"];',
  ],
  [
    'export type OwnCutCancelReason =',
    `// Keep raw entries as the source of identity and ledger coverage. Only fresh
// summary messages use Pi's selected edits, never earlier summaries or recall.
function projectFreshSummaryMessages(branchEntries: any[], entries: any[]): EntryWithMessage[] {
  let editedIds = new Set<string>();
  let projectedById = new Map<string, SessionMessageEntry["message"][]>();
  if (branchEntries.some((entry) => entry.type === "context_edit")) {
    const projection = buildSessionProjection(branchEntries);
    editedIds = new Set(
      projection.entries.flatMap(({ sourceEntry }) =>
        sourceEntry.type === "context_edit" ? [sourceEntry.targetId] : [],
      ),
    );
    projectedById = new Map(
      projection.entries.map(({ sourceEntry, messages }) => [sourceEntry.id, messages]),
    );
  }
  return entries.flatMap((entry) => {
    if (entry.type !== "message" || !entry.message) return [];
    let message = entry.message;
    if (editedIds.has(entry.id) && ["user", "assistant", "toolResult"].includes(message.role)) {
      message = projectedById.get(entry.id)?.[0];
      if (!message) return [];
    }
    return [{ entry, message }];
  });
}

export type OwnCutCancelReason =`,
  ],
  [
    `    const messages = branchEntries
      .slice(liveStart)
      .filter((entry) => entry.type === "message" && entry.message);`,
    `    const messages = projectFreshSummaryMessages(branchEntries, branchEntries.slice(liveStart));`,
  ],
  [
    '    let cut = messages.findIndex((entry) => branchEntries.indexOf(entry) > boundary);',
    '    let cut = messages.findIndex(({ entry }) => branchEntries.indexOf(entry) > boundary);',
  ],
  [
    '!isToolSafeCut(branchEntries, branchEntries.indexOf(messages[cut])))',
    '!isToolSafeCut(branchEntries, branchEntries.indexOf(messages[cut].entry)))',
  ],
  // Overflow can back up to an earlier cut. Check the raw entry, not its projection wrapper.
  [
    'branchEntries.indexOf(messages[alt])',
    'branchEntries.indexOf(messages[alt].entry)',
  ],
  [
    `      selectedIds: messages.slice(0, cut).map((entry) => entry.id),`,
    `      selectedIds: messages.slice(0, cut).map(({ entry }) => entry.id),`,
  ],
  [
    `            index < branchEntries.indexOf(messages[cut]) &&
            isProviderConversationEntry(entry),
        )?.id ?? messages[cut].id,`,
    `            index < branchEntries.indexOf(messages[cut].entry) &&
            isProviderConversationEntry(entry) &&
            (entry.type !== "message" || messages.some((message) => message.entry === entry)),
        )?.id ?? messages[cut].entry.id,`,
  ],
  [
    '  const liveMessages: EntryWithMessage[] = [];',
    '  let liveMessages: EntryWithMessage[] = [];',
  ],
  [
    '  // Minimal normally cuts at the last user message. If Pi found a later safe',
    `  const projected = projectFreshSummaryMessages(branchEntries, liveMessages.map(({ entry }) => entry));
  const visibleIds = new Set(projected.map(({ entry }) => entry.id));
  const omittedIds = new Set(liveMessages.filter(({ entry }) => !visibleIds.has(entry.id)).map(({ entry }) => entry.id));
  liveMessages = projected;

  // Minimal normally cuts at the last user message. If Pi found a later safe`,
  ],
  [
    '          (e: any, i: number) => i > cutInBranch && e.type === "message" && e.message,',
    `          (e: any, i: number) =>
            i > cutInBranch && e.type === "message" && e.message && !omittedIds.has(e.id),`,
  ],
  [
    '    const pressureEnabled = omRuntime.config.contextPressureFallback === "vcc";',
    `    const summaryMessages = projectFreshSummaryMessages(branchEntries, branchEntries);
    const summaryById = new Map(summaryMessages.map(({ entry, message }) => [entry.id, message]));
    const projectedCustomById = new Map(
      branchEntries.some((entry) => entry.type === "context_edit")
        ? buildSessionProjection(branchEntries).entries
            .filter(({ sourceEntry }) => sourceEntry.type === "custom_message")
            .map(({ sourceEntry, messages }) => [sourceEntry.id, messages])
        : [],
    );
    // Capacity includes custom context, but fresh summaries stay message-only.
    // Empty content keeps omitted custom IDs available as raw cut anchors.
    const summaryEntries = branchEntries.flatMap<SessionEntry>((entry) => {
      if (entry.type === "custom_message" && projectedCustomById.has(entry.id)) {
        const message = projectedCustomById.get(entry.id)?.[0];
        return [{ ...entry, content: message?.role === "custom" ? message.content : [] }];
      }
      if (entry.type !== "message") return [entry];
      const message = summaryById.get(entry.id);
      return message ? [{ ...entry, message }] : [];
    });
    const pressureEnabled = omRuntime.config.contextPressureFallback === "vcc";`,
  ],
  [
    `        return branchEntries.filter(
          (entry, index) =>
            entry.type === "message" &&
            (originalSelected.has(entry.id) ||
              (preferredIndex >= 0 && index >= preferredIndex && index < end)),
        );`,
    `        return summaryMessages.filter(({ entry }) => {
          const index = branchEntries.indexOf(entry);
          return originalSelected.has(entry.id) ||
            (preferredIndex >= 0 && index >= preferredIndex && index < end);
        });`,
  ],
  [
    '        entries: branchEntries,',
    '        entries: summaryEntries,',
  ],
  [
    `          const messages = sources.flatMap((entry) =>
            entry.type === "message" ? convertToLlm([entry.message]) : [],
          );`,
    `          const messages = sources.flatMap(({ message }) => convertToLlm([message]));`,
  ],
  [
    `          messages: selected.flatMap((entry) => (entry.type === "message" ? [entry.message] : [])),
          selectedIds: selected.map((entry) => entry.id),`,
    `          messages: selected.map(({ message }) => message),
          selectedIds: selected.map(({ entry }) => entry.id),`,
  ],
  [
    '    const keptChars = keptEntries.reduce((sum: number, e: any) => {',
    `    const summaryKeptIdx = summaryEntries.findIndex((entry) => entry.id === firstKeptEntryId);
    const summaryTailEntries = summaryKeptIdx >= 0 ? summaryEntries.slice(summaryKeptIdx) : [];
    const keptChars = keptEntries.reduce((sum: number, e: any) => {`,
  ],
  [
    `        (keptIdx >= 0 ? branchEntries.slice(keptIdx) : []).reduce(
          (total, entry) => total + estimateEntryTokens(entry),
          0,
        );`,
    `        summaryTailEntries.reduce((total, entry) => total + estimateEntryTokens(entry), 0);`,
    2,
  ],
  [
    `      const rawTokens = (keptIdx >= 0 ? branchEntries.slice(keptIdx) : []).reduce(`,
    `      const rawTokens = summaryTailEntries.reduce(`,
  ],
];

// Pin both complete prerequisites, including their unchanged entry/trigger guards.
const prerequisites = [
  ["package.json", "36dc7303c6991d9eb3d9f8b43e9760bbdc780e819139c01aef9cc3019d381dcc"],
  ["src/core/unified-config.ts", "391940aa5dac66fce9a316b6a2478146af2bd81a0302b0c55d370539c46cd527"],
  ["src/om/model-budget.ts", "1e57492d628669ea602b822388b3486a27b11a0cb549eba6efaf8cdc54eb8cac"],
  ["src/commands/memory.ts", "992d30725b044b4021d2589fd29767bdff4ef1abeb6a81d325e91e87e4b409f6"],
  ["index.ts", "fd386003c4f88da2ca25c0de97042294ed4b8b6621cf3ce550180b58621b0637"],
  ["src/om/compaction-trigger.ts", "e5259536c5409465da11b04a98ce81d2c76a6095acb6591f4dfeb56ff954025a"],
  ["src/om/runtime.ts", "a12eb371dd322a9959359d48fc1fabe844e5d3cf2fd9717f74e7b71da5d854bf"],
  ["src/om/provider-stream.ts", "a8ac21e75f7ab08d77acbde8ed431bed0ad2a7dad3deee90119709f9fc6ed0c3"],
  ["src/om/agents/observer/agent.ts", "9a32d990048a34d57121770d309c41d9e328f60c4793324516ad1773a0edbe38"],
  ["src/om/agents/reflector/agent.ts", "1b9e8d399cdf0287bd27fd8396eee2ebb656c4964687db7759962f554ddffdb4"],
  ["src/om/agents/dropper/agent.ts", "70f2289708cfacfed79b9f18f10ad0b3061f7967c9aee21b9ef463163735c51b"],
];

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}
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
  return readFileSync(path, "utf8");
}
function replaceUnique(content, oldText, newText, count = 1) {
  if (content.split(oldText).length !== count + 1) {
    throw new Error(`Mixed, partial, duplicate, or drifted patch anchor in ${rel}`);
  }
  return content.replaceAll(oldText, newText);
}
export function reapplyContextEditCompactionPatch(target) {
  if (typeof target !== "string" || target.trim() === "") {
    throw new Error("Supply an explicit isolated pi-blackhole@0.5.20 package directory under the OS temp directory.");
  }
  if (!process.env.TMPDIR || !isAbsolute(process.env.TMPDIR) || realpathSync(process.env.TMPDIR) !== process.env.TMPDIR) {
    throw new Error("Supply an explicit canonical TMPDIR for disposable extractions.");
  }
  const root = resolve(target);
  const repository = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), "../.."));
  if (
    realpathSync(root) !== root ||
    !isWithin(realpathSync(tmpdir()), root) ||
    root === repository || isWithin(repository, root) ||
    root.split(sep).includes("node_modules")
  ) {
    throw new Error("Refusing a non-isolated target; use an unlinked extracted package under the OS temp directory.");
  }
  const manifest = readIsolatedFile(root, "package.json");
  const pkg = JSON.parse(manifest);
  if (pkg.name !== "pi-blackhole" || pkg.version !== "0.5.20") {
    throw new Error("Expected exactly pi-blackhole@0.5.20; no files changed.");
  }
  if (!Array.isArray(pkg.pi?.extensions) || pkg.pi.extensions.length !== 1 || pkg.pi.extensions[0] !== "./index.ts") {
    throw new Error("Apply the accepted 0.5.20 percentage candidate first (pi.extensions must be ['./index.ts']); no files changed.");
  }
  // Preflight all prerequisites and hook bytes before the only write.
  for (const [file, expected] of prerequisites) {
    const content = file === "package.json" ? manifest : readIsolatedFile(root, file);
    if (sha256(content) !== expected) throw new Error(`Drifted percentage/header prerequisite: ${file}`);
  }
  const source = readIsolatedFile(root, rel);
  const stock = sha256(source) === stockHash;
  let original = source;
  if (!stock) {
    for (const [oldText, newText, count] of [...patches].reverse()) original = replaceUnique(original, newText, oldText, count);
    if (sha256(original) !== stockHash) throw new Error(`Drifted file: ${rel}`);
  }
  let patched = original;
  for (const [oldText, newText, count] of patches) patched = replaceUnique(patched, oldText, newText, count);
  if (sha256(patched) !== patchedHash || (!stock && patched !== source)) {
    throw new Error(`Mixed or drifted patch state: ${rel}`);
  }
  if (!stock) return `already patched: isolated pi-blackhole@0.5.20 ${rel}`;
  const path = join(root, rel), fd = openSync(path, "r+");
  try {
    const actual = fstatSync(fd), current = lstatSync(path);
    if (actual.ino !== current.ino || actual.dev !== current.dev || actual.nlink !== 1 ||
        readFileSync(fd, "utf8") !== source) throw new Error(`Drifted write preflight: ${rel}`);
    const length = Buffer.byteLength(patched);
    if (writeSync(fd, patched, 0, "utf8") !== length) throw new Error(`Incomplete write: ${rel}`);
    ftruncateSync(fd, length);
  } finally {
    closeSync(fd);
  }
  return `patched: isolated pi-blackhole@0.5.20 context-edit compaction candidate (${rel})`;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Usage: helper $TMPDIR/isolated-pi-blackhole-0.5.20-package");
  console.log(reapplyContextEditCompactionPatch(process.argv[2]));
}
