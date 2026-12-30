import assert from "node:assert/strict";
import { isGone } from "./async-fixture.ts";
import { after, test, type TestContext } from "node:test";
import { lstatSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createPrivateDirectory } from "../artifacts.ts";
import { REPORT_RECOVERY_PROMPT } from "../instructions.ts";
import { PiRpcMonitor } from "../monitor.ts";
import { createPersistedPiSession } from "../persisted-session.ts";
import { RpcJsonlProtocol } from "../protocol.ts";
import { interceptRpcStdout } from "./rpc-stdout.fixture.ts";
import { cancelledTargetRetry } from "./target-retry.fixture.ts";
import {
  DEFAULT_PROGRESS_STALL_MS,
  DEFAULT_PROGRESS_WARNING_MS,
  observableProgressGapMs,
  resolvePiInvocation,
  supervisePi,
  terminateProcessGroupWith,
  terminationProbes,
  type TerminationProbes,
} from "../supervisor.ts";
import type { DelegateProgress, PiRoute } from "../types.ts";

test("a Node parent reuses its entry script or selects pi on PATH when there is none", () => {
  const argv = process.argv;
  try {
    process.argv = [process.execPath, import.meta.filename];
    assert.deepEqual(resolvePiInvocation(), { command: process.execPath, prefixArgs: [import.meta.filename] });
    process.argv = [process.execPath];
    assert.deepEqual(resolvePiInvocation(), { command: "pi", prefixArgs: [] });
  } finally {
    process.argv = argv;
  }
});

const ROUTE: PiRoute = { kind: "pi", provider: "fake", model: "model", thinking: "high" };

/**
 * Minimal fixed runtime resource fixture so default runs stay valid; the
 * production arrays come from `resources.ts` and the ordering tests below
 * pass their own explicit arrays.
 */
const RUNTIME_RESOURCE_ARGS: readonly string[] = ["--no-extensions", "--no-skills"];

/** Unique fixture roots; removed by exact path after all tests. */
const fixtureRoots: string[] = [];

after(async () => {
  await Promise.all(fixtureRoots.map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(scriptBody: string, prompt = "test"): Promise<{
  root: string;
  promptPath: string;
  invocation: { command: string; prefixArgs: string[] };
}> {
  const root = await mkdtemp(path.join(os.tmpdir(), "delegate-rpc-test-"));
  fixtureRoots.push(root);
  const scriptPath = path.join(root, "fake-pi.mjs");
  const promptPath = path.join(root, "prompt.md");
  await writeFile(scriptPath, scriptBody, { mode: 0o700 });
  await chmod(scriptPath, 0o700);
  await writeFile(promptPath, prompt, { mode: 0o600 });
  return { root, promptPath, invocation: { command: process.execPath, prefixArgs: [scriptPath] } };
}

function eventScript(rounds: readonly (readonly unknown[])[], options: {
  rejectRound?: number;
  trailing?: string;
  earlyEvents?: boolean;
  keepAlive?: boolean;
} = {}): string {
  return `
import { appendFileSync, writeFileSync } from "node:fs";
writeFileSync("args.json", JSON.stringify(process.argv.slice(2)));
let buffer = "";
let round = 0;
const rounds = ${JSON.stringify(rounds)};
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    round += 1;
    appendFileSync("commands.jsonl", JSON.stringify({ pid: process.pid, command }) + "\\n");
    const events = rounds[round - 1] ?? [];
    if (${options.earlyEvents === true}) for (const event of events) process.stdout.write(JSON.stringify(event) + "\\n");
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: round !== ${options.rejectRound ?? -1}, ...(round === ${options.rejectRound ?? -1} ? { error: "PRIVATE PROVIDER BILLING TEXT" } : {}) }) + "\\n");
    if (!${options.earlyEvents === true} && round !== ${options.rejectRound ?? -1}) for (const event of events) process.stdout.write(JSON.stringify(event) + "\\n");
    ${options.trailing ? `if (round === rounds.length) process.stdout.write(${JSON.stringify(options.trailing)});` : ""}
  }
});
${options.keepAlive === false ? "" : "setInterval(() => {}, 1000);"}
`;
}

function completed(report = "Final report\n\nDELEGATE_RESULT: COMPLETED"): unknown[] {
  return [
    { type: "agent_start" },
    { type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: report }] } },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
}

function missing(): unknown[] {
  return [{ type: "agent_start" }, { type: "agent_end", willRetry: false }, { type: "agent_settled" }];
}

async function run(script: string, overrides: Partial<Parameters<typeof supervisePi>[0]> = {}, prompt = "test") {
  const built = await fixture(script, prompt);
  const attemptDir = path.join(built.root, "attempt");
  await createPrivateDirectory(attemptDir);
  const progress: DelegateProgress[] = [];
  const status = await supervisePi({
    label: "test",
    role: "review-a",
    attempt: 1,
    cwd: built.root,
    artifactDir: attemptDir,
    promptPath: built.promptPath,
    route: ROUTE,
    piInvocation: built.invocation,
    runtimeResourceArgs: RUNTIME_RESOURCE_ARGS,
    verifyRuntimeResources: () => {},
    activityWarningMs: 100,
    activityIdleMs: 500,
    progressWarningMs: 900,
    progressStallMs: 4000,
    reportRecoveryIdleMs: 400,
    maxOutputBytes: 1024 * 1024,
    graceMs: 100,
    onProgress: (value) => progress.push(value),
    ...overrides,
  });
  return { status, progress, attemptDir, root: built.root };
}

function fastlaneStatus(statusText?: unknown) {
  return { type: "extension_ui_request", method: "setStatus", statusKey: "delegate-fastlane", statusText };
}

test("Fastlane accepts initial startup before prompt and retains bounded status in artifacts", async () => {
  const script = `process.stdout.write(${JSON.stringify(JSON.stringify(fastlaneStatus("enabled")) + "\n")});\n` + eventScript([completed()]);
  const { status, progress, attemptDir } = await run(script, { fastlane: true });
  assert.equal(status.state, "completed");
  assert.equal(status.fastlaneState, "enabled");
  assert.ok(progress.some((item) => item.fastlaneState === "enabled" && item.activityEventCount === 0 && item.structuralProgressCount === 0));
  const persisted = JSON.parse(await readFile(path.join(attemptDir, "status.json"), "utf8"));
  assert.equal(persisted.fastlaneRequested, true);
  assert.equal(persisted.fastlaneState, "enabled");
});

test("Fastlane inactive, clear, and malformed status remove an earlier enabled confirmation", async () => {
  for (const value of ["inactive", undefined, null, true, "PRIVATE-STATUS"]) {
    const { status } = await run(eventScript([[fastlaneStatus("enabled"), fastlaneStatus(value), ...completed()]]), { fastlane: true });
    assert.equal(status.state, "completed");
    assert.equal(status.fastlaneState, value === "inactive" ? "inactive" : "unknown");
    assert.doesNotMatch(JSON.stringify(status), /PRIVATE-STATUS/);
  }
});

test("Fastlane status renews only RPC health, not accepted activity or structural progress", async () => {
  let now = 10;
  const monitor = new PiRpcMonitor(0, "2026-01-01T00:00:00.000Z", () => now, () => "2026-01-01T00:00:00.000Z");
  monitor.acceptPrompt(1);
  const before = monitor.snapshot();
  now = 50;
  const { RpcJsonlProtocol } = await import("../protocol.ts");
  const protocol = new RpcJsonlProtocol();
  protocol.feed(Buffer.from(JSON.stringify(fastlaneStatus("enabled")) + "\n"), (record) => {
    assert.equal(record.kind, "fastlane_status");
    monitor.recordValidRpc();
  });
  const after = monitor.snapshot();
  assert.equal(after.lastValidRpcMonotonic, 50);
  assert.equal(after.lastActivityMonotonic, before.lastActivityMonotonic);
  assert.equal(after.lastStructuralProgressMonotonic, before.lastStructuralProgressMonotonic);
  assert.equal(after.activityEventCount, before.activityEventCount);
  assert.equal(after.structuralProgressCount, before.structuralProgressCount);
  const script = eventScript([[{ type: "agent_start" }]]) + `\nsetInterval(() => process.stdout.write(${JSON.stringify(JSON.stringify(fastlaneStatus("enabled")) + "\n")}), 40);`;
  const { status } = await run(script, { fastlane: true });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "activity_idle");
  assert.ok(status.rpcIdleSeconds < status.activityIdleSeconds);
  assert.equal(status.structuralProgressCount, 1);
});

test("active bash command stays in memory outside status artifacts and progress", async () => {
  const command = "printf 'COMMAND-SENTINEL'\n\nprintf '終'";
  const { status, progress, attemptDir } = await run(eventScript([[
    { type: "agent_start" },
    { type: "tool_execution_start", toolCallId: "bash", toolName: "bash", args: { command, env: { X: "ARG-SENTINEL" } } },
  ]]));
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.activeToolName, "bash");
  assert.deepEqual(status.activeBashCommand, { text: command, totalBytes: Buffer.byteLength(command), truncatedBytes: 0 });
  assert.doesNotMatch(JSON.stringify(progress), /COMMAND-SENTINEL|ARG-SENTINEL|activeBashCommand/);
  const persisted = await readFile(path.join(attemptDir, "status.json"), "utf8");
  assert.doesNotMatch(persisted, /COMMAND-SENTINEL|ARG-SENTINEL|activeBashCommand/);
  assert.deepEqual((await readdir(attemptDir)).sort(), ["status.json", "stderr.log"]);
});

test("a successful supervisor result does not carry an active bash command", async () => {
  const { status, progress } = await run(eventScript([[
    { type: "agent_start" },
    { type: "tool_execution_start", toolCallId: "bash", toolName: "bash", args: { command: "COMMAND-SENTINEL" } },
    ...completed().slice(1),
  ]]));
  assert.equal(status.state, "completed");
  assert.equal(status.activeToolName, "bash");
  assert.equal(Object.hasOwn(status, "activeBashCommand"), false);
  assert.doesNotMatch(JSON.stringify(progress), /COMMAND-SENTINEL|activeBashCommand/);
});

test("runtime child argv follows the fixed resource-argument ordering", async () => {
  const extensions = ["/x/delegated-pi-loop/index.ts", "/x/openai-codex-aliases/index.ts", "/x/web-search/index.ts", "/x/fastlane/index.ts", "/x/claude-bridge-provider/delegate-entry.ts"];
  const resourceArgs = [
    "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes",
    ...extensions.flatMap((entry) => ["-e", entry]),
    "--skill", "/x/skills/uv",
    "--skill", "/x/skills/ruff",
  ];
  const { root } = await run(eventScript([completed()]), { runtimeResourceArgs: resourceArgs });
  // The fixture records argv after the interpreter and the script prefix
  // argument, so the recorded argv starts with the resource arguments.
  const args = JSON.parse(await readFile(path.join(root, "args.json"), "utf8")) as string[];
  assert.deepEqual(args, [
    ...resourceArgs,
    "--mode", "rpc",
    "--no-session",
    "--approve",
    "--provider", "fake",
    "--model", "model",
    "--thinking", "high",
  ]);
  for (const flag of ["--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes", "--mode", "--no-session", "--approve"]) {
    assert.equal(args.filter((arg) => arg === flag).length, 1, flag);
  }
  for (const entry of extensions) {
    assert.equal(args.filter((arg) => arg === entry).length, 1, entry);
  }
  // Selected skills appear exactly once, in policy order, after the fixed
  // extension entries and before the mode/provider arguments.
  const skillArgs = args.filter((_, index) => args[index - 1] === "--skill");
  assert.deepEqual(skillArgs, ["/x/skills/uv", "/x/skills/ruff"]);
  assert.ok(args.indexOf("--skill") > args.lastIndexOf("-e") + 1);
  assert.ok(args.indexOf("--skill") < args.indexOf("--mode"));
  assert.ok(!args.includes("--no-context-files"), "runtime children keep context-file discovery enabled");
});

test("omitted skills produce no --skill arguments in the runtime child", async () => {
  const resourceArgs = ["--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes", "-e", "/x/web-search/index.ts"];
  const { root } = await run(eventScript([completed()]), { runtimeResourceArgs: resourceArgs });
  const args = JSON.parse(await readFile(path.join(root, "args.json"), "utf8")) as string[];
  assert.ok(!args.includes("--skill"));
});

