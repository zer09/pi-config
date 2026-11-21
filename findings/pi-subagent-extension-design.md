# Pi subagent extension — design (replacing delegated-pi-loop)

Status: proposal, 2026-11-21. Not started.
Basis: `findings/claude-code-2.1.330/subagent-internals.md` (how Claude Code wires subagents) and a review of
`agent/extensions/delegated-pi-loop/`.

Goal: one Claude-Code-style subagent extension as Pi's sole subagent mechanism, after which
`delegated-pi-loop` is sunset.

## Core shift

delegated-pi-loop puts the **workflow in the tool** (fixed roles, gates, sequencing rules in the tool guidelines).
Claude Code puts only **mechanics in the tool**; *when/how* to delegate is model judgment steered by a short tool
description plus agent `description`s, and workflows live in skills. The new extension follows Claude Code.

## Pi primitives it relies on

- `pi.registerTool()` — the tools.
- `pi.sendMessage({ customType, content }, { deliverAs: "followUp", triggerTurn: true })` — background completion
  notifications (Claude Code's task-notification equivalent).
- Child `pi --mode rpc` processes with `--tools` / `--exclude-tools` — isolation and tool enforcement
  (delegated-pi-loop's supervisor already does this).
- Reference: `npm/node_modules/@earendil-works/pi-coding-agent/examples/extensions/subagent/` (agents/*.md discovery).

## Tools (parent-facing)

| Tool | Claude Code equivalent | Parameters / purpose |
|---|---|---|
| `agent` | Agent | `description`, `prompt`, `agent_type?`, `model?`, `thinking?`, `background?`, `isolation?: "worktree"`, `name?` |
| `send_message` | SendMessage | Continue a named/finished agent with its context intact |
| `agent_stop` | TaskStop | Abort a running agent |

## Agent definitions

Files: `~/.pi/agent/agents/*.md` (user) and `.pi/agents/*.md` (project). Frontmatter mirrors Claude Code:

```yaml
---
name: explore
description: Read-only search agent for broad fan-out searches…   # what the model matches on
tools: read, grep, find, ls          # enforced via --tools
disallowedTools: [bash]              # enforced via --exclude-tools
model: inherit | <routing profile> | <provider/model>
thinking: high
maxTurns: 40
skills: [postgres]
background: true
omitAgentsMd: true
---
<system prompt body>
```

Built-ins shipped with the extension: `general-purpose` (all tools), `explore` (read-only), `plan` (read-only),
`reviewer` (read-only).

Current delegated-pi-loop role families become plain agent files — `solution`, `oracle`, `verification`,
`implementation`, `remediation` — with their `ROLE_FAMILY_CONTRACTS` text (`instructions.ts`) as prompt bodies.

## Model resolution (code)

1. `model` tool param (only when the user explicitly asks)
2. frontmatter `model:`
3. `defaultSubagentModel` setting
4. inherit parent model

Values may be routing-profile names (e.g. `gate-a`), so `routing.ts` tiers + provider fallback survive as the
resolver underneath rather than being the whole system.

## Enforcement in code (never prompt-only)

- Tool allowlists per agent → read-only is real. (Today delegated-pi-loop launches every child with `--approve` and
  default tools; read-only roles are prompt-only — `supervisor.ts` child args.)
- No recursion: strip `agent` from children's tools (or a depth limit).
- Concurrency caps, timeouts, liveness, abort — reuse `manager.ts`, `supervisor.ts`, `liveness.ts`.
- Pi has no permission modes like Claude Code; "permissions" = tool allowlist only. An agent with `bash` can always
  write — document this honestly.

## Background + notifications

- Background by default; the tool returns an id immediately.
- On completion: `pi.sendMessage({ customType: "agent-result", content: report }, { deliverAs: "followUp", triggerTurn: true })`.
- Prompt rules borrowed from Claude Code: don't poll, don't predict results, say "still running" if asked.

## Continuation

Drop `--no-session`; persist each child's session file. `send_message` relaunches on that file (or keeps the RPC
child alive while idle). Builds on `persisted-session.ts`.

## Worktree isolation

`git worktree add` into a temp dir, child `cwd` there; remove if the diff is empty, else return branch + path.

## Fork (optional, last)

Child starts from a copy of the parent session file, same model. Lowest value; skip initially.

## Tool description

Write our own, structured like Claude Code's (not copied verbatim — it's proprietary): "When to use",
"When not to use", "Writing the prompt", "Don't race", "Never delegate understanding". Keep it lean; the agent list
is appended from the `.md` files.

## Gated workflow

The solution → oracle → implementation → review → verification → remediation loop moves into a skill / prompt
template (e.g. `/implement-gated`) that orchestrates `agent` with the role agents. Available on demand, no longer
forced on every delegation.

## Reuse vs drop

| Reuse (~60%) | Drop / move |
|---|---|
| `supervisor.ts`, `runner.ts`, `protocol.ts`, `monitor.ts`, `liveness.ts` | 16 `delegateRunPromptGuidelines` → gated-workflow skill |
| `routing.ts`, `routing.json`, `catalog.ts`, fastlane, codex usage cache | fixed `role` enum → `agents/*.md` |
| `resources.ts` (child extension/skill isolation) | mandatory BLOCKED/FAILED contract → optional, per agent |
| `persisted-session.ts` | `delegate_model_catalog` → small lookup only if still needed |

## Migration order

1. Core: `agent` tool (synchronous), `.md` loader, tool enforcement, model resolution on the existing supervisor.
   Port the 6 roles to `.md`. Run alongside `delegate_run`.
2. Background + notifications, `agent_stop`, `send_message`.
3. Gated workflow as a skill; check it reproduces current gate behavior on a real task.
4. Worktree isolation, then fork (optional).
5. Remove `delegated-pi-loop` from settings, then delete it.

## Open decisions

1. Build on delegated-pi-loop's supervisor (recommended: keeps fallback + liveness) vs Pi's example extension.
2. Keep `routing.json` profiles as the `model:` vocabulary?
3. Keep the gated workflow as a skill, or retire it?

## Tooling

`findings/claude-code-2.1.330/extract/extract.py` — pulls prompt literals / code context out of a Claude Code
binary by phrase; re-run against new versions to track changes (`python3 -I extract.py <binary> <outdir> '<json phrases>'`).
