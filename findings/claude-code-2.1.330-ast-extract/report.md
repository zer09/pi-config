# Claude Code 2.1.330 — Subagent Architecture Extraction

Extracted 2026-11-21 directly from `/home/gc/.local/share/claude/versions/2.1.330` (381 MB Bun-compiled ELF64 binary) using an independent Bun ELF module-graph unpacker ([unpack_bun.py](./unpack_bun.py)) + `Bun.Transpiler` AST de-minification.

All verbatim built-in agent system prompts (including the coordinator and `Agent` tool prompts) are saved under [`prompts/`](./prompts/).

---

## Extraction Method

Instead of slicing fixed byte windows from the raw 381 MB binary, [unpack_bun.py](./unpack_bun.py) parses the executable's structure directly:

1. **ELF64 `.bun` Section**: Parses the ELF64 section header table to locate `.bun` (`offset=152,887,296`, `size=228,174,049` bytes, prefixed with an 8-byte `u64` payload size).
2. **Bun Standalone Module Graph Table**: Reads the 32-byte `Offsets` struct immediately preceding the `\n---- Bun! ----\n` trailer (`byte_count=228,173,993`, `modules_ptr=(227,947,587, 195,416)`, `entry_point_id=7`). Detects a 52-byte entry stride (`3,758` total modules) and unpacks all **3,520 clean ES module JS chunks** (`66.68 MB`) with exact file boundaries.
3. **AST De-minification**: Formats target chunks via `new Bun.Transpiler({ loader: "js" }).transformSync()` into indented, line-numbered JavaScript:
   * `chunk-prgccxyq.js` — `Agent` tool (`wJn`), Zod schemas (`Yo`/`Xo`/`Sqs`), spawn handler (`sn`), permissions, concurrency/depth checks, and result formatting.
   * `chunk-cajjp7dz.js` — Subagent runner (`GH`, `D_e`), tool filter (`zH`), model facts resolver (`LF`), `omitClaudeMd`, and `SubagentStart` hooks.
   * `chunk-qy3296yg.js` — `Agent` tool prompt builder (`_4a`), `"When to use"` (`GHn`), model resolution (`Q7o`/`QGa`/`Sht`), built-in agent definitions (`$U`, `GL`, `TAe`, `H9`, `A5n`, `iZt`, `C5n`), `.claude/agents/*.md` loader (`aPn`/`rne`), and `agent_listing_delta` injection.
   * `chunk-f8ctzf0m.js` / `chunk-bcymnbsk.js` / `chunk-01jhwzjv.js` — Coordinator system prompt (`QXl`), `workerToolsContext` (`JXl`), and `worker` agent.
   * `chunk-nw7gyq35.js` — Core constants (`_t = "Agent"`, `Lf = "Task"`, `Ubl = ["sonnet", "opus", "haiku", "fable"]`, `uE = "fork"`).
   * `chunk-fn09943d.js`, `chunk-r03tpyt1.js`, `chunk-yap4sapx.js` — Built-in `claude`, `comment-thread-analyst`, and `workflow-subagent` definitions.
   * `chunk-9f6h0rct.js` — Nesting depth cap (`PP()`).

---

## Architecture Overview: Prompt vs. Harness

```mermaid
flowchart TD
    U["User Prompt"] --> P["Main Claude Loop (LLM)"]
    subgraph PromptLayer["Prompt & Schema Layer (LLM Decides)"]
        T["Agent Tool Description (_4a)<br/>Lean/Full + Fork + Budget + ModelMix"]
        L["agent_listing_delta Meta-Message<br/>Available agent types + whenToUse + Tools"]
        S["Agent Input Schema (Sqs)<br/>subagent_type, prompt, model, effort, isolation"]
    end
    T --> P
    L --> P
    S --> P
    P -- "Emits Agent(...) tool_use" --> H["AgentTool.call() -> sn() (Harness)"]
    subgraph HarnessLayer["Harness Runtime (Deterministic Code)"]
        G["Gates: Depth Cap (PP=3), Concurrency (_r),<br/>Budget, Deny Rules, agent.spawn Hooks"]
        M["Model Resolution (LF -> qJt -> QGa -> Q7o)<br/>workflow_env > tool > frontmatter > env > inherit"]
        F["Tool Filtering (zH) + omitClaudeMd +<br/>Worktree Isolation + Permission Mode"]
        R["Isolated Child Loop (GH / D_e)<br/>Fresh messages[] OR Cache-Shared Fork (Rli)"]
        O["Result Packaging (mapToolResultToToolResultBlockParam)<br/>Final report + agentId + usage -> tool_result"]
    end
    H --> G --> M --> F --> R --> O
    O --> P
```