test("report recovery stays in the same child with no second resource resolution", async () => {
  const script = `
import { appendFileSync, writeFileSync } from "node:fs";
writeFileSync("spawns.jsonl", JSON.stringify({ pid: process.pid, args: process.argv.slice(2) }) + "\\n");
let buffer = "";
let round = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    round += 1;
    appendFileSync("commands.jsonl", JSON.stringify({ pid: process.pid, command }) + "\\n");
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    if (round === 1) {
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    } else {
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Recovered.\\n\\nDELEGATE_RESULT: COMPLETED" }] } }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    }
  }
});
setInterval(() => {}, 1000);
`;
  const resourceArgs = ["--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes", "-e", "/x/web-search/index.ts", "--skill", "/x/skills/ty"];
  const { status, root } = await run(script, { runtimeResourceArgs: resourceArgs });
  assert.equal(status.state, "completed");
  assert.equal(status.reportRound, 2);
  const spawns = (await readFile(path.join(root, "spawns.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(spawns.length, 1, "recovery must not spawn a second child");
  assert.ok(spawns[0].args.includes("--skill"));
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(commands.length, 2);
  assert.equal(commands[0].pid, commands[1].pid);
  assert.equal(spawns[0].pid, commands[0].pid);
});

test("the supervisor keeps shell spawning disabled for resource arguments", async () => {
  const source = await readFile(new URL("../supervisor.ts", import.meta.url), "utf8");
  assert.match(source, /shell: false/);
  assert.match(source, /\.\.\.options\.runtimeResourceArgs,/);
});

test("a failed pre-spawn resource verification rejects before any child spawns", async () => {
  // A post-validation symlink swap is surfaced by the resources module as
  // this exact bounded error; supervisePi must run the verification
  // immediately before spawn and propagate it without starting a child.
  const built = await fixture(eventScript([completed()]));
  const attemptDir = path.join(built.root, "attempt");
  await createPrivateDirectory(attemptDir);
  const verification = new Error(
    "delegated-pi-loop resource policy invalid: an approved extension entry no longer resolves to its validated canonical path",
  );
  await assert.rejects(
    supervisePi({
      label: "test",
      role: "review-a",
      attempt: 1,
      cwd: built.root,
      artifactDir: attemptDir,
      promptPath: built.promptPath,
      route: ROUTE,
      piInvocation: built.invocation,
      runtimeResourceArgs: RUNTIME_RESOURCE_ARGS,
      verifyRuntimeResources: () => {
        throw verification;
      },
      activityWarningMs: 100,
      activityIdleMs: 500,
      progressWarningMs: 900,
      progressStallMs: 4000,
      reportRecoveryIdleMs: 400,
      maxOutputBytes: 1024 * 1024,
      graceMs: 100,
    }),
    (error: unknown) => error === verification,
  );
  // The fixture script writes args.json as its first action, so its absence
  // proves no child process ever spawned.
  await assert.rejects(
    () => stat(path.join(built.root, "args.json")),
    (error: unknown) => (error as NodeJS.ErrnoException).code === "ENOENT",
  );
});

for (const mutation of ["resource", "session"] as const) {
  test(`async prompt preparation cannot bypass the final ${mutation} spawn guard`, async () => {
    const built = await fixture(eventScript([completed()]));
    const session = await createPersistedPiSession(built.root);
    const resource = path.join(built.root, "approved-entry.ts");
    await writeFile(resource, "export {};", { mode: 0o600 });
    const order: string[] = [];
    const verification = new Error("fixture resource validation failed");
    const attemptDir = path.join(built.root, "attempt");
    await createPrivateDirectory(attemptDir);
    await assert.rejects(supervisePi({
      label: "test", role: "review-a", attempt: 1, cwd: built.root, artifactDir: attemptDir,
      promptPath: built.promptPath, route: ROUTE, piInvocation: built.invocation,
      runtimeResourceArgs: RUNTIME_RESOURCE_ARGS,
      verifyRuntimeResources() {
        order.push("resource");
        if ((lstatSync(resource).mode & 0o777) !== 0o600) throw verification;
      },
      persistedSession: { ...session, verifySpawn() { order.push("session"); session.verifySpawn(); } },
      async prepareFreshPrompt() {
        await new Promise<void>((resolve) => setImmediate(resolve));
        await chmod(mutation === "resource" ? resource : session.args[3]!, 0o640);
        order.push("prepared");
        return { prompt: "selected assignment", restartAfterWorkCount: 0 };
      },
      activityWarningMs: 100, activityIdleMs: 500, progressWarningMs: 900, progressStallMs: 4000,
      reportRecoveryIdleMs: 400, maxOutputBytes: 1024 * 1024, graceMs: 100,
    }), mutation === "resource" ? (error: unknown) => error === verification : { message: "Delegated session validation failed" });
    assert.deepEqual(order, mutation === "resource"
      ? ["resource", "session", "prepared", "resource"] : ["resource", "session", "prepared", "resource", "session"]);
    await assert.rejects(stat(path.join(built.root, "args.json")), { code: "ENOENT" });
    await assert.rejects(stat(path.join(built.root, "commands.jsonl")), { code: "ENOENT" });
  });
}

test("uses Pi RPC arguments and one prompt for normal success", async () => {
  const events = [
    { type: "agent_start" },
    { type: "message_update", assistantMessageEvent: { type: "thinking_delta", delta: "PRIVATE_THOUGHT" } },
    { type: "tool_execution_start", toolCallId: "1", toolName: "read", args: { path: "PRIVATE_PATH" } },
    { type: "tool_execution_end", toolCallId: "1", toolName: "read", result: { content: "PRIVATE_RESULT" }, durationMs: 0 },
    ...completed().slice(1),
  ];
  const { status, root, attemptDir } = await run(eventScript([events]));
  assert.equal(status.state, "completed");
  assert.equal(status.protocol, "pi-rpc");
  assert.equal(status.reportNudgeCount, 0);
  const args = JSON.parse(await readFile(path.join(root, "args.json"), "utf8")) as string[];
  assert.ok(args.includes("rpc"));
  assert.ok(args.includes("--no-session"));
  assert.ok(args.includes("--approve"));
  assert.ok(!args.some((arg) => arg.startsWith("@")));
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(commands.length, 1);
  assert.equal(commands[0].command.id, "prompt-1");
  const persisted = JSON.stringify(status) + await readFile(path.join(attemptDir, "report.md"), "utf8");
  assert.doesNotMatch(persisted, /PRIVATE_THOUGHT|PRIVATE_PATH|PRIVATE_RESULT/);
});

test("one persistent child PID handles exact initial and recovery prompts", async () => {
  const { status, root, attemptDir, progress } = await run(eventScript([
    completed("first invalid report"),
    completed("Recovered report\n\nDELEGATE_RESULT: COMPLETED"),
  ]), {}, "ORIGINAL PRIVATE TASK");
  assert.equal(status.state, "completed");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRecoveryReason, "invalid_result");
  assert.equal(status.reportRound, 2);
  assert.equal(status.agentStartCount, 2);
  assert.ok(progress.some((item) => item.reportRound === 2));
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(commands.length, 2);
  assert.equal(commands[0].pid, commands[1].pid);
  assert.deepEqual(commands.map((item) => item.command.id), ["prompt-1", "prompt-2"]);
  assert.equal(commands[0].command.message, "ORIGINAL PRIVATE TASK");
  assert.equal(commands[1].command.message, REPORT_RECOVERY_PROMPT);
  const report = await readFile(path.join(attemptDir, "report.md"), "utf8");
  assert.match(report, /^Recovered report/m);
  assert.doesNotMatch(report, /first invalid/);
});

test("unexpected aborted settlement fails without completion or report recovery", async () => {
  for (const report of [undefined, "invalid", "Done\n\nDELEGATE_RESULT: COMPLETED"]) {
    const events = completed(report);
    if (report === undefined) events.splice(1, 1);
    events[events.length - 1] = { type: "agent_settled", aborted: true };
    const { status, root } = await run(eventScript([events]));
    assert.equal(status.state, "child_failed");
    assert.equal(status.completionCleanupPerformed, false);
    assert.equal(status.reportNudgeCount, 0);
    assert.equal(status.reportRound, 1);
    assert.deepEqual(status.streamErrors, []);
    assert.equal((await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").length, 1);
  }
  const recovery = completed("Recovered\n\nDELEGATE_RESULT: COMPLETED");
  recovery[recovery.length - 1] = { type: "agent_settled", aborted: true };
  const { status, root } = await run(eventScript([missing(), recovery]));
  assert.equal(status.state, "child_failed");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  assert.equal(status.reportRecoveryAccepted, true);
  assert.equal(status.completionCleanupPerformed, false);
  assert.equal((await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").length, 2);
});

test("target native-provider cancelled retry is child_failed without report recovery", async () => {
  const events = await cancelledTargetRetry();
  const monitor = new PiRpcMonitor(0, "2026-01-01T00:00:00.000Z");
  monitor.acceptPrompt(1);
  for (const event of events) monitor.consumeEvent(1, { ...event });
  assert.equal(monitor.classifyRound(1), "child_failed");
  assert.deepEqual(monitor.snapshot().errors, []);
  assert.equal(monitor.snapshot().agentEndSeen, false, "no fabricated final agent_end");
  const { status, root } = await run(eventScript([events]));
  assert.equal(status.state, "child_failed");
  assert.equal(status.agentEndCount, 1);
  assert.equal(status.agentEndSeen, false);
  assert.equal(status.agentSettledSeen, true);
  assert.equal(status.reportNudgeCount, 0);
  assert.equal(status.completionCleanupPerformed, false);
  assert.deepEqual(status.streamErrors, []);
  assert.equal((await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").length, 1);
});

test("accepted parent cancellation wins an aborted-settlement race, including target retry", async (t) => {
  const retry = await cancelledTargetRetry();
  const ordinary = completed();
  ordinary[ordinary.length - 1] = { type: "agent_settled", aborted: true };
  for (const events of [ordinary, retry]) {
    const controller = new AbortController();
    const original = PiRpcMonitor.prototype.consumeEvent;
    const hook = t.mock.method(PiRpcMonitor.prototype, "consumeEvent", function (this: PiRpcMonitor, ...args: Parameters<PiRpcMonitor["consumeEvent"]>) {
      original.apply(this, args);
      // Cancel after validated settlement arrives, before the supervisor classifies it.
      if (args[1].type === "agent_settled") controller.abort("delegate_stop");
    });
    try {
      const { status } = await run(eventScript([events]), { signal: controller.signal });
      assert.equal(controller.signal.aborted, true);
      assert.equal(status.state, "interrupted");
      assert.equal(status.interruptionSource, "delegate_stop");
      assert.equal(status.agentSettledSeen, true);
      assert.equal(status.reportNudgeCount, 0);
      assert.equal(status.completionCleanupPerformed, false);
      assert.deepEqual(status.streamErrors, []);
    } finally {
      hook.mock.restore();
    }
  }
});

test("accepts bounded lifecycle events that arrive before prompt acceptance", async () => {
  const { status } = await run(eventScript([completed()], { earlyEvents: true }));
  assert.equal(status.state, "completed");
  assert.equal(status.streamErrors.length, 0);
});

test("missing report twice receives exactly one recovery prompt", async () => {
  const { status, root } = await run(eventScript([missing(), missing()]));
  assert.equal(status.state, "missing_report");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
  assert.equal(commands.length, 2);
});

test("rejected initial and recovery prompts fail closed without another nudge", async () => {
  const initial = await run(eventScript([], { rejectRound: 1 }));
  assert.equal(initial.status.state, "prompt_rejected");
  assert.equal(initial.status.reportNudgeCount, 0);

  const recovery = await run(eventScript([missing()], { rejectRound: 2 }));
  assert.equal(recovery.status.state, "prompt_rejected");
  assert.equal(recovery.status.reportNudgeCount, 1);
  assert.equal(recovery.status.reportRecoveryAccepted, false);
});

test("typed depleted-credit failure gets no recovery prompt", async () => {
  const events = [
    { type: "agent_start" },
    { type: "message_update", assistantMessageEvent: { type: "error", errorMessage: "credit balance depleted PRIVATE 4.21" } },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
  const { status, root } = await run(eventScript([events]));
  assert.equal(status.state, "provider_failed");
  assert.equal(status.providerFailureCategory, "credits_exhausted");
  assert.equal(status.reportNudgeCount, 0);
  assert.equal((await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n").length, 1);
  assert.doesNotMatch(JSON.stringify(status), /PRIVATE|4\.21/);
});

test("provider failure after a tool remains provider_failed and records work", async () => {
  const events = [
    { type: "agent_start" },
    { type: "tool_execution_start", toolCallId: "1", toolName: "read", args: { path: "PRIVATE" } },
    { type: "tool_execution_end", toolCallId: "1", toolName: "read", result: {}, durationMs: 0 },
    { type: "message_update", assistantMessageEvent: { type: "error" } },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
  const { status } = await run(eventScript([events]));
  assert.equal(status.state, "provider_failed");
  assert.equal(status.toolExecutionCount, 1);
  assert.equal(status.reportNudgeCount, 0);
});

test("BLOCKED with an accepted reason stays terminal and records typed reason fields", async () => {
  const events = [
    { type: "agent_start" },
    {
      type: "message_end",
      message: {
        role: "assistant",
        stopReason: "stop",
        content: [{ type: "text", text: "Stopped.\n\nDELEGATE_REASON: budget_exhausted\nDELEGATE_RESULT: BLOCKED" }],
      },
    },
  ];
  const { status, progress, root } = await run(eventScript([events]));
  assert.equal(status.state, "blocked");
  assert.equal(status.delegateOutcome, "blocked");
  assert.equal(status.terminalReason, "budget_exhausted");
  assert.equal(status.reasonStatus, "accepted");
  assert.equal(status.blockedMisuseSuspected, false);
  assert.ok(progress.some((item) => item.state === "blocked" && item.terminalReason === "budget_exhausted" && item.reasonStatus === "accepted"));
  // A terminal BLOCKED never spends the recovery prompt.
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
  assert.equal(commands.length, 1);
});

test("a rejected reason value never reaches status or progress surfaces", async () => {
  const events = [
    { type: "agent_start" },
    {
      type: "message_end",
      message: {
        role: "assistant",
        stopReason: "stop",
        content: [{ type: "text", text: "Stopped.\n\nDELEGATE_REASON: /home/gc/SECRET-PATH/sk-RAWTOKEN99\nDELEGATE_RESULT: FAILED" }],
      },
    },
  ];
  const { status, progress } = await run(eventScript([events]));
  assert.equal(status.state, "delegate_failed");
  assert.equal(status.delegateOutcome, "failed");
  assert.equal(status.terminalReason, "unspecified");
  assert.equal(status.reasonStatus, "rejected");
  assert.ok(progress.some((item) => item.state === "delegate_failed" && item.terminalReason === "unspecified" && item.reasonStatus === "rejected"));
  assert.doesNotMatch(JSON.stringify(status), /SECRET|RAWTOKEN/);
  assert.doesNotMatch(JSON.stringify(progress), /SECRET|RAWTOKEN/);
});

test("a COMPLETED-with-reason response follows invalid-result recovery in the same child", async () => {
  const withReason = [
    { type: "agent_start" },
    {
      type: "message_end",
      message: {
        role: "assistant",
        stopReason: "stop",
        content: [{ type: "text", text: "Done.\n\nDELEGATE_REASON: budget_exhausted\nDELEGATE_RESULT: COMPLETED" }],
      },
    },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
  const { status, root } = await run(eventScript([withReason, completed("Recovered.\n\nDELEGATE_RESULT: COMPLETED")]));
  assert.equal(status.state, "completed");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRecoveryReason, "invalid_result");
  assert.equal(status.reportRound, 2);
  assert.equal(status.delegateOutcome, "completed");
  assert.equal(status.terminalReason, undefined);
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
  assert.equal(commands.length, 2);
});

test("extension UI dialog requests are cancelled and cannot block", async () => {
  const script = `
import { appendFileSync } from "node:fs";
let buffer = "";
let prompted = false;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const i = buffer.indexOf("\\n"); const line = buffer.slice(0, i); buffer = buffer.slice(i + 1);
    if (!line) continue;
    const value = JSON.parse(line);
    appendFileSync("input.jsonl", JSON.stringify(value) + "\\n");
    if (value.type === "prompt" && !prompted) {
      prompted = true;
      process.stdout.write(JSON.stringify({ id: value.id, type: "response", command: "prompt", success: true }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-1", method: "confirm", message: "PRIVATE" }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-2", method: "notify", message: "PRIVATE" }) + "\\n");
    } else if (value.type === "extension_ui_response") {
      for (const event of ${JSON.stringify(completed())}) process.stdout.write(JSON.stringify(event) + "\\n");
    }
  }
});
setInterval(() => {}, 1000);
`;
  const { status, root } = await run(script);
  assert.equal(status.state, "completed");
  const input = await readFile(path.join(root, "input.jsonl"), "utf8");
  assert.match(input, /"type":"extension_ui_response","id":"ui-1","cancelled":true/);
  assert.equal((input.match(/extension_ui_response/g) ?? []).length, 1);
});

test("fixed interruption sources propagate and arbitrary reasons become unknown", async () => {
  for (const [reason, expected] of [
    ["delegate_stop", "delegate_stop"],
    ["session_shutdown", "session_shutdown"],
    ["tool_call_abort", "tool_call_abort"],
    ["PRIVATE arbitrary reason", "unknown"],
  ] as const) {
    const controller = new AbortController();
    setTimeout(() => controller.abort(reason), 50);
    const { status } = await run(eventScript([[{ type: "agent_start" }]]), {
      signal: controller.signal,
      activityIdleMs: 1000,
    });
    assert.equal(status.state, "interrupted");
    assert.equal(status.interruptionSource, expected);
    assert.doesNotMatch(JSON.stringify(status), /PRIVATE/);
  }
});

async function runRecoveryCancellation(t: TestContext, script: string, options: {
  activityIdleMs?: number;
  guardMs?: number;
} = {}) {
  const controller = new AbortController();
  const realNow = performance.now.bind(performance);
  const frozenAt = realNow();
  let resumedAt: number | undefined;
  const resume = () => { resumedAt ??= realNow(); };
  // Bootstrap must not consume the lease. Real timers and the supervisor ticker still run.
  const clock = t.mock.method(performance, "now", () => {
    if (resumedAt === undefined) return frozenAt;
    return frozenAt + realNow() - resumedAt;
  });
  const originalBuild = terminationProbes.build;
  let owned: TerminationProbes | undefined;
  let pid: number | undefined;
  terminationProbes.build = (child) => {
    // Unexpected termination also needs an advancing clock in the deadline's epoch.
    resume();
    pid = child.pid;
    owned = originalBuild(child);
    return owned;
  };
  let guardExpired = false;
  const guard = setTimeout(() => {
    guardExpired = true;
    resume();
    controller.abort();
  }, options.guardMs ?? 5000);
  const progress: DelegateProgress[] = [];
  try {
    // Await the actual run, including cleanup, even when the recovery gate is missing.
    const result = await run(script, {
      signal: controller.signal,
      activityIdleMs: options.activityIdleMs ?? 1000,
      onProgress: (value) => {
        progress.push(value);
        if (value.reportRound === 2 && value.reportNudgeCount === 1) {
          // Forced progress proves the recovery prompt was sent, not accepted by the child.
          resume();
          controller.abort();
        }
      },
    });
    clearTimeout(guard);
    assert.ok(owned && pid !== undefined, "the fixture must reach owned-child cleanup");
    assert.ok(await isGone(pid), "the owned child must be dead before settlement returns");
    assert.equal(owned.groupExists(), false, "the owned process group must be dead");
    await finishedStderr(result.attemptDir);
    if (guardExpired) throw new Error("Recovery cancellation guard expired before recovery progress");
    return { ...result, progress, pid };
  } finally {
    clearTimeout(guard);
    resume();
    controller.abort();
    try {
      // Only this fixture's group may be killed if normal cleanup failed.
      if (owned?.groupExists()) {
        owned.signalGroup("SIGKILL");
        const deadline = realNow() + 3000;
        while (owned.groupExists() && realNow() < deadline) await sleep(25);
        assert.equal(owned.groupExists(), false, "fixture safety cleanup must reap the owned group");
      }
      if (pid !== undefined) assert.ok(await isGone(pid), "fixture safety cleanup must reap the owned child");
    } finally {
      terminationProbes.build = originalBuild;
      clock.mock.restore();
    }
  }
}

test("cancellation during recovery keeps one manager attempt and kills the child", async (t) => {
  const { status, progress, pid } = await runRecoveryCancellation(t, eventScript([missing(), [{ type: "agent_start" }]]));
  assert.equal(status.state, "interrupted");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  assert.ok(progress.some((value) => value.reportRound === 2 && value.reportNudgeCount === 1));
  assert.ok(await isGone(pid), "the recovery child must be dead");
});

test("delayed startup still cancels during recovery", async (t) => {
  const originalNow = performance.now;
  const originalBuild = terminationProbes.build;
  const started = performance.now();
  const script = `await new Promise((resolve) => setTimeout(resolve, 600));\n${eventScript([missing(), [{ type: "agent_start" }]])}`;
  const { status, root } = await runRecoveryCancellation(t, script, { activityIdleMs: 250 });
  assert.equal(performance.now, originalNow);
  assert.equal(terminationProbes.build, originalBuild);
  assert.ok(performance.now() - started >= 600, "startup must exceed both the old timer and the initial lease");
  assert.equal(status.state, "interrupted");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
  assert.equal(JSON.parse(commands[0]).command.id, "prompt-1");
});

test("missing recovery progress expires the guard only after cleanup and restores hooks", async (t) => {
  const originalNow = performance.now;
  const originalBuild = terminationProbes.build;
  const rootIndex = fixtureRoots.length;
  const script = `process.on("SIGTERM", () => {});\n${eventScript([[{ type: "agent_start" }]])}`;
  await assert.rejects(
    runRecoveryCancellation(t, script, { guardMs: 1000 }),
    /Recovery cancellation guard expired before recovery progress/,
  );
  assert.equal(performance.now, originalNow);
  assert.equal(terminationProbes.build, originalBuild);
  const attemptDir = path.join(fixtureRoots[rootIndex], "attempt");
  const status = JSON.parse(await readFile(path.join(attemptDir, "status.json"), "utf8"));
  assert.equal(status.state, "interrupted");
  assert.equal(status.reportRound, 1);
  assert.equal(status.reportNudgeCount, 0);
  assert.equal(status.cleanupFailureReason, undefined);
  await finishedStderr(attemptDir);
});

test("ordinary supervision after the recovery guard uses real time and cleanup", async () => {
  const started = performance.now();
  await sleep(25);
  assert.ok(performance.now() > started, "the scenario clock must no longer be frozen");
  const { status, root, attemptDir } = await run(eventScript([completed()]));
  assert.equal(status.state, "completed");
  assert.equal(status.reportRound, 1);
  assert.equal(status.reportNudgeCount, 0);
  assert.equal(status.cleanupFailureReason, undefined);
  const command = JSON.parse((await readFile(path.join(root, "commands.jsonl"), "utf8")).trim());
  assert.ok(await isGone(command.pid), "the ordinary run must also reap its child");
  await finishedStderr(attemptDir);
});

test("child exit during recovery fails closed", async () => {
  const script = `
let buffer = ""; let round = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const i = buffer.indexOf("\\n"); const command = JSON.parse(buffer.slice(0, i)); buffer = buffer.slice(i + 1);
    round += 1;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    if (round === 1) {
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    } else process.exit(1);
  }
});
`;
  const { status } = await run(script);
  assert.equal(status.reportNudgeCount, 1);
  assert.notEqual(status.state, "completed");
  assert.notEqual(status.state, "routes_unavailable");
});

test("a silent recovery round reaches its own bounded report_recovery_idle lease", async () => {
  const script = `
let buffer = ""; let round = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const i = buffer.indexOf("\\n"); const command = JSON.parse(buffer.slice(0, i)); buffer = buffer.slice(i + 1);
    round += 1;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    if (round === 1) setTimeout(() => {
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    }, 100);
  }
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 150,
    activityIdleMs: 5000,
    progressWarningMs: 4000,
    progressStallMs: 9000,
    reportRecoveryIdleMs: 350,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "report_recovery_idle");
  assert.equal(status.deadlineCause, "idle_deadline");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  assert.ok(status.elapsedSeconds < 1.2, `recovery lease must stay bounded, got ${status.elapsedSeconds}s`);
});

test("entry_appended-only traffic stalls on activity_idle while RPC health stays fresh", async () => {
  // The child accepts the prompt, then streams only entry_appended records
  // carrying seeded payloads. Every framed record renews supervisor-level
  // RPC health, but the ignored session-log events renew no activity, so the
  // activity lease expires first and the progress lease is never reached.
  const script = `
let buffer = "";
let appended = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    setInterval(() => {
      appended += 1;
      process.stdout.write(JSON.stringify({ type: "entry_appended", entry: { content: "SECRET-ENTRY-" + appended, path: "/home/gc/SECRET-PATH-9f2a" } }) + "\\n");
    }, 60);
  }
});
setInterval(() => {}, 1000);
`;
  const { status, progress } = await run(script);
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "activity_idle");
  assert.equal(status.deadlineCause, "idle_deadline");
  assert.equal(status.activityEventCount, 2, "only the response-accepted pair counts as activity");
  // RPC health kept renewing on the framed records while the activity lease
  // expired, so the stall is the accepted-activity family, never rpc_silent.
  assert.ok(status.activityIdleSeconds >= 0.5, `activity lease must expire, got ${status.activityIdleSeconds}s`);
  assert.ok(status.rpcIdleSeconds < 0.5, `rpc health must stay fresh, got ${status.rpcIdleSeconds}s`);
  assert.ok(status.rpcIdleSeconds < status.activityIdleSeconds);
  const surfaces = JSON.stringify(status) + JSON.stringify(progress);
  assert.doesNotMatch(surfaces, /SECRET|ENTRY|home\/gc/);
});

test("recovery-round entry_appended traffic cannot renew the report lease", async () => {
  // Round 1 settles with a missing report, then the recovery round streams
  // only entry_appended records: they stay RPC-valid, but the reporting
  // phase's own short activity lease expires as report_recovery_idle.
  const script = `
let buffer = ""; let round = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    round += 1;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    if (round === 1) {
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    } else {
      let appended = 0;
      setInterval(() => {
        appended += 1;
        process.stdout.write(JSON.stringify({ type: "entry_appended", entry: { content: "SECRET-RECOVERY-" + appended } }) + "\\n");
      }, 60);
    }
  }
});
setInterval(() => {}, 1000);
`;
  const { status, progress } = await run(script, {
    activityWarningMs: 150,
    activityIdleMs: 5000,
    progressWarningMs: 4000,
    progressStallMs: 9000,
    reportRecoveryIdleMs: 400,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "report_recovery_idle");
  assert.equal(status.deadlineCause, "idle_deadline");
  assert.equal(status.reportNudgeCount, 1);
  assert.equal(status.reportRound, 2);
  assert.ok(status.activityIdleSeconds >= 0.4, `report lease must expire, got ${status.activityIdleSeconds}s`);
  assert.ok(status.rpcIdleSeconds < 0.5, `rpc health must stay fresh, got ${status.rpcIdleSeconds}s`);
  assert.ok(status.elapsedSeconds < 1.5, `recovery lease must stay bounded, got ${status.elapsedSeconds}s`);
  const surfaces = JSON.stringify(status) + JSON.stringify(progress);
  assert.doesNotMatch(surfaces, /SECRET|RECOVERY/);
});

test("endless model deltas keep activity fresh but stagnate structural progress", async () => {
  for (const activity of ["thinking", "text", "toolcall", "tool-changing"] as const) {
    const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  ${activity === "tool-changing" ? "process.stdout.write(JSON.stringify({ type: 'tool_execution_start', toolCallId: 'active', toolName: 'bash', args: {} }) + '\\n');" : ""}
  let updates = 0;
  setInterval(() => {
    updates += 1;
    if (${activity === "thinking"}) process.stdout.write(JSON.stringify({ type: "message_update", assistantMessageEvent: { type: "thinking_delta", delta: "x" + updates } }) + "\\n");
    else if (${activity === "text"}) process.stdout.write(JSON.stringify({ type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "x" + updates } }) + "\\n");
    else if (${activity === "toolcall"}) process.stdout.write(JSON.stringify({ type: "message_update", assistantMessageEvent: { type: "toolcall_delta", delta: "{}" + updates } }) + "\\n");
    else process.stdout.write(JSON.stringify({ type: "tool_execution_update", toolCallId: "active", toolName: "bash", partialResult: { n: updates } }) + "\\n");
  }, 30);
});
setInterval(() => {}, 1000);
`;
    const { status, progress } = await run(script, {
      activityWarningMs: 80,
      activityIdleMs: 3000,
      progressWarningMs: 250,
      progressStallMs: 450,
      cleanupTimeoutMs: 1000,
    });
    assert.equal(status.state, "stalled", activity);
    assert.equal(status.stallCause, "progress_stagnation", activity);
    assert.equal(status.deadlineCause, "idle_deadline", activity);
    assert.equal(status.duplicateCheckpointCount, 0, activity);
    assert.ok(status.activityEventCount >= 4, activity);
    assert.ok(status.elapsedSeconds < 1.4, `activity must not extend the progress lease for ${activity}: ${status.elapsedSeconds}s`);
    assert.equal(status.progressWarningCount, 1, activity);
    assert.ok(progress.every((item) => item.progressWarningCount <= 1), activity);
    if (activity === "tool-changing") {
      assert.equal(status.activeToolCount, 1);
      assert.equal(status.activeToolName, "bash");
    }
  }
});

test("identical accumulated tool updates renew neither activity nor tool liveness", async () => {
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolCallId: "active", toolName: "ctx_batch_execute", args: {} }) + "\\n");
  setInterval(() => process.stdout.write(JSON.stringify({ type: "tool_execution_update", toolCallId: "active", toolName: "ctx_batch_execute", partialResult: {} }) + "\\n"), 30);
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 100,
    activityIdleMs: 400,
    progressWarningMs: 3000,
    progressStallMs: 6000,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.activeToolCount, 1);
});

test("novel structural checkpoints renew the progress lease across multiple former deadlines", async () => {
  // One novel authoritative message per 150 ms renews the lease every time;
  // the 400 ms lease equivalent is crossed several times and the attempt
  // still completes. No total runtime ceiling exists.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  let count = 0;
  const timer = setInterval(() => {
    count += 1;
    process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "step " + count }] } }) + "\\n");
    if (count >= 12) {
      clearInterval(timer);
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Final report\\n\\nDELEGATE_RESULT: COMPLETED" }] } }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    }
  }, 150);
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 300,
    activityIdleMs: 1200,
    progressWarningMs: 260,
    progressStallMs: 400,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "completed");
  assert.equal(status.stallCause, undefined);
  assert.equal(status.deadlineCause, undefined);
  assert.ok(status.elapsedSeconds >= 1.5, `several lease equivalents must elapse, got ${status.elapsedSeconds}s`);
  assert.ok(status.structuralProgressCount >= 13);
});

