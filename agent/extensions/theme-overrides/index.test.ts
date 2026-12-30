import assert from "node:assert/strict"
import { after, afterEach, beforeEach, describe, mock, test } from "node:test"
import childProcess from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { registerHooks, syncBuiltinESMExports } from "node:module"
import os from "node:os"
import { join } from "node:path"
import type { ExecResult, ExtensionAPI, ExtensionCommandContext, ExtensionContext } from "@earendil-works/pi-coding-agent"

const originalAgentDir = process.env.PI_CODING_AGENT_DIR
const testAgentDir = mkdtempSync(join(os.tmpdir(), "theme-overrides-"))
process.env.PI_CODING_AGENT_DIR = testAgentDir
writeFileSync(join(testAgentDir, "settings.json"), JSON.stringify({ theme: "dark" }))
// Only the agent-directory lookup is needed from Pi. Keep all theme files in the fixture.
const sdk = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier !== "@earendil-works/pi-coding-agent") return nextResolve(specifier, context)
    return {
      shortCircuit: true,
      url: "data:text/javascript,export const getAgentDir = () => process.env.PI_CODING_AGENT_DIR",
    }
  },
})

const [{ applyOverride }, { default: themeOverridesExtension }, { hasExplicitUseTheme }] = await Promise.all([
  import("./apply-override.ts"),
  import("./manual.ts"),
  import("./theme-state.ts"),
])

sdk.deregister()