---

## 1. How Claude Decides & Triggers Subagents

### A. Dynamically Assembled `Agent` Tool Description (`_4a()`)
Full verbatim text in [prompts/agent-tool.md](./prompts/agent-tool.md).

The `Agent` tool (alias `Task`) builds its prompt at runtime from model generation, plan/cost tier, feature flags, and session mode:
* **Lean vs. Full prompt (`C0({ model, leanPrompt })`)**: Newer models get a shorter lean variant; older models get an expanded `## Usage notes` section, `## When not to use`, `## Writing the prompt`, and worked `<example>` blocks.
* **Plan/cost throttle (`Xwe()` -> `V$o()`)**: When enabled, prepends `**Do not spawn agents unless the user asks.**` (exempting `web-fetch` when the parent has no direct `WebFetch`).
* **Standard `"When to use"` (`GHn`)**: Explicitly warns about handoff loss, confirmation bias (*"an agent handed your hypothesis tends to return it confirmed"*), and token bursts; directs Claude to spawn for parallel independent work, side quests, or multi-file sweeps, and *"When in doubt, don't spawn."*
* **Fork guidance (`## When to fork`)**: Teaches `subagent_type: "fork"` for cache-shared context inheritance, plus `**Don't peek.**` and `**Don't race.**` rules.
* **Server-served `modelMix`**: Can swap the `"When to use"` section (`modelMix.whenToUse`) and force worker models via `CLAUDE_CODE_SUBAGENT_MODEL` + `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`.

### B. Dynamic Agent List Injection (`agent_listing_delta`)
To preserve prompt caching on the static tool schema when plugins or project agents load/unload dynamically, the `Agent` tool description states:
> `Available agent types are listed in <system-reminder> messages in the conversation.`

The harness injects `agent_listing_delta` meta-messages (`isMeta: true`) containing:
* `Available agent types for the Agent tool:` (initial) or `New agent types are now available for the Agent tool:` / `The following agent types are no longer available:` (deltas).
* Each entry formatted as `- <agentType>: <whenToUse or whenToUseLean> (Tools: <resolved>)`.
* Optional concurrency note: *"When you launch multiple agents for independent work, send them in a single message with multiple tool uses so they run concurrently."*

---

## 2. `Agent` Tool Input Schema

Defined in `Yo` / `Xo` / `an` / `Ir` / `Sqs` (`chunk-prgccxyq.js`):

| Parameter | Type / Enum | Prompt Guidance & Harness Behavior |
| :--- | :--- | :--- |
| `description` | `string` | Short 3–5 word summary of the task. |
| `prompt` | `string` | Self-contained task brief (or directive for `fork`). |
| `subagent_type` | `string?` | Specialized agent name; defaults to `general-purpose` if omitted. Normalized fallback matches case/punctuation if unambiguous. |
| `model` | `["sonnet","opus","haiku","fable"]?` | Optional per-call override; **omitted from schema entirely** when `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` is set; ignored for `fork`. Coordinator mode warns never to downshift on its own initiative. |
| `effort` | `ea` or `["lower","higher", ...ea]?` | Normally explicit-request only; when step-effort (`P_t()`) is on, supports relative `"lower"` / `"higher"`, ignored for `fork`/remote/teammates. |
| `run_in_background` | `boolean?` | Defaults to background in interactive sessions (`ao()`); set `false` only when the next action blocks on the result. |
| `isolation` | `["worktree","remote"]?` | `"worktree"` creates a temporary git worktree (auto-deleted if unchanged); `"remote"` launches a remote CCR cloud session (always async). |
| `name` | `string?` | Addressable name for `SendMessage({ to: name })`; rejects `"main"`, `"team-lead"`, `"user"`, `"system"`. |
| `cwd` | `string?` | Mutually exclusive with `isolation: "worktree"`; omitted in standard schema (`an()`). |
| `mode`, `team_name` | deprecated | Explicitly ignored; permission mode inherits from parent unless overridden in agent frontmatter. |