test("a novel checkpoint between stale intervals re-arms the one-shot progress-warning latch", async () => {
  // Observation-driven latch proof: the child keeps RPC health and the
  // accepted-activity lease fresh with novel nonstructural text deltas only,
  // and emits its authoritative structural checkpoint and its terminal
  // completion only after the test observes each progress warning on the
  // progress sink and drops the matching marker file in the shared fixture
  // directory. The checkpoint timing therefore follows the observed latch
  // behavior, never a fixed delay, and no real 15-minute threshold runs.
  const script = `
import { existsSync } from "node:fs";
let buffer = "";
let phase = "waiting";
function emit(event) {
  process.stdout.write(JSON.stringify(event) + "\\n");
}
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    let deltas = 0;
    const activityTimer = setInterval(() => {
      deltas += 1;
      emit({ type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "fresh " + deltas } });
    }, 25);
    const checkpointPoll = setInterval(() => {
      if (phase === "waiting" && existsSync("warn1.marker")) {
        phase = "checkpointed";
        clearInterval(checkpointPoll);
        emit({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "structural checkpoint " + Date.now() + "-" + deltas }] } });
      }
    }, 15);
    const completePoll = setInterval(() => {
      if (phase === "checkpointed" && existsSync("warn2.marker")) {
        clearInterval(completePoll);
        // Deltas must stop before the agent lifecycle closes: a delta racing
        // past agent_end would poison the stream, not renew any lease.
        clearInterval(activityTimer);
        emit({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Done\\n\\nDELEGATE_RESULT: COMPLETED" }] } });
        emit({ type: "agent_end", willRetry: false });
        emit({ type: "agent_settled" });
      }
    }, 15);
  }
});
setInterval(() => {}, 1000);
`;
  const built = await fixture(script);
  const attemptDir = path.join(built.root, "attempt");
  await createPrivateDirectory(attemptDir);
  const progress: DelegateProgress[] = [];
  let markerFailure: unknown;
  let droppedFirstMarker = false;
  let droppedSecondMarker = false;
  const dropMarker = (name: string): void => {
    try {
      writeFileSync(path.join(built.root, name), "");
    } catch (error) {
      markerFailure ??= error;
    }
  };
  const status = await supervisePi({
    label: "test",
    role: "review-a",
    attempt: 1,
    cwd: built.root,
    artifactDir: attemptDir,
    promptPath: built.promptPath,
    route: ROUTE,
    piInvocation: built.invocation,
    runtimeResourceArgs: RUNTIME_RESOURCE_ARGS,
    verifyRuntimeResources: () => {},
    activityWarningMs: 1000,
    activityIdleMs: 5000,
    progressWarningMs: 300,
    progressStallMs: 9000,
    reportRecoveryIdleMs: 5000,
    maxOutputBytes: 1024 * 1024,
    graceMs: 100,
    cleanupTimeoutMs: 2000,
    onProgress: (value) => {
      progress.push(value);
      if (!droppedFirstMarker && value.progressWarningCount >= 1) {
        droppedFirstMarker = true;
        dropMarker("warn1.marker");
      }
      if (droppedFirstMarker && !droppedSecondMarker && value.progressWarningCount >= 2) {
        droppedSecondMarker = true;
        dropMarker("warn2.marker");
      }
    },
  });
  assert.equal(markerFailure, undefined, "marker delivery must not fail the progress sink");
  assert.equal(status.state, "completed");
  assert.equal(status.stallCause, undefined);
  assert.equal(status.deadlineCause, undefined);
  // The latch fired exactly once per stale interval and never a third time.
  assert.equal(status.progressWarningCount, 2);
  assert.equal(status.activityWarningCount, 0, "nonstructural updates keep the activity lease fresh");
  const firstWarning = progress.find((item) => item.progressWarningCount === 1);
  const secondWarning = progress.find((item) => item.progressWarningCount === 2);
  assert.ok(firstWarning, "the first progress warning must be observed");
  assert.ok(secondWarning, "the re-armed latch must warn again on the second stale interval");
  assert.equal(firstWarning.leaseWarning, "progress");
  assert.equal(secondWarning.leaseWarning, "progress");
  assert.ok(
    secondWarning.structuralProgressCount > firstWarning.structuralProgressCount,
    "the second warning must follow the counted novel checkpoint between the intervals",
  );
  assert.ok(status.elapsedSeconds < 10, `short injected thresholds must bound the run, got ${status.elapsedSeconds}s`);
});


