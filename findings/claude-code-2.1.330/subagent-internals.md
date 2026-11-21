# Claude Code 2.1.330 — how subagent use and model choice are wired

Extracted 2026-11-21 from `~/.local/share/claude/versions/2.1.330` (Bun-compiled single binary, ~380 MB).
Raw minified excerpts + the extractor script: `findings/claude-code-2.1.330/extract/`.

Identifiers like `_4a`, `Q7o`, `GHn` are minifier names and change every release. Text marked
"verbatim" is copied from the binary; everything else is my reading of minified code.

---

## TL;DR

| Concern | Mechanism | Where |
|---|---|---|
| *Whether* to spawn | Model judgment, steered by the Agent tool `description` | prompt builder `_4a()` |
| *Which* agent type | Model matches task against each agent's `whenToUse` string | built-in defs + `.claude/agents/*.md` `description` |
| Subagent model | Code: tool param → frontmatter → `CLAUDE_CODE_SUBAGENT_MODEL` → inherit | `Q7o()` / `QGa()` |
| Subagent tools | Code: `tools` allowlist / `disallowedTools` per definition | agent definition objects |
| Permission mode | Code: inherited from parent; frontmatter `permissionMode` may override | Agent schema `mode` description |
| Spawn permission | Code: `checkPermissions` — some modes need approval to spawn | Agent tool object |
| Workflow (multi-agent) | Prompt rule + harness opt-in system message + permission dialog | Workflow tool description |

---

## 1. The Agent tool description is assembled at runtime

`async function _4a({model, isCoordinator, forkAvailable, generalPurposeAvailable, continueAvailable, leanPrompt, describesSystemTurns, subagentBudgetNote, modelMix, canYield})`
builds the description string. It is not one fixed prompt; it has variants:

- **Lean vs full** — `C0({model, leanPrompt})` = `leanPrompt ?? ome(model)`: newer models get the short
  "lean" variant (what this session sees). Older models get a longer "## Usage notes" variant with extra rules
  ("Trust but verify", "If the agent description mentions that it should be used proactively, … use it without the user having to ask",
  "if the user says 'in parallel' you MUST send a single message with multiple Agent tool uses").
- **Fork on/off** — `WBe()` (env/gate). Adds "## When to fork" section and the `subagent_type: "fork"` wording.
- **Coordinator mode** — returns a stripped version; gated by flag `tengu_peppy_starlight` (default true).
- **Model mix** — a server-served recipe (`tengu_zesty_horizon`) can replace the "When to use" section (`modelMix.whenToUse`).
- **Effort steps** — `P_t()` adds the "`effort: "lower"` / `"higher"`" guidance.
- **Background behavior** — several branches for default-background vs opt-in background vs sync-only.

### "When to use" — verbatim (`GHn`, returned by `Y$o()`)

> A fresh agent costs more than it looks. It knows only what you put in the prompt, and you see only the summary it sends back — both handoffs drop detail, and neither of you can tell what the other missed. You can't watch it work, only wait or cancel. Its mistakes come back in the same confident register as its findings, and an agent handed your hypothesis tends to return it confirmed. Several at once spend tokens in a burst the user didn't ask for. Weigh those tokens against the accuracy they buy: the user pays for agents you did not need, and pays again for work you redo because you skipped one.
>
> Reach for this when you have independent work to run in parallel, when the user asks for a side quest that shouldn't block your main thread, or when answering would mean reading across several files — delegate that and you keep the conclusion, not the file dumps.
>
> Do the work yourself when it is a handful of tool calls or a lookup whose target you already know; don't delegate a check you could run inline. Delegate review only when you want a read that isn't anchored on yours — then give it the code, not your conclusion. Once you've delegated something, don't also run it yourself; wait for the result. When in doubt, don't spawn.
>
> When you do spawn one, brief it like the peer it is: state the goal and what you have already ruled out, point it at the files and docs worth reading instead of retyping them, and keep the scope explicit and narrow. That brief is the only context it will have, so it is your first lever on every cost above — and if you cannot write a clear one, you do not understand the task well enough to hand it off.

Other sections in the full variant (verbatim headings): "## When not to use" ("If the target is already known, use the direct tool…"),
"## Writing the prompt" ("Brief the agent like a smart colleague who just walked into the room…"),
"**Never delegate understanding.**", "## When to fork", "**Don't peek.**", "**Don't race.**", plus worked examples
(ship-readiness audit, migration second-opinion).

### Agent list
The "Available agent types for the Agent tool:" block is appended separately (as a system-reminder/attachment), listing
each agent's `whenToUse` and tools. New/removed types are announced with "New agent types are now available…" /
"The following agent types are no longer available:".

---

## 2. Agent tool input schema (what the model can pass)

- `description`, `prompt`, `subagent_type` ("If omitted, the general-purpose agent is used").
- `model`: enum `["sonnet","opus","haiku","fable"]`. Verbatim: *"Optional model override for this agent. Takes precedence over the agent definition's model frontmatter and the configured default subagent model. If omitted, uses the agent definition's model, else the default (inherits from the parent unless a default subagent model is configured). Ignored for subagent_type: "fork" — forks always inherit the parent model."*
  - In coordinator mode it appends: *"Set this only when EXPLICITLY asked by the user for a specific model, never because the task seems small, simple, or cheap…"*
  - Removed entirely from the schema when `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` is set.
