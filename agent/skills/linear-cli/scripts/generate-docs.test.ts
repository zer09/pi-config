import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { stripTypeScriptTypes } from "node:module"
import vm from "node:vm"

const skillDir = join(import.meta.dirname, "..")
const read = (path: string) => readFileSync(join(skillDir, path), "utf8")
const generator = read("scripts/generate-docs.ts")
const template = read("SKILL.template.md")
const skill = read("SKILL.md")

function help(path: string, commands = "") {
  return `\x1b[1mUsage:\x1b[0m linear ${path}  \nVersion: 2.6.0  \n\nDescription:\n\n  Offline fixture  \n\nOptions:\n\n  --help - Show help.  \n${commands}`
}

const fixtures: Record<string, string> = {
  "": help(
    "",
    "\nCommands:\n\n  issue, i - Issues\n  completions - Shell\n  markdown - Markdown\n  auth - Authentication\n",
  ),
  issue: help("issue", "\nCommands:\n\n  update - Update\n  comment - Comments\n"),
  "issue update": help("issue update <id>"),
  "issue comment": help("issue comment", "\nCommands:\n\n  add - Add\n"),
  "issue comment add": help("issue comment add <id>"),
  markdown: help("markdown"),
  auth: help("auth", "\nCommands:\n\n  token - Show API token\n"),
  "auth token": help("auth token"),
}

// Run the real generator in memory. No subprocess, network, or credential path
// is available to these mocks, including the token-help fixture.
function harness(
  options: {
    fail?: string
    missingTemplate?: boolean
    helpByPath?: Record<string, string>
  } = {},
) {
  const calls: string[][] = []
  const writes = new Map<string, string>()
  const removed: string[] = []
  const helpByPath = options.helpByPath ?? fixtures
  const context = vm.createContext({
    dirname,
    join,
    URL,
    TextDecoder,
    SOURCE_URL: "file:///skill/scripts/generate-docs.ts",
    console: { log() {} },
    Deno: {
      Command: class {
        private bin: string
        private options: { args: string[] }

        constructor(bin: string, options: { args: string[] }) {
          this.bin = bin
          this.options = options
        }
        async output() {
          const args = [this.bin, ...this.options.args]
          calls.push(args)
          const key = args.join(" ")
          let stdout = ""
          if (key === "linear --version") {
            stdout = "linear 2.6.0"
          } else if (this.bin === "linear" && args.at(-1) === "--help") {
            const path = args.slice(1, -1).join(" ")
            if (!(path in helpByPath)) {
              throw new Error(`Unexpected help: ${path}`)
            }
            stdout = helpByPath[path]
          } else if (key !== "deno fmt --prose-wrap=never --no-semicolons /skill") {
            throw new Error(`Forbidden command: ${key}`)
          }
          return {
            success: key !== options.fail,
            stdout: new TextEncoder().encode(stdout),
            stderr: new TextEncoder().encode(
              key === options.fail ? "mock failure" : "",
            ),
          }
        }
      },
      async readTextFile(path: string) {
        if (path !== "/skill/SKILL.template.md" || options.missingTemplate) {
          throw new Error("Missing template")
        }
        return template
      },
      async mkdir() {},
      async writeTextFile(path: string, content: string) {
        writes.set(path, content)
      },
      async *readDir() {
        yield { name: "organization-features.md", isFile: true }
        yield { name: "obsolete.md", isFile: true }
        yield { name: "nested", isFile: false }
      },
      async remove(path: string) {
        removed.push(path)
      },
    },
  })
  const source = generator
    .replace(/^import .* from "node:path"\n/m, "")
    .replaceAll("import.meta.url", "SOURCE_URL")
    .replace("import.meta.main", "false")
  const js = stripTypeScriptTypes(source)
  const api = vm.runInContext(
    `${js}\n({ main, parseCommands, normalizeHelp, stripAnsi })`,
    context,
  )
  return { ...api, calls, writes, removed }
}