test("exact repeated checkpoint cycles stall as repeated_cycle and never renew progress", async () => {
  for (const cycle of ["identical", "alternating"] as const) {
    const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  let count = 0;
  setInterval(() => {
    count += 1;
    const text = ${cycle === "identical"} ? "the same checkpoint" : (count % 2 === 0 ? "alpha checkpoint" : "beta checkpoint");
    process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text }] } }) + "\\n");
  }, 30);
});
setInterval(() => {}, 1000);
`;
    const { status, progress } = await run(script, {
      activityWarningMs: 80,
      activityIdleMs: 3000,
      progressWarningMs: 250,
      progressStallMs: 450,
      cleanupTimeoutMs: 1000,
    });
    assert.equal(status.state, "stalled", cycle);
    assert.equal(status.stallCause, "repeated_cycle", cycle);
    assert.equal(status.deadlineCause, "idle_deadline", cycle);
    assert.ok(status.duplicateCheckpointCount >= 2, cycle);
    assert.ok(status.activityEventCount >= 4, cycle);
    assert.equal(status.progressWarningCount, 1, cycle);
    assert.ok(status.elapsedSeconds < 1.4, `${cycle} cycle must not renew the lease: ${status.elapsedSeconds}s`);
    // The identical checkpoint payload and no digest material ever reach a
    // progress surface.
    assert.doesNotMatch(JSON.stringify(progress), /checkpoint|alpha|beta/);
    assert.doesNotMatch(JSON.stringify(progress), /[0-9a-f]{64}/);
  }
});

async function runToolWatchdog(t: TestContext, options: {
  multiple?: "id" | "anonymous";
  startupMs?: number;
  omitTool?: boolean;
  guardMs?: number;
  rawEpoch?: number;
} = {}) {
  const anonymous = options.multiple === "anonymous";
  const tool = (type: string, name: string, id: string, n?: number) => ({
    type, toolName: name,
    ...(anonymous ? {} : { toolCallId: id }),
    ...(n === undefined ? { args: {} } : { partialResult: { n } }),
  });
  const phases = [
    [{ type: "agent_start" }, ...(options.omitTool ? [] : [
      tool("tool_execution_start", options.multiple ? "read" : "ctx_batch_execute", "old"),
    ])],
  ];
  if (options.multiple) {
    if (anonymous) phases.push([tool("tool_execution_start", "fake-unallowlisted-tool", "unknown")]);
    phases.push([tool("tool_execution_start", "bash", "new")]);
    for (const n of [1, 2]) {
      const updates = [tool("tool_execution_update", "bash", "new", n)];
      if (anonymous) updates.push(tool("tool_execution_update", "other-fake-tool", "unknown", n));
      phases.push(updates);
    }
  }
  const built = await fixture(`
import { existsSync, writeFileSync } from "node:fs";
${options.omitTool ? 'process.on("SIGTERM", () => {});' : ""}
await new Promise((resolve) => setTimeout(resolve, ${options.startupMs ?? 0}));
let buffer = "";
let started = false;
let phase = 1;
const phases = ${JSON.stringify(phases)};
const emit = (events) => { for (const event of events) process.stdout.write(JSON.stringify(event) + "\\n"); };
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (started || !buffer.includes("\\n")) return;
  started = true;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  writeFileSync("watchdog-child.json", JSON.stringify({ pid: process.pid, command }), { mode: 0o600 });
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  emit(phases[0]);
});
setInterval(() => {
  if (started && phase < phases.length && existsSync("watchdog-release-" + phase)) emit(phases[phase++]);
}, 10);
`);
  const attemptDir = path.join(built.root, "attempt");
  await createPrivateDirectory(attemptDir);
  const controller = new AbortController();
  const realNow = performance.now.bind(performance);
  const realSetTimeout = setTimeout;
  const realClearTimeout = clearTimeout;
  const sleepReal = (ms: number) => new Promise<void>((resolve) => realSetTimeout(resolve, ms));
  // Integer epochs keep exact lease ages from rounding below warning or expiry thresholds.
  const epoch = Math.floor(options.rawEpoch ?? realNow());
  let age = 0;
  let resumedAt: number | undefined;
  const resume = () => { resumedAt ??= realNow(); };
  const clock = t.mock.method(performance, "now", () => epoch + age + (resumedAt === undefined ? 0 : realNow() - resumedAt));
  const originalConsume = PiRpcMonitor.prototype.consumeEvent;
  const originalSnapshot = PiRpcMonitor.prototype.snapshot;
  const accepted: { event: Record<string, unknown>; at: number; snapshot: ReturnType<typeof originalSnapshot> }[] = [];
  const observed: { age: number; snapshot: ReturnType<typeof originalSnapshot> }[] = [];
  const consumeMock = t.mock.method(PiRpcMonitor.prototype, "consumeEvent", function (this: PiRpcMonitor, ...args: Parameters<typeof originalConsume>) {
    const before = originalSnapshot.call(this);
    originalConsume.apply(this, args);
    const snapshot = originalSnapshot.call(this);
    // A fixture write is not readiness. Only the real monitor's accepted activity opens a barrier.
    if (snapshot.activityEventCount > before.activityEventCount) accepted.push({ event: args[1], at: age, snapshot });
  });
  const snapshotMock = t.mock.method(PiRpcMonitor.prototype, "snapshot", function (this: PiRpcMonitor) {
    const snapshot = originalSnapshot.call(this);
    observed.push({ age, snapshot });
    return snapshot;
  });
  const originalBuild = terminationProbes.build;
  let owned: TerminationProbes | undefined;
  let pid: number | undefined;
  let terminationAge: number | undefined;
  let cleanupStarted: number | undefined;
  terminationProbes.build = (child) => {
    // Cleanup deadlines and the real probes keep the scenario's continuous epoch.
    terminationAge = age;
    cleanupStarted = realNow();
    resume();
    pid = child.pid;
    owned = originalBuild(child);
    return owned;
  };
  let settled = false;
  let failure: unknown;
  const abort = () => { resume(); controller.abort(); };
  const guard = realSetTimeout(() => {
    failure = new Error("Tool watchdog guard expired before accepted events or settlement");
    abort();
  }, options.guardMs ?? 5000);
  const onAbort = () => { failure ??= new Error("Tool watchdog test aborted"); abort(); };
  t.signal.addEventListener("abort", onAbort, { once: true });
  const waitFor = async (ready: () => boolean) => {
    while (!failure && !settled) {
      if (ready()) return;
      await sleepReal(10);
    }
    throw failure ?? new Error("Tool watchdog settled before its event barrier");
  };
  const belowDeadline = async (nextAge: number, count: number) => {
    age = nextAge;
    // With the child held at its barrier, the next snapshot comes from the actual 100 ms ticker.
    await waitFor(() => observed.some((item) => item.age === nextAge && item.snapshot.activeToolCount === count));
    assert.equal(settled, false);
    assert.equal(owned, undefined, "the below-lease ticker must not start termination");
    assert.equal(observed.at(-1)?.snapshot.agentRunning, true);
    assert.deepEqual(observed.at(-1)?.snapshot.errors, []);
  };
  const driver = (async () => {
    await waitFor(() => accepted.some((item) => item.event.type === "tool_execution_start"));
    assert.equal(accepted.at(-1)?.at, 0, "bootstrap must not age the tool lease");
    if (!options.multiple) {
      await belowDeadline(99, 1);
      assert.equal(observed.at(-1)?.snapshot.activityWarningCount, 0);
      age = 100;
      await waitFor(() => observed.some((item) => item.age === 100 && item.snapshot.activityWarningCount === 1));
      assert.equal(owned, undefined, "the warning ticker must leave the tool running");
      await belowDeadline(249, 1);
      assert.equal(observed.at(-1)?.snapshot.activityWarningCount, 1);
      age = 250;
      return;
    }
    let nextPhase = 1;
    const release = async (at: number) => {
      age = at;
      const count = accepted.length + phases[nextPhase].length;
      await writeFile(path.join(built.root, `watchdog-release-${nextPhase++}`), "release", { mode: 0o600 });
      await waitFor(() => accepted.length === count);
      assert.equal(accepted.at(-1)?.snapshot.lastActivityMonotonic, epoch + at);
      assert.equal(accepted.at(-1)?.snapshot.activeToolName, "read");
    };
    // Equal timestamps select the newest tool. Distinct starts preserve the older read lease.
    if (anonymous) await release(10);
    await release(20);
    await release(200);
    await release(390);
    const updates = accepted.filter((item) => item.event.type === "tool_execution_update");
    assert.deepEqual(updates.map((item) => item.at), anonymous ? [200, 200, 390, 390] : [200, 390]);
    assert.ok(updates.every((item) => item.snapshot.errors.length === 0));
    await belowDeadline(399, anonymous ? 3 : 2);
    assert.equal(observed.at(-1)?.snapshot.lastEvent, "tool_execution_update");
    assert.equal(observed.at(-1)?.snapshot.lastActivityMonotonic, epoch + 390);
    age = 400;
  })().catch((error) => { failure ??= error; abort(); });
  const progress: DelegateProgress[] = [];
  try {
    // The guard aborts this run. It never abandons the promise or its owned child group.
    const status = await supervisePi({
      label: "test", role: "review-a", attempt: 1,
      cwd: built.root, artifactDir: attemptDir, promptPath: built.promptPath,
      route: ROUTE, piInvocation: built.invocation,
      runtimeResourceArgs: RUNTIME_RESOURCE_ARGS, verifyRuntimeResources: () => {},
      activityWarningMs: 100, activityIdleMs: options.multiple ? 400 : 250,
      progressWarningMs: 3000, progressStallMs: 6000, cleanupTimeoutMs: 1000,
      reportRecoveryIdleMs: 400, maxOutputBytes: 1024 * 1024, graceMs: 100,
      signal: controller.signal, onProgress: (value) => progress.push(value),
    });
    settled = true;
    realClearTimeout(guard);
    await driver;
    assert.ok(owned && pid !== undefined, "the watchdog fixture must reach owned-child cleanup");
    assert.ok(await isGone(pid), "the owned child must be dead before settlement returns");
    assert.equal(owned.groupExists(), false, "the owned process group must be dead");
    await finishedStderr(attemptDir);
    assert.ok(cleanupStarted !== undefined && realNow() - cleanupStarted < 3000, "real cleanup must remain bounded");
    if (failure) throw failure;
    assert.equal(terminationAge, options.multiple ? 400 : 250, "only the exact lease-expiry ticker starts cleanup");
    return { status, progress, attemptDir, root: built.root };
  } finally {
    settled = true;
    realClearTimeout(guard);
    t.signal.removeEventListener("abort", onAbort);
    abort();
    await driver;
    try {
      if (owned?.groupExists()) {
        owned.signalGroup("SIGKILL");
        const deadline = realNow() + 3000;
        while (owned.groupExists() && realNow() < deadline) await sleepReal(25);
        assert.equal(owned.groupExists(), false, "fixture safety cleanup must reap the owned group");
      }
      if (pid !== undefined) assert.ok(await isGone(pid), "fixture safety cleanup must reap the owned child");
    } finally {
      terminationProbes.build = originalBuild;
      snapshotMock.mock.restore();
      consumeMock.mock.restore();
      clock.mock.restore();
    }
  }
}

test("a silent active tool reaches the normal idle deadline", async (t) => {
  const { status, progress } = await runToolWatchdog(t);
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.deadlineCause, "idle_deadline");
  assert.equal(status.activityWarningCount, 1);
  assert.equal(status.activeToolCount, 1);
  assert.equal(status.activeToolName, "ctx_batch_execute");
  // Per-attempt tool idle telemetry: the exhausted lease age travels on the
  // final status and on every live progress callback that saw the tool.
  assert.ok(status.activeToolIdleSeconds !== undefined && status.activeToolIdleSeconds >= 0.2);
  assert.ok(progress.every((item) => item.activeToolIdleSeconds === undefined || Number.isFinite(item.activeToolIdleSeconds)));
  const withTool = progress.filter((item) => (item.activeToolCount ?? 0) > 0);
  assert.ok(withTool.length > 0);
  assert.ok(withTool.every((item) => item.activeToolIdleSeconds !== undefined));
  assert.ok(progress.every((item) => item.activityWarningCount <= 1));
});

for (const multiple of [undefined, "id", "anonymous"] as const) {
  test(`tool watchdog ${multiple ?? "single"} accepts delayed bootstrap before aging its lease`, async (t) => {
    const originals = { now: performance.now, consume: PiRpcMonitor.prototype.consumeEvent, snapshot: PiRpcMonitor.prototype.snapshot, build: terminationProbes.build };
    const started = performance.now();
    const { status, root } = await runToolWatchdog(t, { multiple, startupMs: 600 });
    assert.ok(performance.now() - started >= 600, "bootstrap must exceed both configured tool leases");
    assert.equal(performance.now, originals.now);
    assert.equal(PiRpcMonitor.prototype.consumeEvent, originals.consume);
    assert.equal(PiRpcMonitor.prototype.snapshot, originals.snapshot);
    assert.equal(terminationProbes.build, originals.build);
    const child = JSON.parse(await readFile(path.join(root, "watchdog-child.json"), "utf8"));
    assert.equal(child.command.id, "prompt-1");
    assert.ok(await isGone(child.pid));
    assert.equal(status.state, "stalled");
    assert.equal(status.stallCause, "active_tool_idle");
    assert.equal(status.deadlineCause, "idle_deadline");
    let expectedTools = 1;
    if (multiple === "anonymous") expectedTools = 3;
    else if (multiple === "id") expectedTools = 2;
    assert.equal(status.activeToolCount, expectedTools);
    assert.equal(status.activeToolName, multiple ? "read" : "ctx_batch_execute");
    if (multiple) assert.equal(status.lastEvent, "tool_execution_update");
    else assert.equal(status.activityWarningCount, 1);
    assert.deepEqual(status.streamErrors, []);
    assert.equal(status.cleanupFailureReason, undefined);
  });
}

// These fractional epochs can round exact warning or expiry ages below their thresholds.
for (const rawEpoch of [200.00000000000003, 128.00000000000003, 400.00000000000006]) {
  for (const multiple of [undefined, "id", "anonymous"] as const) {
    test(`tool watchdog ${multiple ?? "single"} normalizes fractional epoch ${rawEpoch}`, async (t) => {
      const originals = { now: performance.now, consume: PiRpcMonitor.prototype.consumeEvent, snapshot: PiRpcMonitor.prototype.snapshot, build: terminationProbes.build };
      let result: Awaited<ReturnType<typeof runToolWatchdog>>;
      try {
        result = await runToolWatchdog(t, { multiple, rawEpoch });
      } finally {
        assert.equal(performance.now, originals.now);
        assert.equal(PiRpcMonitor.prototype.consumeEvent, originals.consume);
        assert.equal(PiRpcMonitor.prototype.snapshot, originals.snapshot);
        assert.equal(terminationProbes.build, originals.build);
      }
      const { status, root, attemptDir } = result;
      const child = JSON.parse(await readFile(path.join(root, "watchdog-child.json"), "utf8"));
      assert.equal(child.command.id, "prompt-1");
      assert.ok(await isGone(child.pid), "exact lease cleanup must reap the child");
      await finishedStderr(attemptDir);
      assert.equal(status.state, "stalled");
      assert.equal(status.stallCause, "active_tool_idle");
      assert.equal(status.deadlineCause, "idle_deadline");
      let expectedTools = 1;
      if (multiple === "anonymous") expectedTools = 3;
      else if (multiple === "id") expectedTools = 2;
      assert.equal(status.activeToolCount, expectedTools);
      assert.equal(status.activeToolName, multiple ? "read" : "ctx_batch_execute");
      if (multiple) assert.equal(status.lastEvent, "tool_execution_update");
      else assert.equal(status.activityWarningCount, 1);
      assert.deepEqual(status.streamErrors, []);
      assert.equal(status.cleanupFailureReason, undefined);
    });
  }
}

test("missing tool acceptance expires the watchdog guard after full cleanup and restores hooks", async (t) => {
  const originals = { now: performance.now, consume: PiRpcMonitor.prototype.consumeEvent, snapshot: PiRpcMonitor.prototype.snapshot, build: terminationProbes.build };
  const rootIndex = fixtureRoots.length;
  const started = performance.now();
  await assert.rejects(runToolWatchdog(t, { omitTool: true, guardMs: 1000 }), /Tool watchdog guard expired before accepted events or settlement/);
  assert.ok(performance.now() - started >= 1000, "the guard must use real elapsed time");
  assert.equal(performance.now, originals.now);
  assert.equal(PiRpcMonitor.prototype.consumeEvent, originals.consume);
  assert.equal(PiRpcMonitor.prototype.snapshot, originals.snapshot);
  assert.equal(terminationProbes.build, originals.build);
  const root = fixtureRoots[rootIndex];
  const child = JSON.parse(await readFile(path.join(root, "watchdog-child.json"), "utf8"));
  assert.ok(await isGone(child.pid), "guard rejection must follow child cleanup");
  const attemptDir = path.join(root, "attempt");
  const status = JSON.parse(await readFile(path.join(attemptDir, "status.json"), "utf8"));
  assert.equal(status.state, "interrupted");
  assert.equal(status.lastEvent, "agent_start");
  assert.equal(status.activeToolCount, 0);
  assert.equal(status.cleanupFailureReason, undefined);
  await finishedStderr(attemptDir);
});

test("ordinary supervision after the tool watchdog guard uses real clocks and event acceptance", async () => {
  const started = performance.now();
  await sleep(25);
  assert.ok(performance.now() > started);
  const { status } = await run(eventScript([completed()]));
  assert.equal(status.state, "completed");
  assert.equal(status.agentStartCount, 1);
  assert.equal(status.agentSettledSeen, true);
  assert.deepEqual(status.streamErrors, []);
});

test("uncontrolled bootstrap held before RPC reproduces silence", async () => {
  const events = [{ type: "agent_start" }, { type: "tool_execution_start", toolCallId: "silent", toolName: "ctx_batch_execute", args: {} }];
  // Keep bootstrap behind an unreleased barrier so host scheduling cannot let RPC overtake the ticker.
  const { status } = await run(`setInterval(() => {}, 1000); await new Promise(() => {});\n${eventScript([events])}`, {
    activityWarningMs: 100, activityIdleMs: 250,
    progressWarningMs: 3000, progressStallMs: 6000, cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "rpc_silent");
  assert.equal(status.activeToolCount, 0);
  assert.equal(status.cleanupFailureReason, undefined);
});

test("a newer updating tool cannot mask an older silent tool", async (t) => {
  // The newer tool renews with distinct accumulated updates shortly before the older lease expires.
  const { status, progress } = await runToolWatchdog(t, { multiple: "id" });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.activeToolCount, 2);
  assert.equal(status.activeToolName, "read");
  // The newer tool kept renewing accepted activity until the stall: its
  // update was the last accepted event, so the stall is tool-idle-driven
  // and not an activity clock expiry.
  assert.equal(status.lastEvent, "tool_execution_update");
  const lastToolProgress = progress.filter((item) => (item.activeToolCount ?? 0) > 0).at(-1);
  assert.equal(lastToolProgress?.activeToolName, "read");
});

test("anonymous unallowlisted tool updates and ends invalidate the stream without touching the active tool", async () => {
  for (const poison of [
    { type: "tool_execution_update", toolName: "/home/gc/SECRET-fake-tool", partialResult: { n: 1 } },
    { type: "tool_execution_end", toolName: "sk-SECRET-KEY", result: { ok: true } },
  ] as const) {
    const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolName: "ctx_batch_execute", args: {} }) + "\\n");
  setInterval(() => process.stdout.write(JSON.stringify(${JSON.stringify(poison)}) + "\\n"), 30);
});
setInterval(() => {}, 1000);
`;
    const { status } = await run(script, {
      activityWarningMs: 100,
      activityIdleMs: 400,
      progressWarningMs: 3000,
      progressStallMs: 6000,
      cleanupTimeoutMs: 1000,
    });
    // The anonymous unallowlisted name maps to the literal unknown bucket,
    // which matches no allowlisted active tool: the first poisoned event is
    // a fixed unmatched-event stream error and the tool stays active.
    assert.equal(status.state, "invalid_stream", poison.type);
    const expectedError = poison.type === "tool_execution_update"
      ? "tool_execution_update_without_start"
      : "tool_execution_end_without_start";
    assert.ok(status.streamErrors.includes(expectedError), poison.type);
    assert.equal(status.activeToolCount, 1, poison.type);
    assert.equal(status.activeToolName, "ctx_batch_execute", poison.type);
    assert.equal(status.lastEvent, "tool_execution_start", poison.type);
    assert.doesNotMatch(JSON.stringify(status), /SECRET/);
  }
});