- `effort`: *"Set this ONLY when the user, or instructions such as CLAUDE.md or a skill, explicitly ask…"* (or a `"lower"`/`"higher"` step variant when that feature is on).
- `run_in_background`, `name`, `isolation: "worktree" | "remote"`, `cwd`.
- `mode`: *"Deprecated; ignored. Subagents inherit the parent session's permission mode; agent-definition frontmatter may override it."*

---

## 3. Subagent model resolution (code, `Q7o` / `QGa`)

Order of precedence (telemetry labels from the code in brackets):

1. Agent tool `model` param  [`tool`]  — `"inherit"` → parent model
2. Agent definition `model` (frontmatter)  [`frontmatter`]
3. `CLAUDE_CODE_SUBAGENT_MODEL` env  [`env`]  (`DTe()`: anything other than unset/`inherit`)
4. Parent model  [`inherit`]

Overrides / edge cases:
- **Inside a Workflow run**, a workflow-level model replaces 1–3 (`workflow_env`).
- **`CLAUDE_CODE_SUBAGENT_MODEL_FORCE`**: ignores tool param and frontmatter (except `inherit`), env model wins.
- **Unavailable alias** → `family_step_down` to an available model, else falls back to parent (`override_dropped`).
- **Bedrock region prefix** is re-applied to the resolved model when the parent uses a regional ID.
- **Model mix / coordinator recipes** (`cko()`): set `CLAUDE_CODE_SUBAGENT_MODEL=<worker>` + `…_FORCE=true` for the session.
- **Billing guard**: refuses a subagent model that bills usage credits on claude.ai ("Start the agent on the chat's model instead…").

---

## 4. Built-in agent definitions

| agentType | model | tools | notes |
|---|---|---|---|
| `general-purpose` | (unset → precedence above) | `["*"]` | default when `subagent_type` omitted |
| `claude` | unset | `["*"]` | "Catch-all…"; `appendSystemPrompt: true` |
| `Explore` | `inherit` **capped at `opus`** | disallows Agent, Edit/Write family, etc. | `omitClaudeMd: true`; read-only system prompt. If parent is a family ranked above opus, steps down to opus (disable with `CLAUDE_CODE_DISABLE_EXPLORE_INHERIT_CAP`). Two `whenToUse` strings: full and "lean". |
| `Plan` | `inherit` | same as Explore | `omitClaudeMd: true`; "software architect" read-only prompt |
| `statusline-setup` | `sonnet` | `["Read","Edit"]` | |
| `fork` | `inherit` (always) | `["*"]` | `maxTurns: 200`, `permissionMode: "bubble"`, empty system prompt (inherits conversation); "never the default" |
| `web-fetch`, `claude-code-guide` | — | WebFetch / Bash,Read,WebFetch,WebSearch | prompt-defined specialists |

Read-only on Explore/Plan is enforced **twice**: by the system prompt ("STRICTLY PROHIBITED…") and by `disallowedTools`.

---

## 5. Custom agents — `.claude/agents/*.md` frontmatter fields

From the definition schema: `description` (→ whenToUse), `tools`, `disallowedTools` (supports `mcp__server__*`),
`prompt` (body), `model` (alias or full ID; `inherit`), `mcpServers`, `skills` (preload), `initialPrompt`,
`maxTurns`, `autoCompactWindow`, `background`, `omitClaudeMd`, `memory` (`user|project|local` →
`~/.claude/agent-memory/<type>/` etc.), `effort` (`low…max` or int), `permissionMode`, `observer`,
`criticalSystemReminder_EXPERIMENTAL`.

---

## 6. Permissions

- Agent tool `checkPermissions`: in most modes → allow; in some modes it runs a check and otherwise returns
  *"Agent tool requires permission to spawn subagents."*
- Agent tool exposes `toAutoClassifierInput` (subagent_type) → auto-mode classifier can see/block spawns.
- Subagents inherit the parent permission mode; frontmatter `permissionMode` overrides; fork uses `"bubble"`
  (prompts surface to the parent). A waiting permission request is reported back as "The agent has not finished. It is waiting for the user to answer a permission request…".
- `cwd` set via a plugin `agent.spawn` hook can be refused (`subagent_cwd_refused`).

---

## 7. Workflow & Skill gates (prompt side)

- Workflow description: *"ONLY call this tool when the user has explicitly opted into multi-agent orchestration…"* — opt-in =
  "ultracode" keyword (harness injects a confirming system message), session ultracode, user's own words, a skill/command, or a named workflow.
- Skill tool: model matches task to the skill list's one-line descriptions; harness loads the instructions on call.
  MCP-served skills have extra code gates (managed settings, org policy, approval).

---

## Practical levers (no binary patching)

- `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` (+ `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` to make it absolute).
- `CLAUDE_CODE_DISABLE_EXPLORE_INHERIT_CAP=1` to let Explore run on your top model.
- Custom agents with a sharp `description:` — that string is what the model matches against.
- CLAUDE.md rules ("use Explore for codebase searches") are read in the same context as the tool description.