describe("offline documentation generator", () => {
  test("discovers aliases and nested help, sorts output, and preserves local overlays", async () => {
    const h = harness()
    await h.main()
    assert.equal(h.calls.filter((args: string[]) => args.at(-1) === "--help").length, 8)
    assert.equal(
      h.calls.some((args: string[]) => args.includes("completions")),
      false,
    )
    assert.deepEqual(h.calls.at(-1), [
      "deno",
      "fmt",
      "--prose-wrap=never",
      "--no-semicolons",
      "/skill",
    ])
    assert.deepEqual(h.removed, ["/skill/references/obsolete.md"])
    const index = h.writes.get("/skill/references/commands.md")!
    assert.ok(index.indexOf("[auth]") < index.indexOf("[issue]"))
    assert.ok(index.includes("Start with the linked command-family reference"))
    assert.ok(h.writes.get("/skill/references/issue.md")?.includes("##### add"))
    for (const text of h.writes.values()) {
      assert.doesNotMatch(text, /Version:|\x1b|[ \t]+$/m)
      assert.ok(!text.includes("{{REFERENCE_TOC}}"))
    }
  })

  for (const fail of [
    "linear --version",
    "linear --help",
    "linear issue comment add --help",
  ]) {
    test(`aborts before writing when ${fail} fails`, async () => {
      const h = harness({ fail })
      await assert.rejects(h.main(), /failed|Aborting/)
      assert.equal(h.writes.size, 0)
      assert.deepEqual(h.removed, [])
    })
  }

  test("missing template does not prune or write references", async () => {
    const h = harness({ missingTemplate: true })
    await assert.rejects(h.main(), /Missing template/)
    assert.equal(h.writes.size, 0)
    assert.deepEqual(h.removed, [])
  })

  test("formatter failure is reported", async () => {
    const h = harness({
      fail: "deno fmt --prose-wrap=never --no-semicolons /skill",
    })
    await assert.rejects(h.main(), /Failed to format/)
  })

  test("all bundled help is reachable and round-trips through the generator", async () => {
    const index = read("references/commands.md")
    const families = [...index.matchAll(/^- \[([^\]]+)\]\(\.\/[^)]+\) - (.+)$/gm)]
    const helpByPath: Record<string, string> = {
      "": help(
        "",
        `\nCommands:\n\n${families.map((m) => `  ${m[1]} - ${m[2]}`).join("\n")}\n`,
      ),
    }
    for (const [, family] of families) {
      const reference = read(`references/${family}.md`)
      for (const match of reference.matchAll(/```\n([\s\S]*?)\n```/g)) {
        const usage = match[1].match(/^Usage:\s+linear\s*(.*)$/m)![1]
        const path = usage.match(/^[a-z][-a-z]*(?: [a-z][-a-z]*)*/)?.[0]
        assert.notEqual(path, undefined)
        assert.equal(helpByPath[path!], undefined)
        helpByPath[path!] = match[1]
      }
    }
    const h = harness({ helpByPath })
    await h.main()
    assert.equal(
      h.calls.filter((args: string[]) => args.at(-1) === "--help").length,
      Object.keys(helpByPath).length,
    )
    for (const [, family] of families) {
      assert.equal(
        h.writes.get(`/skill/references/${family}.md`),
        read(`references/${family}.md`),
      )
    }
    assert.equal(h.writes.get("/skill/SKILL.md"), skill)
  })
})