test("a no-ID same-name update or end never matches an ID-backed active tool", async () => {
  for (const poison of [
    { type: "tool_execution_update", toolName: "ctx_batch_execute", partialResult: { n: 1 } },
    { type: "tool_execution_end", toolName: "ctx_batch_execute", result: { ok: true } },
  ] as const) {
    const script = `
let buffer = "";
let updates = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolCallId: "call-1", toolName: "ctx_batch_execute", args: {} }) + "\\n");
  setInterval(() => {
    updates += 1;
    const event = { ...${JSON.stringify(poison)} };
    if (event.type === "tool_execution_update") event.partialResult = { n: updates };
    process.stdout.write(JSON.stringify(event) + "\\n");
  }, 30);
});
setInterval(() => {}, 1000);
`;
    const { status } = await run(script, {
      activityWarningMs: 100,
      activityIdleMs: 400,
      progressWarningMs: 3000,
      progressStallMs: 6000,
      cleanupTimeoutMs: 1000,
    });
    // The active tool exists only under its id: key, so the no-ID event has
    // no eligible anonymous candidate even though the sanitized name is
    // identical: it follows the unmatched-event error path and the ID-backed
    // tool stays active with its counters and clocks untouched.
    assert.equal(status.state, "invalid_stream", poison.type);
    const expectedError = poison.type === "tool_execution_update"
      ? "tool_execution_update_without_start"
      : "tool_execution_end_without_start";
    assert.ok(status.streamErrors.includes(expectedError), poison.type);
    assert.equal(status.activeToolCount, 1, poison.type);
    assert.equal(status.activeToolName, "ctx_batch_execute", poison.type);
    assert.equal(status.toolExecutionCount, 0, poison.type);
    assert.equal(status.lastEvent, "tool_execution_start", poison.type);
  }
});

test("varying duplicate multiplicity stalls as repeated_cycle instead of renewing indefinitely", async () => {
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  let cycle = 0;
  setInterval(() => {
    cycle += 1;
    const copies = cycle;
    process.stdout.write(JSON.stringify({ type: "turn_start" }) + "\\n");
    for (let index = 0; index < copies; index += 1) {
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "the same checkpoint" }] } }) + "\\n");
    }
    process.stdout.write(JSON.stringify({ type: "turn_end" }) + "\\n");
  }, 30);
});
setInterval(() => {}, 1000);
`;
  const { status, progress } = await run(script, {
    activityWarningMs: 80,
    activityIdleMs: 3000,
    progressWarningMs: 250,
    progressStallMs: 450,
    cleanupTimeoutMs: 1000,
  });
  // Every cycle repeats the same single message with a strictly growing
  // copy count, so under raw occurrence-count summaries each turn identity
  // was unique and renewed the lease indefinitely. The turn identity is
  // duplicate-insensitive, so no multiplicity renews the progress lease and
  // the run reaches repeated_cycle.
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "repeated_cycle");
  assert.equal(status.deadlineCause, "idle_deadline");
  assert.ok(status.duplicateCheckpointCount >= 2);
  assert.ok(status.activityEventCount >= 4);
  assert.equal(status.progressWarningCount, 1);
  assert.ok(status.elapsedSeconds < 1.4, `varying multiplicity must not renew the lease: ${status.elapsedSeconds}s`);
  assert.doesNotMatch(JSON.stringify(progress), /checkpoint|[0-9a-f]{64}/);
});

test("the anonymous multi-tool watchdog stalls on the stalest silent tool by name bucket", async (t) => {
  const { status, progress } = await runToolWatchdog(t, { multiple: "anonymous" });
  // The bash-named and unknown-bucket tools keep renewing through anonymous
  // name-exact updates; only the silent anonymous read tool goes idle.
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.activeToolCount, 3);
  assert.equal(status.activeToolName, "read");
  assert.equal(status.lastEvent, "tool_execution_update");
  const withTools = progress.filter((item) => (item.activeToolCount ?? 0) > 0);
  assert.ok(withTools.length > 0);
  assert.ok(withTools.every((item) => item.activeToolName === "read"));
});

test("stdout cap preserves only the in-budget protocol prefix at the receiving boundary", async (t) => {
  const ack = Buffer.from(JSON.stringify({ id: "prompt-1", type: "response", command: "prompt", success: true }) + "\n");
  const start = Buffer.from(JSON.stringify({ type: "agent_start" }) + "\n");
  const end = Buffer.from(JSON.stringify({ type: "agent_end", willRetry: false }) + "\n");
  const prefix = Buffer.concat([ack, start]);
  const lifecycle = Buffer.from(completed().map((event) => JSON.stringify(event) + "\n").join(""));
  const missingLifecycle = Buffer.from(missing().map((event) => JSON.stringify(event) + "\n").join(""));
  const utf8 = Buffer.from(JSON.stringify({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text: "終" }] } }) + "\r\n");
  const utf8Cut = prefix.length + utf8.indexOf(Buffer.from("終")) + 1;
  const crlfAck = Buffer.from(ack.toString().replace("\n", "\r\n"));
  const flood = Buffer.alloc(20000, "x");
  const promptBytes = Buffer.byteLength(new RpcJsonlProtocol().beginPrompt(1, "test"));
  const cases = [
    { name: "coalesced ack, event, and flood", payload: Buffer.concat([prefix, flood]), budget: prefix.length + 3, accepted: true, starts: 1 },
    { name: "split ack, event, and flood", payload: Buffer.concat([prefix, flood]), budget: prefix.length + 3, splits: [ack.length, prefix.length], accepted: true, starts: 1 },
    { name: "crossing and after-budget records", payload: Buffer.concat([prefix, end]), budget: prefix.length - 1, splits: [prefix.length], accepted: true, starts: 0 },
    { name: "zero remaining after outbound prompt", payload: prefix, budget: 0, accepted: false, starts: 0 },
    { name: "stderr spends shared budget", payload: prefix, budget: ack.length, stderr: "stderr bytes", accepted: true, starts: 0 },
    { name: "zero remaining after stderr", payload: prefix, budget: 0, stderr: "stderr bytes", accepted: false, starts: 0 },
    { name: "acknowledgement LF exactly at cap", payload: prefix, budget: ack.length, splits: [ack.length - 1], accepted: true, starts: 0 },
    { name: "acknowledgement LF just beyond cap", payload: prefix, budget: ack.length - 1, splits: [ack.length - 1], accepted: false, starts: 0 },
    { name: "split UTF8 cutoff", payload: Buffer.concat([prefix, utf8, end]), budget: utf8Cut, splits: [utf8Cut], accepted: true, starts: 1 },
    { name: "split UTF8 and CRLF accepted through LF", payload: Buffer.concat([prefix, utf8, end]), budget: prefix.length + utf8.length, splits: [utf8Cut, prefix.length + utf8.length - 1], accepted: true, starts: 1 },
    { name: "split CRLF cutoff before LF", payload: Buffer.concat([crlfAck, start]), budget: crlfAck.length - 1, splits: [crlfAck.length - 1], accepted: false, starts: 0 },
    { name: "split CRLF accepted through LF", payload: Buffer.concat([crlfAck, start]), budget: crlfAck.length, splits: [crlfAck.length - 1], accepted: true, starts: 0 },
    { name: "completed lifecycle followed by overflow", payload: Buffer.concat([ack, lifecycle, flood]), budget: ack.length + lifecycle.length, accepted: true, starts: 1, report: true },
    { name: "whole chunk counted before recovery callbacks", payload: Buffer.concat([ack, missingLifecycle, flood]), budget: ack.length + missingLifecycle.length, accepted: true, starts: 1 },
    { name: "cleanup failure dominates overflow", payload: Buffer.concat([prefix, flood]), budget: prefix.length, accepted: true, starts: 1, cleanupFails: true },
  ];
  for (const scenario of cases) {
    await t.test(scenario.name, async (t) => {
      let pending = Buffer.alloc(0);
      const received = interceptRpcStdout(t, (child, chunk, deliver) => {
        pending = Buffer.concat([pending, chunk]);
        if (pending.length < scenario.payload.length) return;
        assert.deepEqual(pending, scenario.payload);
        if (scenario.stderr) child.stderr!.emit("data", Buffer.from(scenario.stderr));
        let offset = 0;
        for (const end of [...(scenario.splits ?? []), pending.length]) {
          deliver(pending.subarray(offset, end));
          offset = end;
        }
      });
      const fed: Buffer[] = [];
      const feed = RpcJsonlProtocol.prototype.feed;
      t.mock.method(RpcJsonlProtocol.prototype, "feed", function (this: RpcJsonlProtocol, ...args: Parameters<typeof feed>) {
        fed.push(args[0]);
        return feed.apply(this, args);
      });
      if (scenario.cleanupFails) {
        const build = terminationProbes.build;
        t.mock.method(terminationProbes, "build", (child: Parameters<typeof build>[0]) => ({ ...build(child), groupExists: () => true }));
      }
      const script = `process.stdin.once("data", () => process.stdout.write(Buffer.from(${JSON.stringify(scenario.payload.toString("base64"))}, "base64"))); setInterval(() => {}, 1000);`;
      const { status, progress, attemptDir } = await run(script, {
        maxOutputBytes: promptBytes + Buffer.byteLength(scenario.stderr ?? "") + scenario.budget,
      });
      assert.deepEqual(received.map((chunk) => chunk.length),
        [...(scenario.splits ?? []), scenario.payload.length].map((end, index, ends) => end - (ends[index - 1] ?? 0)));
      assert.deepEqual(Buffer.concat(fed), scenario.payload.subarray(0, scenario.budget), "never feed a byte beyond the shared budget");
      assert.equal(status.outputBytes, promptBytes + Buffer.byteLength(scenario.stderr ?? "") + scenario.payload.length);
      assert.equal(status.state, scenario.cleanupFails ? "cleanup_failed" : "output_limit");
      assert.equal(status.sessionSeen, scenario.accepted);
      assert.equal(status.agentStartCount, scenario.starts);
      assert.equal(status.agentEndCount, scenario.name.includes("lifecycle") || scenario.name.includes("callbacks") ? 1 : 0);
      assert.equal(status.reportPresent, scenario.report === true);
      assert.equal(status.reportNudgeCount, 0, "an overflowing chunk must not send a recovery prompt");
      assert.ok(!status.streamErrors.includes("rpc_malformed_json"), "a UTF8 or CRLF cutoff must not become a parsed record");
      assert.equal(status.cleanupFailureReason, scenario.cleanupFails ? "group_alive" : undefined);
      assert.equal(progress.at(-1)?.state, status.state);
      const persisted = JSON.parse(await readFile(path.join(attemptDir, "status.json"), "utf8"));
      assert.equal(persisted.state, status.state);
      assert.equal((await stat(path.join(attemptDir, "stderr.log"))).mode & 0o777, 0o600);
    });
  }
});

test("output bytes accumulate across the initial and recovery commands", async () => {
  const { status } = await run(eventScript([
    completed(`${"x".repeat(600)} invalid`),
    missing(),
  ]), { maxOutputBytes: 1400 });
  assert.equal(status.state, "output_limit");
  assert.equal(status.reportNudgeCount, 1);
});

test("a fast burst exceeding 50 MiB cannot bypass the cumulative output limit", async () => {
  const script = `