after(() => {
  if (originalAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR
  else process.env.PI_CODING_AGENT_DIR = originalAgentDir
  rmSync(testAgentDir, { force: true, recursive: true })
})

beforeEach(() => {
  mock.method(os, "platform", () => "linux")
  mock.method(os, "release", () => "6.6.0-microsoft-standard-WSL2")
  syncBuiltinESMExports()
})

afterEach(() => {
  mock.reset()
  syncBuiltinESMExports()
})

type Command = Parameters<ExtensionAPI["registerCommand"]>[1]

type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function validLightResult(): ExecResult {
  return {
    stdout: "AppsUseLightTheme REG_DWORD 0x1\nuint32 2\n",
    stderr: "",
    code: 0,
    killed: false,
    truncated: false,
  }
}

function makeContext(options?: {
  mode?: ExtensionContext["mode"]
  theme?: { name: string; sourcePath?: string }
  getTheme?: () => unknown
  notify?: (message: string, level: string) => void
  setTheme?: (theme: unknown) => void
}): ExtensionCommandContext {
  const ui = {
    theme: options?.theme ?? { name: "dark", sourcePath: undefined },
    getTheme: options?.getTheme ?? (() => ({ name: "light", sourcePath: undefined })),
    notify: options?.notify ?? (() => undefined),
    setTheme: options?.setTheme ?? (() => ({ success: true })),
  }

  return {
    mode: options?.mode ?? "tui",
    ui,
  } as unknown as ExtensionCommandContext
}

function makePi() {
  const commands = new Map<string, Command>()
  const registerCommand = mock.fn((name: string, command: Command) => {
    commands.set(name, command)
  })
  const on = mock.fn(() => undefined)
  const exec = mock.fn(async (_command: string, _args: string[], _options?: { signal?: AbortSignal; timeout?: number }) =>
    validLightResult(),
  )
  const pi = { registerCommand, on, exec } as unknown as ExtensionAPI
  return { pi, commands, registerCommand, on, exec }
}

describe("/theme-sync", () => {
  test("only registers the command, without startup hooks or background work", async () => {
    const { pi, commands, registerCommand, on, exec } = makePi()
    const runOverride = mock.fn(async () => undefined)
    const interval = mock.method(globalThis, "setInterval")
    const timeout = mock.method(globalThis, "setTimeout")
    const spawn = mock.method(childProcess, "spawn")
    syncBuiltinESMExports()

    themeOverridesExtension(pi, runOverride)
    await Promise.resolve()

    assert.equal(registerCommand.mock.callCount(), 1)
    assert.deepEqual([...commands.keys()], ["theme-sync"])
    assert.ok(commands.get("theme-sync")?.description?.includes("once"))
    assert.equal(on.mock.callCount(), 0)
    assert.equal(runOverride.mock.callCount(), 0)
    assert.equal(exec.mock.callCount(), 0)
    assert.equal(interval.mock.callCount(), 0)
    assert.equal(timeout.mock.callCount(), 0)
    assert.equal(spawn.mock.callCount(), 0)
  })

  test("awaits one WSL registry probe and applies the runtime theme without writing settings", async () => {
    const { pi, commands, exec } = makePi()
    const result = deferred<ReturnType<typeof validLightResult>>()
    exec.mock.mockImplementation(() => result.promise)
    const selectedTheme = { name: "light", sourcePath: join(testAgentDir, "themes", "light.json") }
    const setTheme = mock.fn(() => ({ success: true }))
    const ctx = makeContext({ getTheme: () => selectedTheme, setTheme })
    const settingsPath = join(testAgentDir, "settings.json")
    const before = { bytes: readFileSync(settingsPath), stat: statSync(settingsPath) }
    const interval = mock.method(globalThis, "setInterval")
    const timeout = mock.method(globalThis, "setTimeout")
    const spawn = mock.method(childProcess, "spawn")
    syncBuiltinESMExports()
    themeOverridesExtension(pi)
    let completed = false

    const syncing = commands
      .get("theme-sync")!
      .handler("", ctx)
      .then(() => {
        completed = true
      })
    await Promise.resolve()
    assert.equal(completed, false)
    assert.equal(setTheme.mock.callCount(), 0)
    assert.equal(exec.mock.callCount(), 1)
    const [command, args, options] = exec.mock.calls[0]!.arguments
    assert.match(command, /(^|\/)reg\.exe$/i)
    assert.deepEqual(args, [
      "Query",
      "HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
      "/v",
      "AppsUseLightTheme",
    ])
    assert.equal(options?.timeout, 1_500)
    assert.equal(options?.signal?.aborted, false)

    result.resolve(validLightResult())
    await syncing

    assert.equal(completed, true)
    assert.equal(exec.mock.callCount(), 1)
    assert.equal(setTheme.mock.callCount(), 1)
    assert.deepEqual(
      setTheme.mock.calls.map((call) => call.arguments),
      [[selectedTheme]],
    )
    assert.equal(interval.mock.callCount(), 0)
    assert.equal(timeout.mock.callCount(), 0)
    assert.equal(spawn.mock.callCount(), 0)
    assert.deepEqual(readFileSync(settingsPath), before.bytes)
    const after = statSync(settingsPath)
    assert.equal(after.mtimeMs, before.stat.mtimeMs)
    assert.equal(after.mode, before.stat.mode)
    assert.equal(after.ino, before.stat.ino)
  })

  for (const mode of ["rpc", "json", "print"] as const) {
    test(`does nothing in ${mode} mode`, async () => {
      const { pi, commands, exec } = makePi()
      const runOverride = mock.fn(async () => undefined)
      const notify = mock.fn(() => undefined)
      themeOverridesExtension(pi, runOverride)

      await commands.get("theme-sync")!.handler("", makeContext({ mode, notify }))

      assert.equal(runOverride.mock.callCount(), 0)
      assert.equal(exec.mock.callCount(), 0)
      assert.equal(notify.mock.callCount(), 0)
    })
  }

  test("leaves the theme alone when detection fails, without retrying", async () => {
    const { pi, commands, exec } = makePi()
    exec.mock.mockImplementation(async () => {
      throw new Error("registry unavailable")
    })
    const setTheme = mock.fn(() => ({ success: true }))
    const notify = mock.fn(() => undefined)
    const interval = mock.method(globalThis, "setInterval")
    const timeout = mock.method(globalThis, "setTimeout")
    themeOverridesExtension(pi)

    await commands.get("theme-sync")!.handler("", makeContext({ setTheme, notify }))

    assert.equal(exec.mock.callCount(), 1)
    assert.equal(setTheme.mock.callCount(), 0)
    assert.equal(notify.mock.callCount(), 0)
    assert.equal(interval.mock.callCount(), 0)
    assert.equal(timeout.mock.callCount(), 0)
  })

  test("contains and reports a failure on each manual invocation", async () => {
    const { pi, commands } = makePi()
    const notify = mock.fn(() => undefined)
    const runOverride = mock.fn(async () => {
      throw new Error("missing theme")
    })
    themeOverridesExtension(pi, runOverride)
    const ctx = makeContext({ notify })

    assert.equal(await commands.get("theme-sync")!.handler("", ctx), undefined)
    assert.equal(runOverride.mock.callCount(), 1)
    assert.equal(notify.mock.callCount(), 1)
    assert.deepEqual(
      notify.mock.calls.map((call) => call.arguments),
      [["Theme sync failed: missing theme", "warning"]],
    )

    assert.equal(await commands.get("theme-sync")!.handler("", ctx), undefined)
    assert.equal(runOverride.mock.callCount(), 2)
    assert.equal(notify.mock.callCount(), 2)
  })

  test("contains notification failures instead of rejecting the command", async () => {
    const { pi, commands } = makePi()
    const warning = mock.method(console, "warn", () => undefined)
    const error = new Error("missing theme")
    const notificationError = new Error("notification failed")
    const ctx = makeContext({
      notify: () => {
        throw notificationError
      },
    })
    themeOverridesExtension(pi, async () => {
      throw error
    })

    assert.equal(await commands.get("theme-sync")!.handler("", ctx), undefined)

    assert.equal(warning.mock.callCount(), 1)
    assert.deepEqual(
      warning.mock.calls.map((call) => call.arguments),
      [["[theme-overrides] failed to report theme sync error", error, notificationError]],
    )
  })
})

describe("applyOverride", () => {
  test("backs off for a persisted non-managed theme", async () => {
    const { pi, exec } = makePi()
    const setTheme = mock.fn(() => ({ success: true }))
    const settingsPath = join(testAgentDir, "settings.json")
    const originalSettings = readFileSync(settingsPath)
    try {
      writeFileSync(settingsPath, JSON.stringify({ theme: "custom" }))

      await applyOverride(pi, makeContext({ setTheme }), new AbortController().signal, () => true)

      assert.equal(exec.mock.callCount(), 0)
      assert.equal(setTheme.mock.callCount(), 0)
    } finally {
      writeFileSync(settingsPath, originalSettings)
    }
  })

  test("backs off for an active non-managed theme", async () => {
    const { pi, exec } = makePi()
    const setTheme = mock.fn(() => ({ success: true }))
    const ctx = makeContext({ theme: { name: "custom" }, setTheme })

    await applyOverride(pi, ctx, new AbortController().signal, () => true)

    assert.equal(exec.mock.callCount(), 0)
    assert.equal(setTheme.mock.callCount(), 0)
  })

  for (const sourcePath of [undefined, join(testAgentDir, "themes", "light.json")]) {
    test(`skips an already-active theme with source ${JSON.stringify(sourcePath)}`, async () => {
      const { pi, exec } = makePi()
      const selectedTheme = { name: "light", sourcePath }
      const setTheme = mock.fn(() => ({ success: true }))
      const ctx = makeContext({ theme: selectedTheme, getTheme: () => selectedTheme, setTheme })

      await applyOverride(pi, ctx, new AbortController().signal, () => true)

      assert.equal(exec.mock.callCount(), 1)
      assert.equal(setTheme.mock.callCount(), 0)
    })
  }

  test("recognizes a theme flag only in option position", () => {
    assert.equal(hasExplicitUseTheme(["--use-theme", "light"]), true)
    assert.equal(hasExplicitUseTheme(["--name", "--use-theme", "hello"]), false)
    assert.equal(hasExplicitUseTheme(["--", "--use-theme", "light"]), false)
  })

  test("does not undo an explicit per-run theme choice", async () => {
    const originalArgv = process.argv
    const setTheme = mock.fn(() => ({ success: true }))
    const exec = mock.fn(async () => validLightResult())
    try {
      process.argv = [originalArgv[0]!, originalArgv[1]!, "--use-theme", "dark"]
      const controller = new AbortController()

      await applyOverride({ exec } as unknown as ExtensionAPI, makeContext({ setTheme }), controller.signal, () => true)

      assert.equal(exec.mock.callCount(), 0)
      assert.equal(setTheme.mock.callCount(), 0)
    } finally {
      process.argv = originalArgv
    }
  })

  test("rechecks lifecycle state after the async probe before reading ctx", async () => {
    const result = deferred<ReturnType<typeof validLightResult>>()
    const execStarted = deferred<AbortSignal | undefined>()
    const controller = new AbortController()
    let active = true
    let stale = false
    let postStartUiReads = 0

    const ctx = {
      mode: "tui",
      get ui() {
        if (stale) {
          postStartUiReads += 1
          throw new Error("stale ctx")
        }
        return makeContext().ui
      },
    } as unknown as ExtensionContext
    const pi = {
      exec: mock.fn((_command: string, _args: string[], options?: { signal?: AbortSignal }) => {
        execStarted.resolve(options?.signal)
        return result.promise
      }),
    } as unknown as ExtensionAPI

    const applying = applyOverride(pi, ctx, controller.signal, () => active)
    assert.equal(await execStarted.promise, controller.signal)

    active = false
    stale = true
    controller.abort()
    result.resolve(validLightResult())

    await applying
    assert.equal(postStartUiReads, 0)
  })

  test("still applies the detected theme while the lifecycle is active", async () => {
    const selectedTheme = { name: "light", sourcePath: undefined }
    const setTheme = mock.fn(() => ({ success: true }))
    const ctx = makeContext({ getTheme: () => selectedTheme, setTheme })
    const pi = {
      exec: mock.fn(async () => validLightResult()),
    } as unknown as ExtensionAPI
    const controller = new AbortController()

    await applyOverride(pi, ctx, controller.signal, () => true)

    assert.deepEqual(
      setTheme.mock.calls.map((call) => call.arguments),
      [[selectedTheme]],
    )
  })
})