describe("local runtime safety and discovery contract", () => {
  test("template and compact runtime stay synchronized", () => {
    const toc = skill.match(/^- \[api\][\s\S]*?^- \[user\].*$/m)![0]
    assert.equal(template.replace("{{REFERENCE_TOC}}", toc), skill)
    assert.ok(skill.split("\n").length < 500)
    assert.ok(!skill.includes("## Available Commands"))
  })

  test("draft regression retains reference-first syntax and no mutation", () => {
    const evals = JSON.parse(read("evals/evals.json"))
    const regression = evals.evals.find(
      (entry: { id: string }) => entry.id === "reference-first-update-draft",
    )
    assert.ok(
      regression.expected_output.includes(
        'linear issue update ENG-123 --title "Fix OAuth callback"',
      ),
    )
    assert.equal(
      regression.assertions.every((entry: { critical: boolean }) => entry.critical),
      true,
    )
    assert.ok(
      skill.indexOf("Open the smallest bundled family reference") <
        skill.indexOf("Consult live"),
    )
    assert.match(
      read("references/issue.md"),
      /Usage:\s+linear issue update \[OPTIONS\] <ISSUE>/,
    )
    assert.ok(read("references/issue.md").includes("--title"))
  })

  test("full-response routing, mutation gates, body files, and token secrecy remain visible", () => {
    for (const rule of [
      "stay read-only unless the user explicitly requests the exact",
      "verify the target identifier, team/project/workspace, command, flags, and body file",
      "provide a command draft instead of running it",
      "Run read commands with direct `bash`",
      "Never use `ctx_batch_execute`, `ctx_execute_file`, or `ctx_search`",
      "retrieve the explicit missing sections with the Linear CLI rather than Context Mode",
      "Do not pipe, redirect, summarize, filter, or bound the initial read",
      "Never print tokens.",
      "--description-file <description.md>",
      "--body-file <comment.md>",
    ])
      assert.ok(skill.includes(rule))
  })

  test("4.1.0 discovery retains Markdown/body files and reflects the rewritten command grammar", () => {
    assert.ok(skill.includes("Bundled command references match Linear CLI 4.1.0"))
    assert.ok(read("references/commands.md").includes("[template](./template.md)"))
    assert.ok(read("references/issue.md").includes("--delegate <AGENT>"))
    assert.ok(read("references/issue.md").includes("--clear-delegate"))
    assert.ok(read("references/issue.md").includes("##### resolve"))
    assert.ok(read("references/issue.md").includes("##### unresolve"))
    assert.ok(skill.includes("`issue list` was removed"))
    assert.ok(skill.includes("`issue start` changes status only"))
    assert.ok(skill.includes("OAuth logout revokes the token remotely"))
    const issue = read("references/issue.md")
    assert.ok(!issue.includes("Usage: linear issue list "))
    assert.ok(issue.includes("Usage: linear issue mine [OPTIONS]"))
    assert.ok(
      issue.includes(
        "Usage: linear issue gh pull-request [OPTIONS] <ISSUE>... [-- <GH_ARGS>...]",
      ),
    )
    assert.ok(issue.includes("Usage: linear issue view [OPTIONS] <ISSUE>..."))
    assert.ok(issue.includes("an object for one issue, an array for multiple issues"))
    assert.ok(skill.includes("`--limit` accepts a positive number or `all`, not `0`"))
    assert.ok(read("references/issue.md").includes("--all-assignees"))
    assert.ok(read("references/organization-features.md").includes("--workspace-only"))
    assert.ok(read("references/issue.md").includes("(- for stdin)"))
    assert.ok(read("references/schema.md").includes("-o, --output <FILE>"))
    assert.ok(
      read("references/api.md").includes("Usage: linear api [OPTIONS] [DOCUMENT]"),
    )
    assert.ok(read("references/commands.md").includes("[markdown](./markdown.md)"))
    assert.ok(read("references/markdown.md").includes("+++ [title]"))
    assert.ok(
      read("references/markdown.md").includes(
        "stop and confirm before searching the whole",
      ),
    )
    assert.ok(
      skill.includes(
        "Mentions require a plain Linear URL, not `@name` or a Markdown link",
      ),
    )
    assert.ok(
      skill.includes("`document create` requires exactly one attachment target"),
    )
    for (const flag of [
      "--project",
      "--issue",
      "--initiative",
      "--team",
      "--cycle",
      "--release",
    ]) {
      assert.ok(read("references/document.md").includes(flag))
    }
    assert.ok(issue.includes("--template <TEMPLATE>"))
    assert.ok(!issue.includes("--no-template"))
    assert.ok(issue.includes("-F, --body-file <FILE>"))
  })

  test("guard blocks require exact authorization and an unchanged bounded retry", () => {
    for (const rule of [
      "Hosted-service mutation blocked: Linear",
      "Do not load `references/issue.md` or other command references solely to diagnose",
      "exact `/authorize-hosted-mutation ...` command",
      "Ask the user whether to authorize and retry that exact blocked Linear mutation",
      "retry the unchanged blocked command within 10 minutes",
      "non-guard Linear error",
    ])
      assert.ok(skill.includes(rule))
  })
})