---

## 3. Model Selection & Precedence (Harness Code)

Implemented in `LF()` (`chunk-cajjp7dz.js`) -> `qJt()` + `QGa()` / `Q7o()` / `Sht()` (`chunk-qy3296yg.js`):

1. **Fork lock**: `subagent_type === "fork"` forces `"inherit"` so the fork shares the parent's prompt cache.
2. **Workflow override (`workflow_env`)**: Inside a Workflow run, workflow-level model replaces tool/frontmatter/env.
3. **`CLAUDE_CODE_SUBAGENT_MODEL_FORCE`**: Strips both tool `model` param (unless `"inherit"`) and agent frontmatter `model`, forcing `CLAUDE_CODE_SUBAGENT_MODEL`.
4. **Tool call `model` parameter (`tool`)**: Explicit `Agent({ model: ... })` from the LLM (`"inherit"` -> parent model).
5. **Agent definition `model` (`frontmatter`)**:
   * Built-in `Explore` (`qJt()`): `model: "inherit"`, **capped at `"opus"`** (`{ inheritCap: "opus" }`) if the parent model family ranks above Opus (disable via `CLAUDE_CODE_DISABLE_EXPLORE_INHERIT_CAP`).
   * Built-in `web-fetch` (`iZt`): Dynamic getter returns `"haiku"` when Haiku is allowed and `tengu_nimble_wren` is enabled, else `"inherit"`.
6. **Environment default (`env`)**: `CLAUDE_CODE_SUBAGENT_MODEL` (`DTe()`).
7. **Parent session model (`inherit`)**: Inherits the parent loop's active model.

Additional safeguards:
* **Allowlist step-down**: Unavailable models attempt `family_step_down` to the newest allowed model in that family, else fall back to parent (`override_dropped`).
* **1M context promotion (`_ht()`)**: Appends `[1m]` to eligible Opus subagent models.
* **Bedrock regional prefix**: Re-applies the parent's Bedrock region prefix on resolved aliases.
* **Billing guard (`Y2a()`)**: Blocks subagents on credit-billing models on `claude.ai` unless the main chat is already on that model.

---

## 4. Built-in Subagent Inventory & Prompts

| `agentType` | `model` | Tools / Restrictions | `omitClaudeMd` | Verbatim Prompt File |
| :--- | :--- | :--- | :---: | :--- |
| *(Coordinator main thread)* | session | `Agent`, `SendMessage`, `TaskStop`, `Skill`, `Workflow`, `ListAgents` | n/a | [prompts/coordinator.md](./prompts/coordinator.md) |
| `worker` (coordinator mode) | unset | `["*"]`, `maxTurns: 500`, `permissionMode: "bubble"` | `false` | [prompts/coordinator-worker.md](./prompts/coordinator-worker.md) |
| `general-purpose` | unset | `["*"]` | `false` | [prompts/general-purpose.md](./prompts/general-purpose.md) |
| `Explore` | `inherit` (cap `opus`) | `disallowedTools`: `Agent`, `Edit`, `Write`, `NotebookEdit`, `Artifact`, etc. | `true` | [prompts/explore.md](./prompts/explore.md) |
| `Plan` | `inherit` | Same `disallowedTools` as `Explore` | `true` | [prompts/plan.md](./prompts/plan.md) |
| `fork` | `inherit` (forced) | `["*"]` (`useExactTools: true`), `maxTurns: 200`, `permissionMode: "bubble"` | n/a | [prompts/fork.md](./prompts/fork.md) |
| `web-fetch` | `"haiku"` (gated) / `"inherit"` | `[WebFetch]`, `maxTurns: 15` | `true` | [prompts/web-fetch.md](./prompts/web-fetch.md) |
| `statusline-setup` | `"sonnet"` | `["Read", "Edit"]` | `false` | [prompts/statusline-setup.md](./prompts/statusline-setup.md) |
| `claude-code-guide` | `"haiku"` | `[Glob, Grep, Read, WebFetch, WebSearch]` (or `Bash` variant), `permissionMode: "dontAsk"` | `false` | [prompts/claude-code-guide.md](./prompts/claude-code-guide.md) |
| `claude` | unset | `["*"]`, `appendSystemPrompt: true` | `false` | [prompts/claude-background-job.md](./prompts/claude-background-job.md) |
| `comment-thread-analyst` | `inherit` | `[Artifact]`, `maxTurns: 6` | `true` | [prompts/comment-thread-analyst.md](./prompts/comment-thread-analyst.md) |
| `workflow-subagent` | workflow/unset | `["*"]`, `disallowedTools: [SendUserMessage, Agent, Workflow]` | `false` | [prompts/workflow-subagent.md](./prompts/workflow-subagent.md) |