let buffer = "";
process.stdout.on("error", () => {});
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  const delta = "x".repeat(1024 * 1024);
  const event = JSON.stringify({ type: "message_update", assistantMessageEvent: { type: "text_delta", delta } }) + "\\n";
  for (let index = 0; index < 51; index += 1) process.stdout.write(event);
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 1000,
    activityIdleMs: 4000,
    progressWarningMs: 4500,
    progressStallMs: 5000,
    maxOutputBytes: 50 * 1024 * 1024,
  });
  assert.equal(status.state, "output_limit");
  assert.ok(status.outputBytes > 50 * 1024 * 1024);
});

test("natural completion removes a leftover descendant process", { skip: process.platform !== "linux" }, async () => {
  const script = `
import { spawn } from "node:child_process";
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  const child = spawn("sleep", ["10"]);
  console.error("DESCENDANT=" + child.pid);
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  for (const event of ${JSON.stringify(completed())}) process.stdout.write(JSON.stringify(event) + "\\n");
});
setInterval(() => {}, 1000);
`;
  const { status, attemptDir } = await run(script);
  assert.equal(status.state, "completed");
  const stderr = await readFile(path.join(attemptDir, "stderr.log"), "utf8");
  const pid = Number(/DESCENDANT=(\d+)/.exec(stderr)?.[1]);
  assert.ok(Number.isSafeInteger(pid));
  assert.throws(() => process.kill(pid, 0), /ESRCH/);
});

/** Fixture body whose leader accepts the prompt, starts one pipe-inheriting descendant, then exits zero. */
function leaderExitScript(descendantCode: string): string {
  return `
import { spawn } from "node:child_process";
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    process.stderr.write("CHILD=" + process.pid + "\\n");
    const descendant = spawn(process.execPath, ["-e", ${JSON.stringify(descendantCode)}], { stdio: ["ignore", "inherit", "inherit"] });
    descendant.on("spawn", () => {
      process.stderr.write("DESCENDANT=" + descendant.pid + "\\n");
      setTimeout(() => process.exit(0), 50);
    });
  }
});
`;
}

/** Reads the CHILD and DESCENDANT pids recorded by a leaderExitScript run. */
async function fixturePids(attemptDir: string): Promise<{ readonly leader: number; readonly descendant: number }> {
  const stderr = await readFile(path.join(attemptDir, "stderr.log"), "utf8");
  const leader = Number(/CHILD=(\d+)/.exec(stderr)?.[1]);
  const descendant = Number(/DESCENDANT=(\d+)/.exec(stderr)?.[1]);
  assert.ok(Number.isSafeInteger(leader));
  assert.ok(Number.isSafeInteger(descendant));
  return { leader, descendant };
}

test("leader-exit settlement honors a descendant's late completion inside the window", { skip: process.platform !== "linux" }, async () => {
  // The leader exits zero with the stdio pipe still held by a descendant,
  // so the close event cannot fire. The descendant writes the valid terminal
  // completion inside the fixed settlement window: the stream stays active,
  // the late result completes the run, and no descendant survives cleanup.
  const late = completed("Late descendant report\n\nDELEGATE_RESULT: COMPLETED").slice(1);
  const descendantCode = `setTimeout(() => {
  for (const event of ${JSON.stringify(late)}) process.stdout.write(JSON.stringify(event) + "\\n");
}, 300);`;
  const { status, attemptDir } = await run(leaderExitScript(descendantCode));
  assert.equal(status.state, "completed");
  assert.equal(status.exitCode, 0);
  assert.equal(status.completionCleanupPerformed, true);
  assert.deepEqual(status.streamErrors, []);
  const report = await readFile(path.join(attemptDir, "report.md"), "utf8");
  assert.match(report, /Late descendant report/);
  assert.match(report, /DELEGATE_RESULT: COMPLETED/);
  const pids = await fixturePids(attemptDir);
  assert.ok(await isGone(pids.leader), "the exited leader must stay gone");
  assert.ok(await isGone(pids.descendant), "the descendant must not survive the run");
  assert.ok(status.elapsedSeconds < 5, `settlement must stay bounded, got ${status.elapsedSeconds}s`);
});

test("an inherited pipe held open beyond the settlement window fails closed and boundedly", { skip: process.platform !== "linux" }, async () => {
  // The descendant inherits the leader's stdio and holds it open far beyond
  // the settlement window without writing anything. The window expires, the
  // incomplete snapshot is classified, group termination stays inside the
  // remaining cleanup budget, and the group is proven dead before return.
  const descendantCode = "setInterval(() => {}, 1000);";
  const { status, attemptDir } = await run(leaderExitScript(descendantCode), { graceMs: 200 });
  assert.equal(status.state, "invalid_stream");
  assert.equal(status.exitCode, 0);
  assert.equal(status.cleanupFailureReason, undefined);
  assert.equal(status.reportPresent, false);
  assert.ok(status.elapsedSeconds >= 0.9, `the settlement window must run first, got ${status.elapsedSeconds}s`);
  assert.ok(
    status.elapsedSeconds < 10.5,
    `settlement plus cleanup must stay inside the cleanup budget, got ${status.elapsedSeconds}s`,
  );
  const pids = await fixturePids(attemptDir);
  assert.ok(await isGone(pids.leader), "the exited leader must stay gone");
  assert.ok(await isGone(pids.descendant), "no descendant may survive the settled run");
});

test("a late completion after the settlement window cannot flip the frozen decision", { skip: process.platform !== "linux" }, async () => {
  // The descendant traps SIGTERM and writes the valid completion only after
  // the window already froze the incomplete snapshot as invalid_stream. The
  // late record is consumed after the decision, so the terminal decision
  // stands while the group is still proven dead.
  const late = completed("Too late report\n\nDELEGATE_RESULT: COMPLETED").slice(1);
  const descendantCode = `process.on("SIGTERM", () => {});
setTimeout(() => {
  for (const event of ${JSON.stringify(late)}) process.stdout.write(JSON.stringify(event) + "\\n");
}, 1800);`;
  const { status, attemptDir } = await run(leaderExitScript(descendantCode), { graceMs: 2500 });
  assert.equal(status.state, "invalid_stream");
  assert.equal(status.exitCode, 0);
  assert.deepEqual(status.streamErrors, []);
  assert.equal(status.reportPresent, true, "the late record is still consumed as stream evidence");
  assert.ok(status.elapsedSeconds >= 1.0, `the settlement window must run first, got ${status.elapsedSeconds}s`);
  assert.ok(status.elapsedSeconds < 10.5, `bounded cleanup must hold, got ${status.elapsedSeconds}s`);
  const pids = await fixturePids(attemptDir);
  assert.ok(await isGone(pids.leader), "the exited leader must stay gone");
  assert.ok(await isGone(pids.descendant), "no descendant may survive the settled run");
});

test("late records inside the window are honored and never overwrite a terminal decision", { skip: process.platform !== "linux" }, async () => {
  const lateTerminal = {
    type: "message_end",
    message: {
      role: "assistant",
      stopReason: "stop",
      content: [{ type: "text", text: "Stopped late\n\nDELEGATE_REASON: budget_exhausted\nDELEGATE_RESULT: BLOCKED" }],
    },
  };
  const descendantCode = `process.on("SIGTERM", () => {});
setTimeout(() => {
  process.stdout.write(JSON.stringify(${JSON.stringify(lateTerminal)}) + "\\n");
}, 300);
setTimeout(() => {
  process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "entry_appended", entry: { content: "SECRET-LATE" } }) + "\\n");
}, 700);`;
  const { status, attemptDir, progress } = await run(leaderExitScript(descendantCode), { graceMs: 2000 });
  // The BLOCKED terminal inside the window is honored as the decision...
  assert.equal(status.state, "blocked");
  assert.equal(status.delegateOutcome, "blocked");
  assert.equal(status.terminalReason, "budget_exhausted");
  assert.equal(status.reasonStatus, "accepted");
  assert.deepEqual(status.streamErrors, []);
  const report = await readFile(path.join(attemptDir, "report.md"), "utf8");
  assert.match(report, /DELEGATE_RESULT: BLOCKED/);
  // ...and the later records after the decision change nothing.
  const pids = await fixturePids(attemptDir);
  assert.ok(await isGone(pids.leader), "the exited leader must stay gone");
  assert.ok(await isGone(pids.descendant), "no descendant may survive the settled run");
  assert.ok(status.elapsedSeconds < 5, `settlement must stay bounded, got ${status.elapsedSeconds}s`);
  assert.doesNotMatch(JSON.stringify(status) + JSON.stringify(progress) + report, /SECRET-LATE/);
});

test("a natural close stays immediate and never waits the settlement window", async () => {
  // The leader answers the prompt and exits zero with no descendant, so the
  // close event settles at once: no settlement-window wait, and the parser
  // is drained and finalized on the natural path.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    setTimeout(() => process.exit(0), 20);
  }
});
`;
  const { status } = await run(script);
  assert.equal(status.state, "invalid_stream");
  assert.equal(status.exitCode, 0);
  assert.deepEqual(status.streamErrors, []);
  assert.ok(status.elapsedSeconds < 0.9, `natural close must settle at once, got ${status.elapsedSeconds}s`);
});

/** Shared body for progress-sink failure tests: supervisePi must reject with the exact original sink error after full cleanup. */
async function runSinkFailure(
  script: string,
  sinkError: Error,
  onProgress: (progress: DelegateProgress) => void,
  overrides: Partial<Parameters<typeof supervisePi>[0]> = {},
): Promise<{ attemptDir: string; root: string }> {
  const built = await fixture(script);
  const attemptDir = path.join(built.root, "attempt");
  await createPrivateDirectory(attemptDir);
  await assert.rejects(
    supervisePi({
      label: "test",
      role: "review-a",
      attempt: 1,
      cwd: built.root,
      artifactDir: attemptDir,
      promptPath: built.promptPath,
      route: ROUTE,
      piInvocation: built.invocation,
      runtimeResourceArgs: RUNTIME_RESOURCE_ARGS,
      verifyRuntimeResources: () => {},
      activityWarningMs: 200,
      activityIdleMs: 2300,
      progressWarningMs: 2400,
      progressStallMs: 2500,
      reportRecoveryIdleMs: 2300,
      maxOutputBytes: 1024 * 1024,
      graceMs: 100,
      onProgress,
      ...overrides,
    }),
    (error: unknown) => {
      assert.equal(error, sinkError, "supervisePi must reject with the original sink error");
      return true;
    },
  );
  return { attemptDir, root: built.root };
}

/** Reads the supervising stderr log and proves normal stderr cleanup finished. */
async function finishedStderr(attemptDir: string): Promise<string> {
  const stderrPath = path.join(attemptDir, "stderr.log");
  const permissions = await stat(stderrPath);
  assert.equal(permissions.mode & 0o777, 0o600, "stderr cleanup must end with the private chmod");
  return readFile(stderrPath, "utf8");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test("a sink throwing from RPC stdout activity rejects with the original error after cleanup", async () => {
  const sinkError = new Error("stdout sink failed PRIVATE");
  const deliveries: string[] = [];
  const { attemptDir, root } = await runSinkFailure(eventScript([missing()]), sinkError, (progress) => {
    deliveries.push(`${progress.lastEvent}:${progress.reportRecoveryReason ?? "-"}`);
    // Normal deliveries stay healthy; the forced emit from the recovery
    // nudge is supervisor-owned and driven by child stdout activity.
    if (progress.reportRecoveryReason !== undefined) throw sinkError;
  });
  assert.ok(
    deliveries.some((delivery) => delivery.endsWith("missing_report")),
    "the failure must fire from the stdout-driven recovery emit",
  );
  // The sink is never invoked again after its first failure.
  const callsAtRejection = deliveries.length;
  await sleep(300);
  assert.equal(deliveries.length, callsAtRejection, "the failed sink must never be invoked again");
  // Normal cleanup completed: the stderr artifact is flushed and private.
  await finishedStderr(attemptDir);
  // The child process group is dead.
  if (process.platform === "linux") {
    const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { pid: number });
    assert.ok(commands.length >= 1);
    assert.ok(await isGone(commands[0]!.pid), "the child must be terminated after the sink failure");
  }
});

test("a sink throwing from interval progress rejects with the original error after group termination", { skip: process.platform !== "linux" }, async () => {
  // The child never touches stdout, so every progress delivery originates
  // from the supervisor's interval ticker.
  const script = `
import { spawn } from "node:child_process";
process.stderr.write("CHILD=" + process.pid + "\\n");
const descendant = spawn("sleep", ["30"]);
descendant.on("spawn", () => process.stderr.write("DESCENDANT=" + descendant.pid + "\\n"));
setInterval(() => {}, 1000);
`;
  const sinkError = new Error("interval sink failed PRIVATE");
  const seen: string[] = [];
  const { attemptDir } = await runSinkFailure(script, sinkError, (progress) => {
    seen.push(progress.lastEvent);
    if (seen.length >= 2) throw sinkError;
  }, { activityWarningMs: 3000, activityIdleMs: 3400, progressWarningMs: 3450, progressStallMs: 3500, reportRecoveryIdleMs: 3400 });
  // The first interval delivery reached the healthy sink unchanged; the
  // second one threw.
  assert.equal(seen[0], "process_start", "a normal interval delivery must precede the failure");
  const callsAtRejection = seen.length;
  await sleep(300);
  assert.equal(seen.length, callsAtRejection, "the failed sink must never be invoked again");
  // Normal cleanup completed and the full process group is dead.
  const stderr = await finishedStderr(attemptDir);
  const childPid = Number(/CHILD=(\d+)/.exec(stderr)?.[1]);
  const descendantPid = Number(/DESCENDANT=(\d+)/.exec(stderr)?.[1]);
  assert.ok(Number.isSafeInteger(childPid));
  assert.ok(Number.isSafeInteger(descendantPid));
  assert.ok(await isGone(childPid), "the child must be terminated after the sink failure");
  assert.ok(await isGone(descendantPid), "the descendant must be terminated with the group");
});

test("partial trailing JSON fails a completed lifecycle closed", async () => {
  const { status } = await run(eventScript([completed()], { trailing: "{" }));
  assert.equal(status.state, "invalid_stream");
  assert.ok(status.streamErrors.includes("rpc_partial_record"));
});

test("recovery-round tool lifecycle events terminate as invalid_stream for all three event types", async () => {
  const round1 = [
    { type: "agent_start" },
    { type: "tool_execution_start", toolCallId: "r1", toolName: "read", args: { path: "PRIVATE" } },
    { type: "tool_execution_end", toolCallId: "r1", toolName: "read", result: { ok: true }, durationMs: 0 },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
  const recoveryToolEvents = [
    { type: "tool_execution_start", toolCallId: "r2", toolName: "bash", args: {} },
    { type: "tool_execution_update", toolCallId: "r2", toolName: "bash", partialResult: { n: 1 } },
    { type: "tool_execution_end", toolCallId: "r2", toolName: "bash", result: { ok: true } },
  ];
  for (const toolEvent of recoveryToolEvents) {
    const { status, root } = await run(eventScript([round1, [{ type: "agent_start" }, toolEvent]]));
    assert.equal(status.state, "invalid_stream", toolEvent.type);
    assert.ok(status.streamErrors.includes("tool_execution_in_recovery_round"), toolEvent.type);
    // The cumulative round-1 tool count and exactly one recovery prompt are
    // preserved; there is never a third round.
    assert.equal(status.toolExecutionCount, 1, toolEvent.type);
    assert.equal(status.reportNudgeCount, 1, toolEvent.type);
    assert.equal(status.reportRound, 2, toolEvent.type);
    const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
    assert.equal(commands.length, 2, toolEvent.type);
  }
});

test("oversized tool-call ids fail closed before buffering for all three lifecycle types", async () => {
  // Two valid tools (one id-backed, one anonymous) start at once; the
  // oversized-id event arrives later and produces only the fixed protocol
  // error, so it can never match, remove, or count either active tool and
  // never renews the valid-RPC clock on its way to invalid_stream.
  const earlyStarts = `process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolCallId: "valid", toolName: "bash", args: {} }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolName: "read", args: {} }) + "\\n");`;
  const cases: ReadonlyArray<[string, string, string, number]> = [
    [
      "start",
      "",
      `{ type: "tool_execution_start", toolCallId: "x".repeat(201), toolName: "bash", args: { path: "PRIVATE" } }`,
      0,
    ],
    [
      "update",
      earlyStarts,
      `{ type: "tool_execution_update", toolCallId: "valid" + "x".repeat(196), toolName: "bash", partialResult: { n: 1 } }`,
      2,
    ],
    [
      "end",
      earlyStarts,
      `{ type: "tool_execution_end", toolCallId: "v".repeat(201), toolName: "read", result: { ok: true } }`,
      2,
    ],
  ];
  for (const [label, early, oversizedEvent, activeTools] of cases) {
    const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    ${early}
    setTimeout(() => {
      process.stdout.write(JSON.stringify(${oversizedEvent}) + "\\n");
    }, 450);
  }
});
setInterval(() => {}, 1000);
`;
    const { status } = await run(script, {
      activityIdleMs: 2000,
      progressStallMs: 8000,
    });
    assert.equal(status.state, "invalid_stream", label);
    assert.ok(status.streamErrors.includes("rpc_tool_call_id_too_long"), `${label}: ${JSON.stringify(status.streamErrors)}`);
    assert.equal(status.activeToolCount, activeTools, label);
    assert.equal(status.toolExecutionCount, 0, label);
    assert.ok(
      status.rpcIdleSeconds >= 0.3,
      `${label}: rpc idle ${status.rpcIdleSeconds}s must include the pre-error gap`,
    );
    assert.doesNotMatch(JSON.stringify(status), /PRIVATE/);
  }
});

test("a pre-prompt oversized tool-call id reports only the fixed rpc error", async () => {
  // The oversized lifecycle event is written before the prompt response, so
  // the bound fires while the prompt is still pending: one fixed protocol
  // error, no buffering, and no renewal of RPC health.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ type: "tool_execution_end", toolCallId: ${JSON.stringify("y".repeat(201))} }) + "\\n");
  }
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, { activityIdleMs: 2000, progressStallMs: 8000 });
  assert.equal(status.state, "invalid_stream");
  assert.deepEqual(status.streamErrors, ["rpc_tool_call_id_too_long"]);
  assert.equal(status.sessionSeen, false);
  assert.equal(status.agentStartCount, 0);
});

test("recovery-round streamed toolcall events terminate as invalid_stream for all three subtypes", async () => {
  const round1 = [
    { type: "agent_start" },
    { type: "tool_execution_start", toolCallId: "r1", toolName: "read", args: { path: "PRIVATE" } },
    { type: "tool_execution_end", toolCallId: "r1", toolName: "read", result: { ok: true }, durationMs: 0 },
    { type: "agent_end", willRetry: false },
    { type: "agent_settled" },
  ];
  const recoveryToolcallEvents = [
    { type: "message_update", assistantMessageEvent: { type: "toolcall_start" } },
    { type: "message_update", assistantMessageEvent: { type: "toolcall_delta", delta: "{}" } },
    { type: "message_update", assistantMessageEvent: { type: "toolcall_end" } },
  ];
  for (const toolcallEvent of recoveryToolcallEvents) {
    const label = `${toolcallEvent.type}:${toolcallEvent.assistantMessageEvent.type}`;
    const { status, root } = await run(eventScript([round1, [{ type: "agent_start" }, toolcallEvent]]));
    assert.equal(status.state, "invalid_stream", label);
    assert.ok(status.streamErrors.includes("tool_execution_in_recovery_round"), label);
    // Streamed tool selection is reporting-only in round 2: the cumulative
    // round-1 tool count, exactly one recovery prompt, and no third round.
    assert.equal(status.toolExecutionCount, 1, label);
    assert.equal(status.reportNudgeCount, 1, label);
    assert.equal(status.reportRound, 2, label);
    const commands = (await readFile(path.join(root, "commands.jsonl"), "utf8")).trim().split("\n");
    assert.equal(commands.length, 2, label);
  }
});

test("seeded tool names surface only as the fixed unknown label through status and progress", async () => {
  const seeded = "/home/gc/SECRET-PATH-9f2a";
  // The seeded tool starts late and then stays silent, so the interval
  // progress callbacks observe it live and the run ends on the tool-idle
  // lease with the sanitized name on every surface.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    setTimeout(() => {
      process.stdout.write(JSON.stringify({ type: "tool_execution_start", toolCallId: "1", toolName: ${JSON.stringify(seeded)}, args: { path: "PRIVATE" } }) + "\\n");
    }, 1100);
  }
});
setInterval(() => {}, 1000);
`;
  const { status, progress } = await run(script, {
    activityWarningMs: 100,
    activityIdleMs: 2500,
    progressWarningMs: 3000,
    progressStallMs: 6000,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "active_tool_idle");
  assert.equal(status.activeToolName, "unknown");
  assert.equal(status.lastEvent, "tool_execution_start");
  assert.equal(status.lastEventDetail, "unknown");
  const toolProgress = progress.filter((item) => item.lastEvent === "tool_execution_start");
  assert.ok(toolProgress.length > 0);
  assert.ok(toolProgress.every((item) => item.lastEventDetail === "unknown" && item.activeToolName === "unknown"));
  assert.doesNotMatch(JSON.stringify(status), /SECRET|PRIVATE|home\/gc/);
  assert.doesNotMatch(JSON.stringify(progress), /SECRET|PRIVATE|home\/gc/);
});

/** Child that answers round 1 validly, then emits one bad record after a delay. */
function delayedBadRecordScript(delayMs: number, badWriter: string): string {
  return `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    setTimeout(() => { ${badWriter} }, ${delayMs});
  }
});
setInterval(() => {}, 1000);
`;
}

test("protocol errors never renew the valid-RPC clock on their way to invalid_stream", async () => {
  const cases: ReadonlyArray<[string, string, string]> = [
    ["malformed", "rpc_malformed_json", `process.stdout.write("{not json\\n");`],
    ["duplicate response", "rpc_duplicate_response", `process.stdout.write(JSON.stringify({ id: "prompt-1", type: "response", command: "prompt", success: true }) + "\\n");`],
    ["unknown response", "rpc_unknown_response", `process.stdout.write(JSON.stringify({ id: "prompt-9", type: "response", command: "prompt", success: true }) + "\\n");`],
    [
      "oversized line",
      "rpc_line_too_large",
      `process.stdout.write("x".repeat(8 * 1024 * 1024 + 64));`,
    ],
  ];
  for (const [label, error, writer] of cases) {
    const { status } = await run(delayedBadRecordScript(450, writer), {
      activityIdleMs: 2000,
      progressStallMs: 8000,
      maxOutputBytes: 64 * 1024 * 1024,
    });
    assert.equal(status.state, "invalid_stream", label);
    assert.ok(status.streamErrors.includes(error), `${label}: ${JSON.stringify(status.streamErrors)}`);
    // The last valid record is the pre-gap response/event pair: the RPC idle
    // age must reflect that old renewal, proving the bad record itself did
    // not move the valid-RPC clock before termination.
    assert.ok(
      status.rpcIdleSeconds >= 0.3,
      `${label}: rpc idle ${status.rpcIdleSeconds}s must include the pre-error gap`,
    );
  }
});

/** Child that answers round 1 validly, optionally cancels one valid dialog, then emits one malformed dialog after a delay. */
function delayedDialogScript(delayMs: number, badWriter: string, earlyDialogMethod?: string): string {
  return `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    ${earlyDialogMethod ? `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-1", method: ${JSON.stringify(earlyDialogMethod)} }) + "\\n");` : ""}
    setTimeout(() => { ${badWriter} }, ${delayMs});
  }
});
setInterval(() => {}, 1000);
`;
}

test("delayed malformed extension UI dialogs fail closed with the exact rpc error and preserved RPC idle age", async () => {
  const cases: ReadonlyArray<[string, string, string, string | undefined]> = [
    ["missing dialog id", "rpc_malformed_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", method: "confirm" }) + "\\n");`, undefined],
    ["empty dialog id", "rpc_malformed_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "", method: "select" }) + "\\n");`, undefined],
    ["oversized dialog id", "rpc_malformed_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: ${JSON.stringify("x".repeat(201))}, method: "input" }) + "\\n");`, undefined],
    ["missing method", "rpc_malformed_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-1" }) + "\\n");`, undefined],
    ["oversized method", "rpc_malformed_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-1", method: ${JSON.stringify("m".repeat(81))} }) + "\\n");`, undefined],
    ["duplicate dialog id", "rpc_duplicate_ui_request", `process.stdout.write(JSON.stringify({ type: "extension_ui_request", id: "ui-1", method: "editor" }) + "\\n");`, "editor"],
  ];
  for (const [label, error, writer, earlyDialogMethod] of cases) {
    const { status } = await run(delayedDialogScript(450, writer, earlyDialogMethod), {
      activityIdleMs: 2000,
      progressStallMs: 8000,
    });
    assert.equal(status.state, "invalid_stream", label);
    assert.ok(status.streamErrors.includes(error), `${label}: ${JSON.stringify(status.streamErrors)}`);
    // The malformed dialog never renews the valid-RPC clock: the idle age
    // still spans the full pre-error gap back to the last valid record.
    assert.ok(
      status.rpcIdleSeconds >= 0.3,
      `${label}: rpc idle ${status.rpcIdleSeconds}s must include the pre-error gap`,
    );
  }
});

test("valid prompt responses and events still renew the valid-RPC clock once each", async () => {
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
    setTimeout(() => {
      for (const event of ${JSON.stringify(completed().slice(1))}) process.stdout.write(JSON.stringify(event) + "\\n");
    }, 450);
  }
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityIdleMs: 2000,
    progressStallMs: 8000,
  });
  assert.equal(status.state, "completed");
  // The final events after the gap renewed the clock, so the reported RPC
  // idle age covers only the short settlement tail, not the 450 ms gap.
  assert.ok(status.rpcIdleSeconds < 0.3, `rpc idle ${status.rpcIdleSeconds}s must reflect the last valid event`);
});

test("a SIGTERM-resistant group uses a separate bounded cleanup deadline", { skip: process.platform !== "linux" }, async () => {
  // The leader and descendant trap SIGTERM. Productive work stops at its own
  // progress lease, then the separate cleanup allowance proves the group dead.
  const script = `
import { spawn } from "node:child_process";
process.on("SIGTERM", () => {});
const descendant = spawn(process.execPath, ["-e", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);"]);
descendant.on("spawn", () => process.stderr.write("DESCENDANT=" + descendant.pid + "\\n"));
process.stderr.write("CHILD=" + process.pid + "\\n");
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const i = buffer.indexOf("\\n"); const command = JSON.parse(buffer.slice(0, i)); buffer = buffer.slice(i + 1);
    process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  }
});
setInterval(() => {}, 1000);
`;
  let attemptDir: string | undefined;
  try {
    const outcome = await run(script, {
      activityWarningMs: 3000,
      activityIdleMs: 5000,
      progressWarningMs: 300,
      progressStallMs: 400,
      reportRecoveryIdleMs: 5000,
      graceMs: 250,
      cleanupTimeoutMs: 1000,
    });
    attemptDir = outcome.attemptDir;
    assert.equal(outcome.status.state, "stalled");
    assert.equal(outcome.status.stallCause, "progress_stagnation");
    assert.ok(
      outcome.status.elapsedSeconds < 1.4,
      `work plus separate cleanup must stay bounded, got ${outcome.status.elapsedSeconds}s`,
    );
    assert.ok(outcome.status.elapsedSeconds >= 0.35, "the progress lease must run first");
    assert.equal(outcome.status.deadlineCause, "idle_deadline");
    const stderr = await readFile(path.join(outcome.attemptDir, "stderr.log"), "utf8");
    const childPid = Number(/CHILD=(\d+)/.exec(stderr)?.[1]);
    const descendantPid = Number(/DESCENDANT=(\d+)/.exec(stderr)?.[1]);
    assert.ok(Number.isSafeInteger(childPid));
    assert.ok(Number.isSafeInteger(descendantPid));
    assert.ok(await isGone(childPid), "the SIGTERM-resistant leader must be dead");
    assert.ok(await isGone(descendantPid), "the SIGTERM-resistant descendant must be dead with the group");
  } finally {
    // Safety net: a failing assertion must never leak a fixture process.
    if (attemptDir !== undefined) {
      const stderr = await readFile(path.join(attemptDir, "stderr.log"), "utf8").catch(() => "");
      for (const pid of [/CHILD=(\d+)/, /DESCENDANT=(\d+)/].map((pattern) => Number(pattern.exec(stderr)?.[1]))) {
        if (Number.isSafeInteger(pid) && pid > 0) {
          for (const target of [pid, -pid]) {
            try {
              process.kill(target, "SIGKILL");
            } catch {
              // Already dead or already reaped.
            }
          }
        }
      }
    }
  }
});

/** Deterministic fake-clock probes: every delay advances the clock, so bounded loops finish instantly. */
function fakeClockProbes(options: {
  readonly groupExists: () => boolean;
  readonly processIsRunning?: () => boolean;
  readonly waitForClose?: (timeoutMs: number) => Promise<boolean>;
  readonly signals?: string[];
}): { readonly probes: TerminationProbes; readonly clock: () => number } {
  let clock = 0;
  return {
    clock: () => clock,
    probes: {
      now: () => clock,
      delay: async (ms) => {
        clock += ms;
      },
      processIsRunning: options.processIsRunning ?? (() => false),
      groupExists: options.groupExists,
      signalGroup: (name) => {
        options.signals?.push(name);
      },
      waitForClose: options.waitForClose ?? (async () => true),
    },
  };
}

test("termination reports persistent liveness when the group survives SIGKILL", async () => {
  const signals: string[] = [];
  const { probes } = fakeClockProbes({ groupExists: () => true, signals });
  const outcome = await terminateProcessGroupWith(200, 3200, probes);
  // The graceful window and the full verification floor both elapsed, the
  // group still exists, and no close proof can rescue the result.
  assert.deepEqual(outcome, { ok: false, reason: "group_alive" });
  assert.deepEqual(signals, ["SIGTERM", "SIGKILL"]);
});

test("termination clamps every wait to the cleanup deadline", async () => {
  const signals: string[] = [];
  const { probes, clock } = fakeClockProbes({ groupExists: () => true, processIsRunning: () => true, signals });
  const outcome = await terminateProcessGroupWith(200, 50, probes);
  assert.deepEqual(outcome, { ok: false, reason: "group_alive" });
  assert.deepEqual(signals, ["SIGTERM", "SIGKILL"]);
  assert.ok(clock() <= 50, `no wait may extend past the cleanup deadline, fake clock reached ${clock()}`);
});