---

## 5. Harness Enforcement & Runtime Lifecycle

1. **Nesting Depth Cap (`PP()` -> default `3`)**: Subagents can nest up to depth 3 by default (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` / GrowthBook `tengu_hazel_trellis`). At `depth >= PP()`, `zH()` strips the `Agent` tool and `sn()` rejects spawns with `subagent_depth_cap`.
2. **Concurrency & Budget Caps**: Enforces concurrent slots via `taskRegistry.takeConcurrencySlot()` (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, cap `64`) and checks `maxBudgetUsd` (`subagent_budget_exhausted`).
3. **Permissions, Auto-Classifier & Plugin Hooks**:
   * Deny rules can block individual types (`Agent(Explore)`, `Agent(fork)`).
   * `checkPermissions()` returns `passthrough` in restricted modes unless exempted (e.g., `web-fetch` URL check `Qo()`).
   * `toAutoClassifierInput()` sends `(subagent_type): <prompt>` to the safety classifier.
   * Plugin `agent.spawn` hooks (`yqo()`) can inspect, rewrite, or deny spawns; rewrites are re-checked against permission rules (`er()`).
4. **Hard Tool Filtering (`zH()`)**: Resolves `tools` allowlists (including `Agent(typeA, typeB)` scoping and `mcp__server__*` wildcards) minus `disallowedTools`. Refuses launch (`zero_tools_refused`) if a non-wildcard agent resolves to zero tools.
5. **Context Isolation vs. Cache-Shared Forking (`GH()`)**:
   * **Fresh subagent**: Fresh `messages = [prompt]`, fresh `readFileState`, own system prompt, optional `omitClaudeMd: true`, runs `SubagentStart` hooks, preloads declared `skills` and agent-scoped `mcpServers`.
   * **Fork (`subagent_type: "fork"`)**: Reuses parent's `renderedSystemPrompt`, exact tool list (`useExactTools: true`), and conversation prefix, appending a synthetic `tool_result` (`"Fork started — that fork is you."`) + directive (`Rli()`/`Cli()`) so prompt caching hits on the shared prefix. Blocks recursive forks (`subagent_recursive_fork`) and `isolation: "remote"`.
6. **Worktree Isolation & Parallel-Write Guard**: `isolation: "worktree"` creates a git worktree and auto-deletes it on exit if unchanged and unoccupied. Launching two unisolated write-capable agents in the same directory injects a warning (`p4a`/`m4a`).
7. **Result Handoff (`mapToolResultToToolResultBlockParam()`)**:
   * **Sync (`completed`)**: Returns only the child's final report plus `agentId`, optional worktree info, and `<usage>subagent_tokens / tool_uses / duration_ms</usage>`.
   * **Async (`async_launched`)**: Returns internal metadata (`agentId`, `output_file`) with a strict warning not to `Read` or tail the JSONL transcript; completion arrives later as a queued `<task-notification>` user-role turn.

---

## 6. Custom `.claude/agents/*.md` Discovery & Frontmatter

* **Precedence (`rne()`, lowest -> highest)**:
  `flagSettings (with isEnabled)` → `built-in` → `plugin` → `userSettings` (`~/.claude/agents/`) → `projectSettings` (`.claude/agents/`) → `flagSettings` (`--agents`) → `policySettings` (managed).
* **Supported fields (`Jge` & `aPn`)**:
  `name`, `description` (→ `whenToUse`), `tools`, `disallowedTools`, `model`, `effort`, `permissionMode`, `mcpServers`, `hooks`, `maxTurns`, `autoCompactWindow`, `skills`, `initialPrompt`, `memory` (`user | project | local` — automatically adds `Read`/`Edit`/`Write` and appends agent-memory instructions), `background`, `omitClaudeMd`, `isolation` (`worktree | remote`), `color`, `cacheTtl`, `observer`, `observerMessage`, `observeSubagents`, `observeToolResults`.