test("termination succeeds when the group disappears hundreds of milliseconds after SIGKILL", async () => {
  let clock = 0;
  let killedAt: number | undefined;
  const probes: TerminationProbes = {
    now: () => clock,
    delay: async (ms) => { clock += ms; },
    processIsRunning: () => false,
    groupExists: () => killedAt === undefined || clock - killedAt < 350,
    signalGroup: (signal) => {
      if (signal === "SIGKILL") killedAt = clock;
    },
    waitForClose: async () => true,
  };
  const outcome = await terminateProcessGroupWith(100, 3200, probes);
  assert.deepEqual(outcome, { ok: true });
  assert.ok(clock >= 450 && clock < 3200, `group proof should take hundreds of milliseconds, got ${clock}`);
});

test("termination reports an unconfirmed close when the leader never closes", async () => {
  const signals: string[] = [];
  const { probes } = fakeClockProbes({
    groupExists: () => false,
    processIsRunning: () => true,
    waitForClose: async () => false,
    signals,
  });
  const outcome = await terminateProcessGroupWith(200, 3200, probes);
  // The group is gone, but the bounded close wait timed out and the leader
  // was never provably gone, so the close proof stays negative.
  assert.deepEqual(outcome, { ok: false, reason: "close_unconfirmed" });
  assert.deepEqual(signals, []);
});

test("termination resolves positively only on close plus a final dead-group probe", async () => {
  const positive = (closeSeen: boolean, running: boolean): TerminationProbes => ({
    now: () => 0,
    delay: async () => {},
    processIsRunning: () => running,
    groupExists: () => false,
    signalGroup: () => {},
    waitForClose: async () => closeSeen,
  });
  // The close event fired and the final group probe is false.
  assert.deepEqual(await terminateProcessGroupWith(200, 3200, positive(true, false)), { ok: true });
  // The close wait timed out but the leader's exit was recorded, so the leader is provably gone.
  assert.deepEqual(await terminateProcessGroupWith(200, 3200, positive(false, false)), { ok: true });
  // A group that died at entry still needs the leader's close or recorded exit.
  assert.deepEqual(await terminateProcessGroupWith(200, 3200, positive(true, true)), { ok: true });
});

test("a cleanup failure after termination records the sanitized terminal cleanup_failed state", async () => {
  const originalBuild = terminationProbes.build;
  try {
    terminationProbes.build = (child) => {
      const real = originalBuild(child);
      // The group always reports alive, even after SIGKILL: the real signals
      // still fire so the child dies, while the liveness proof stays negative.
      return { ...real, groupExists: () => true };
    };
    const { status, progress, attemptDir } = await run(eventScript([[{ type: "agent_start" }]]), {
      activityWarningMs: 5000,
      activityIdleMs: 9000,
      progressWarningMs: 300,
      progressStallMs: 400,
      reportRecoveryIdleMs: 9000,
    });
    assert.equal(status.state, "cleanup_failed");
    assert.equal(status.reportPresent, false);
    assert.equal(status.cleanupFailureReason, "group_alive");
    assert.doesNotMatch(JSON.stringify(status), /SIGKILL|SIGTERM|pid/i);
    // Full cleanup still completed and the final progress carries the terminal state.
    const stderrStat = await stat(path.join(attemptDir, "stderr.log"));
    assert.equal(stderrStat.mode & 0o777, 0o600);
    const persisted = JSON.parse(await readFile(path.join(attemptDir, "status.json"), "utf8")) as { state: string };
    assert.equal(persisted.state, "cleanup_failed");
    assert.equal(progress.at(-1)?.state, "cleanup_failed");
  } finally {
    terminationProbes.build = originalBuild;
  }
});

test("a missing leader close proof propagates close_unconfirmed", async () => {
  const originalBuild = terminationProbes.build;
  try {
    terminationProbes.build = (child) => {
      const real = originalBuild(child);
      let probed = false;
      return {
        ...real,
        groupExists: () => {
          if (!probed) {
            probed = true;
            return true;
          }
          return false;
        },
        processIsRunning: () => true,
        waitForClose: async () => false,
      };
    };
    const { status } = await run(eventScript([[{ type: "agent_start" }]]), {
      activityWarningMs: 1000,
      activityIdleMs: 2000,
      progressWarningMs: 150,
      progressStallMs: 200,
      reportRecoveryIdleMs: 2000,
      cleanupTimeoutMs: 1000,
    });
    assert.equal(status.state, "cleanup_failed");
    assert.equal(status.cleanupFailureReason, "close_unconfirmed");
  } finally {
    terminationProbes.build = originalBuild;
  }
});

test("production liveness defaults are the approved 15-minute warning and 45-minute stall", () => {
  // Pure reducer tests inject thresholds; this pins the shipped defaults so
  // they cannot drift while liveness.test.ts keeps using injected values.
  assert.equal(DEFAULT_PROGRESS_WARNING_MS, 15 * 60 * 1000);
  assert.equal(DEFAULT_PROGRESS_STALL_MS, 45 * 60 * 1000);
});

test("supervisor source contains no total-work deadline timer or budget", async () => {
  // The one-shot wall-deadline timer was removed with the productive-work
  // ceiling; the interval ticker plus the pure liveness reducer are the only
  // wall-clock authority, and total elapsed time is never a stop condition.
  const source = await readFile(new URL("../supervisor.ts", import.meta.url), "utf8");
  for (const forbidden of [
    "DEFAULT_WORK_TIMEOUT_MS",
    "workDeadline",
    "workBudgetSeconds",
    "remainingWorkSecondsAtAttemptStart",
    "timed_out",
  ]) {
    assert.ok(!source.includes(forbidden), `supervisor.ts must not contain "${forbidden}"`);
  }
  assert.match(source, /setInterval\(/);
});

/** Fixed snapshot fixture for the pure maximum-gap combination seam. */
function gapSnapshot(completed: number, lastStructural: number): Parameters<typeof observableProgressGapMs>[0] {
  return {
    phase: "tool",
    lastEvent: "tool_execution_end",
    lastEventAt: "2026-01-01T00:00:00.000Z",
    lastValidRpcMonotonic: 0,
    lastActivityMonotonic: 0,
    lastStructuralProgressMonotonic: lastStructural,
    maxCompletedProgressGapMs: completed,
    activityEventCount: 0,
    structuralProgressCount: 1,
    duplicateCheckpointCount: 0,
    duplicateCheckpointsSinceNovel: 0,
    activityWarningCount: 0,
    progressWarningCount: 0,
    sessionSeen: true,
    agentRunning: false,
    agentStartCount: 1,
    agentEndCount: 1,
    agentEndSeen: true,
    agentSettledSeen: true,
    toolExecutionCount: 1,
    activeToolCount: 0,
    routeUnavailableSeen: false,
    reportRound: 1,
    errors: [],
  };
}

test("observable gap combines the completed maximum and the open interval from one now", () => {
  // The open interval exceeds the completed maximum: the open interval wins.
  assert.equal(observableProgressGapMs(gapSnapshot(100, 1000), 1500), 500);
  // An earlier completed interval stays the maximum when the open interval is shorter.
  assert.equal(observableProgressGapMs(gapSnapshot(900, 1000), 1200), 900);
  // A negative anomalous delta clamps the open interval to zero instead of
  // shrinking the completed maximum; a zero completed maximum stays zero.
  assert.equal(observableProgressGapMs(gapSnapshot(400, 1000), 800), 400);
  assert.equal(observableProgressGapMs(gapSnapshot(0, 1000), 400), 0);
  assert.equal(observableProgressGapMs(gapSnapshot(0, 400), 1000), 600);
});

test("progress-stall settlement includes the final open interval in the maximum", async () => {
  // The child accepts, starts, emits one novel message, then goes silent:
  // the stall boundary itself must appear in the recorded maximum.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "only checkpoint" }] } }) + "\\n");
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 200,
    activityIdleMs: 4000,
    progressWarningMs: 250,
    progressStallMs: 450,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "stalled");
  assert.equal(status.stallCause, "progress_stagnation");
  // The final open interval at settlement is the stalled gap itself, so the
  // maximum is at least the stall boundary and at least the recorded idle age.
  assert.ok(status.maxProgressIdleSeconds >= 0.4, `max must include the stall gap, got ${status.maxProgressIdleSeconds}s`);
  assert.ok(status.maxProgressIdleSeconds >= status.progressIdleSeconds - 0.05);
});

test("an earlier completed interval stays the maximum when the settlement age is smaller", async () => {
  // A 300 ms initial gap is closed by the first checkpoint; frequent novel
  // messages then renew every 60 ms, so settlement idles stay far below it.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  setTimeout(() => {
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "step " + count }] } }) + "\\n");
      if (count < 8) return;
      clearInterval(timer);
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Final report\\n\\nDELEGATE_RESULT: COMPLETED" }] } }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    }, 60);
  }, 300);
});
setInterval(() => {}, 1000);
`;
  const { status, progress } = await run(script, {
    activityWarningMs: 200,
    activityIdleMs: 800,
    progressWarningMs: 1500,
    progressStallMs: 4000,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "completed");
  assert.ok(status.maxProgressIdleSeconds >= 0.3, `the earlier gap must survive, got ${status.maxProgressIdleSeconds}s`);
  assert.ok(status.progressIdleSeconds < 0.2, `settlement idle must stay small, got ${status.progressIdleSeconds}s`);
  assert.ok(status.maxProgressIdleSeconds > status.progressIdleSeconds);
  assert.ok(progress.every((item) => item.maxProgressIdleSeconds === undefined
    || (item.maxProgressIdleSeconds >= item.progressIdleSeconds! - 0.05)));
});

test("a progress warning neither resets nor inflates the maximum", async () => {
  // The child stays structurally silent long enough for the warning while
  // activity keeps renewing (the activity warning holds precedence while
  // active), then checkpoints: the warning must not close, restart, or
  // inflate the open interval.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  let updates = 0;
  const activity = setInterval(() => {
    updates += 1;
    process.stdout.write(JSON.stringify({ type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "x" + updates } }) + "\\n");
  }, 50);
  setTimeout(() => {
    clearInterval(activity);
    process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "post-warning checkpoint" }] } }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Final report\\n\\nDELEGATE_RESULT: COMPLETED" }] } }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
    process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
  }, 500);
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 200,
    activityIdleMs: 2000,
    progressWarningMs: 250,
    progressStallMs: 4000,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "completed");
  assert.equal(status.progressWarningCount, 1);
  // The pre-warning open interval is closed by the post-warning checkpoint
  // as one uninterrupted gap: the maximum covers it without inflation.
  assert.ok(status.maxProgressIdleSeconds >= 0.4, `warning must not reset the gap, got ${status.maxProgressIdleSeconds}s`);
  assert.ok(status.maxProgressIdleSeconds < 1.5, `warning must not inflate the gap, got ${status.maxProgressIdleSeconds}s`);
  // The warning renewed no structural checkpoint: prompt acceptance, one
  // work checkpoint, the final message, agent end, and settlement.
  assert.equal(status.structuralProgressCount, 5);
});

test("a novel checkpoint resets current idle but preserves the recorded maximum", async () => {
  // The parent rounds to tenths. Keep the child delay clear of the 350 ms
  // rounding boundary even if the parent reads the first event a little late.
  const script = `
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  if (!buffer.includes("\\n")) return;
  const command = JSON.parse(buffer.slice(0, buffer.indexOf("\\n")));
  process.stdout.write(JSON.stringify({ id: command.id, type: "response", command: "prompt", success: true }) + "\\n");
  process.stdout.write(JSON.stringify({ type: "agent_start" }) + "\\n");
  setTimeout(() => {
    process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "long-gap checkpoint" }] } }) + "\\n");
    setTimeout(() => {
      process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Final report\\n\\nDELEGATE_RESULT: COMPLETED" }] } }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_end", willRetry: false }) + "\\n");
      process.stdout.write(JSON.stringify({ type: "agent_settled" }) + "\\n");
    }, 60);
  }, 450);
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 200,
    activityIdleMs: 800,
    progressWarningMs: 1500,
    progressStallMs: 4000,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "completed");
  assert.ok(status.maxProgressIdleSeconds >= 0.35, `the closed gap must stay, got ${status.maxProgressIdleSeconds}s`);
  assert.ok(status.progressIdleSeconds < 0.2, `current idle must reset, got ${status.progressIdleSeconds}s`);
});

test("report recovery preserves the round-1 maximum and measures the cross-recovery interval", async () => {
  // Round 1 works with a 300 ms gap, settles without a report; the accepted
  // recovery prompt closes the cross-recovery interval, and round 2 completes.
  const script = `
let buffer = "";
let round = 0;
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  while (buffer.includes("\\n")) {
    const index = buffer.indexOf("\\n");
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const command = JSON.parse(line);
    if (command.type !== "prompt") continue;
    round += 1;
    const emit = (event) => process.stdout.write(JSON.stringify(event) + "\\n");
    emit({ id: command.id, type: "response", command: "prompt", success: true });
    emit({ type: "agent_start" });
    if (round === 1) {
      setTimeout(() => {
        emit({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "round one work" }] } });
        emit({ type: "agent_end", willRetry: false });
        emit({ type: "agent_settled" });
      }, 300);
      continue;
    }
    emit({ type: "message_end", message: { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "Recovered.\\n\\nDELEGATE_RESULT: COMPLETED" }] } });
    emit({ type: "agent_end", willRetry: false });
    emit({ type: "agent_settled" });
  }
});
setInterval(() => {}, 1000);
`;
  const { status } = await run(script, {
    activityWarningMs: 200,
    activityIdleMs: 800,
    progressWarningMs: 1500,
    progressStallMs: 4000,
    reportRecoveryIdleMs: 800,
    cleanupTimeoutMs: 1000,
  });
  assert.equal(status.state, "completed");
  assert.equal(status.reportRound, 2);
  assert.ok(status.reportRecoveryAccepted);
  // The round-1 gap survives recovery, and the cross-recovery interval is
  // measured through the recovery prompt acceptance.
  assert.ok(status.maxProgressIdleSeconds >= 0.3, `round-1 gap must survive recovery, got ${status.maxProgressIdleSeconds}s`);
  assert.ok(Number.isFinite(status.maxProgressIdleSeconds) && status.maxProgressIdleSeconds >= 0);
});

test("every supervised terminal state records finite non-negative maximum telemetry", async () => {
  const cases: { name: string; script: string; overrides: Partial<Parameters<typeof supervisePi>[0]>; expected: string }[] = [
    {
      name: "completed",
      script: eventScript([completed()]),
      overrides: {},
      expected: "completed",
    },
    {
      name: "interrupted",
      script: eventScript([[{ type: "agent_start" }]]),
      overrides: {
        signal: (() => {
          const controller = new AbortController();
          setTimeout(() => controller.abort(), 60);
          return controller.signal;
        })(),
        activityIdleMs: 1000,
      },
      expected: "interrupted",
    },
    {
      name: "output_limit",
      script: eventScript([completed(`${"x".repeat(600)} invalid`), missing()]),
      overrides: { maxOutputBytes: 1400 },
      expected: "output_limit",
    },
    {
      name: "invalid_stream",
      script: eventScript([completed()], { trailing: "{malformed" }),
      overrides: {},
      expected: "invalid_stream",
    },
    {
      name: "operational fallback state (provider_failed)",
      script: eventScript([[
        { type: "agent_start" },
        { type: "message_update", assistantMessageEvent: { type: "error", errorMessage: "503 Service unavailable" } },
        { type: "agent_end", willRetry: false },
        { type: "agent_settled" },
      ]]),
      overrides: {},
      expected: "provider_failed",
    },
  ];
  for (const testCase of cases) {
    const { status } = await run(testCase.script, testCase.overrides);
    assert.equal(status.state, testCase.expected, testCase.name);
    assert.ok(
      Number.isFinite(status.maxProgressIdleSeconds) && status.maxProgressIdleSeconds >= 0,
      `${testCase.name}: maximum must be finite non-negative, got ${status.maxProgressIdleSeconds}`,
    );
    assert.ok(
      status.maxProgressIdleSeconds >= status.progressIdleSeconds - 0.05,
      `${testCase.name}: maximum must cover the settlement idle age`,
    );
  }
});
