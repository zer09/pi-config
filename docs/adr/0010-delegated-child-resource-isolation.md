# ADR 0010: Isolate delegated child resources behind a strict extension-owned policy

## Status

Accepted (2026-08-25). Supersedes the inherited extension and skill discovery for delegated children that ADR 0008 documented; every other supervision, routing, privacy, and concurrency decision from ADR 0007 through ADR 0009 stands.

Amended 2026-10-15: the user approved the `claude-bridge` provider for delegated children. A provider-only entry, `claude-bridge-provider/delegate-entry.ts`, joins both profiles. `claude-bridge/*` delegate routes are approved for trusted repositories only. See "Provider-only Claude Bridge entry" below.

Amended for CodeGraph/Context Mode retirement: prepared in an isolated worktree, not deployed. The current runtime decision below has five ordered entries and seven model-visible tools (4 core + 3 web). The two-entry catalog, context loading, containment, pre-spawn checks, provider trust, and retention exceptions remain unchanged. Historical measurements below are evidence from earlier loadouts, not new measurements or current totals.

## Context

Every delegated child Pi process previously started with only mode, session, trust, provider, model, and thinking flags. Without resource-discovery flags, each child inherited global extensions, configured package extensions, approved project extensions, global and project skills, prompt templates, and themes.

That inheritance wasted repeated child context. Each of the many fresh solution, implementation, review, verification, and remediation children paid for:

- 38 `browser_*` tool schemas from `pi-browser-harness` even though delegated role contracts never use browser automation;
- `recall` and other package tool schemas unrelated to delegated roles;
- the complete 34-skill catalog descriptions even though a delegate needs at most a task-relevant few;
- prompt-template and theme discovery that RPC delegates never use.

Measured with a no-inference real-Pi RPC probe (see `docs/config-context-cost.md`), the inherited child started with 56 active tools (54,001 serialized tool-definition bytes, 11,835 local `o200k_base` tokens) and 34 skill catalog descriptions (9,865 characters, 2,149 tokens). The lean profile measured at original acceptance started with 17 tools (19,506 bytes, 4,125 tokens) and zero unselected skills.

The parent session keeps its normal extensions except the now-retired CodeGraph and Context Mode entries, and keeps the complete skill catalog. Only delegated subprocesses receive the lean allowlisted profile.

## Decision

### Versioned child resource policy

Add `agent/extensions/delegated-pi-loop/resources.json`, a versioned extension-owned policy, with a strict loader and validator in `resources.ts`. It is the single authority for which extensions and skills delegated children may load. It is not coupled to `agent/settings.json`, package configuration, or Pi core resource discovery.

The parent extension loads and strictly validates the policy when its instance starts, before registering `delegate_run`. A missing or invalid policy fails closed with a bounded startup error; there is no broad-discovery fallback and no compiled broad-resource default. The delegated-child branch of the extension runs before any policy parsing, so the child-side watchdog stays minimal. `/reload` re-runs the load with the rest of the extension runtime; there is no continuous file watch.

Validation enforces an exact document shape (`version` exactly `1`, `extensions.catalog`, `extensions.runtime`, `skills.allowed`, `skills.excluded`), unique non-blank relative paths only, regular-file entry checks, per-skill regular `SKILL.md` checks, canonical containment under the `agent/extensions` and `agent/skills` roots (symlink resolution may not escape either root, including a symlinked `SKILL.md`), no allowed/excluded overlap, and the required profile invariants below. Repeated keys are rejected in every object scope through object-scope-correct duplicate-aware parsing, because `JSON.parse` would silently keep the last duplicate while a flat textual scan both misses the nested `extensions.catalog`, `extensions.runtime`, `skills.allowed`, and `skills.excluded` container keys and risks false positives inside string values.

### Allowlists, not denylists

Every delegated launch disables discovery with `--no-extensions`, `--no-skills`, `--no-prompt-templates`, and `--no-themes`, then explicitly loads approved extension entry files with repeated `-e` arguments. Child isolation does not rely on parent settings exclusions, which would silently admit every newly installed extension. The allowlist fails closed: a future package or project extension enters delegated context only through an explicit policy update.

### Model-visible versus infrastructure extensions

The current runtime child profile loads exactly five extension entry files, in this order:

| Extension | Child purpose | Model-visible child context |
|---|---|---|
| `delegated-pi-loop/index.ts` | Parent watchdog and recursive-tool suppression | None |
| `openai-codex-aliases/index.ts` | Required `openai-codex-*` provider aliases | None |
| `web-search/index.ts` | `web_search`, `web_code_search`, `fetch_contents` | Yes |
| `fastlane/index.ts` | Invocation-local priority service configuration | None |
| `claude-bridge-provider/delegate-entry.ts` | Required `claude-bridge` provider only | None |

`delegated-pi-loop` inside the child keeps the parent-disappearance watchdog active and keeps recursive `delegate_run` unavailable, while adding no delegate tool schema or orchestration guidelines to child context. After canonical resolution the validator requires the runtime list to equal exactly these five canonical entry files in this exact order; extra contained entries, missing entries, reordered entries, and alternate same-directory entry files all fail closed. Focused per-directory invariants keep their detailed first-failure diagnostics ahead of that exact-profile boundary.

### Invocation-local Fastlane

`fastlane/index.ts` is a fixed runtime entry. It adds no child tool schema. `delegate_run.fastlane` is optional and defaults to false. Only an explicit true passes `--fastlane` to runtime children, including every fresh fallback or replacement. Catalog preflight never loads Fastlane. Parent Fastlane state never supplies child intent. Requesting Fastlane increases subscription usage; ineligible routes continue normally.

The parent consumes only `setStatus` records with the fixed key `delegate-fastlane`. Exact `enabled` and `inactive` values become bounded configuration states; missing, cleared, malformed, or other values become `unknown` and clear confirmation. Arbitrary UI text, status errors, and provider or auth details never reach delegate status. Generic UI handling and dialog cancellation stay unchanged.

Confirmation resets at every new attempt, catalog transition, and replacement. Parked handlers discard dedicated status without killing an otherwise reusable child. Administrative model-switch status is discarded, including status before or after control responses. The existing whole-chunk drain and partial-record guards remain authoritative. Only active supervision for the verified route accepts prompt-scoped status on reuse; fresh startup status may confirm its known spawn route. Detached handlers cannot update a settled attempt. Fastlane publishes status before every provider request, even when unchanged, so a same-model fallback needs fresh confirmation rather than carrying parked state.

Accepted status renews RPC health only. It never renews accepted activity or structural progress, as required by ADR 0015. The `fastlane` marker appears in per-delegate call, progress, final, and list rendering only for requested, child-confirmed enabled configuration. Restored details use strict booleans and bounded state values. A final marker describes the final attempt's last confirmed configuration, not a still-running child. No child status is emitted onto the parent's `fastlane:state` bus or footer. Configuration does not guarantee payload injection, server acceptance, or speed; protected payload tiers stay unchanged.

### Separate catalog profile

Catalog preflight needs only the live model catalog. It disables extension, skill, prompt-template, theme, and context-file discovery and loads exactly the `openai-codex-aliases/index.ts` and `claude-bridge-provider/delegate-entry.ts` entry files, because the routed Codex alias providers and the `claude-bridge` provider come from extensions rather than Pi core. After canonical resolution the validator requires the catalog list to resolve to exactly these two canonical entries in this order; any additional, different, or reordered entry fails closed, as does every model-tool extension or the delegated child entry. Built-in providers continue to come from Pi core.

### Provider-only Claude Bridge entry

The `claude-bridge` provider comes from the `pi-claude-bridge` npm package under `agent/npm/node_modules/`, which is outside the extensions root and cannot be a policy entry. `agent/extensions/claude-bridge-provider/delegate-entry.ts` is a contained entry that imports the installed package by fixed relative path. The entry has these properties:

- It is not named `index.ts`, so parent discovery never loads it. The parent keeps loading the package through `agent/settings.json`.
- It passes the package an allowlisted API. Only `on` and `registerProvider` reach Pi; every other call, including `registerTool`, `registerMcpServer`, and `registerCommand`, is ignored. `getAllTools` returns a fresh empty list locally, without calling the host, so stock 0.12's legacy AskClaude warning cannot expose host tools or fail on an undefined result. Stock 0.12 contains no AskClaude tool; no separate AskClaude package is installed. The wrapper still suppresses tool registration from older packages.
- Registrations are held until the package's factory returns or resolves without error. If activation throws or rejects, nothing is registered, including hooks or a provider registered before the failure. If a registration call throws while held registrations are replayed, the ones already made are undone in reverse order with `unregisterProvider` (by the string name or the native provider's `id`) and the hook's unsubscribe function. This covers failures of the registration calls themselves. During Pi's initial load, `registerProvider` only queues the provider; Pi validates it later, after the entry has committed. A rejection at that point is reported through Pi's non-fatal extension-error channel (`register_provider`), not the entry's diagnostic. It leaves the bridge's hooks registered without the provider, so `claude-bridge/*` routes fail catalog preflight. The entry limits Pi registrations only. A failed activation can still leave the bridge's module-level state, such as its global stream key and `process.env` changes, inside that child process.
- If a project `.pi/claude-bridge.json` exists in the child's working directory at startup, the entry does not load the package. Historical 0.9.3 let that file override global bridge settings, including `pathToClaudeCodeExecutable` and `strictMcpConfig`. Installed stock 0.12 ignores project Bridge config, but the entry keeps the same refusal. In such repositories, `claude-bridge/*` routes still fail catalog preflight and the route chain moves on. This check is a startup safeguard only; see "Trusted repositories only" below.
- Every failure path the entry handles, including a missing package, a failed import, a failed activation, a registration call that throws during replay, or a project config, writes one stderr line of at most 300 characters and returns normally. Line breaks and other control characters in error text become spaces. The entry is loaded by every runtime child, so a bridge problem only makes `claude-bridge/*` routes unavailable and never stops a child on another route.
- The bridge reads the global `agent/claude-bridge.json` and runs Claude Code with the inherited environment. Children normally use the same Claude Code login as the parent, but Claude Code's own settings and environment decide the account, plan, and endpoint. For example, Anthropic environment variables can redirect the Claude Code process.
- Bridge upgrades require review of this entry: confirm the package still needs only `on` and `registerProvider`, and that no new config field or activation behavior widens the child boundary.

#### Trusted repositories only

The entry controls what the bridge registers in Pi. It does not sandbox the bridge or Claude Code. Historical 0.9.3 left Claude Code's `settingSources` unset for normal requests, allowing user, project and local hooks. Its compaction-summary path also re-read project `.pi/claude-bridge.json` after startup.

Installed stock 0.12 uses `settingSources: ["user"]` for ordinary queries and forces `outputStyle: "default"`. Project `.claude/settings.json` and `.claude/settings.local.json` are not loaded. Bridge config is global-only and read at activation, including for subsequent isolated summaries. User settings, user hooks and the inherited environment still affect Claude Code. Isolated native summaries use no settings sources, no tools, strict MCP config and no session persistence.

The user accepted trusted-repository use on 2026-10-15: `claude-bridge/*` routes remain approved for delegated children in trusted repositories only. Do not route delegates for an untrusted repository to `claude-bridge/*`. Stock 0.12 reduces project-controlled configuration exposure without a local package patch; it does not broaden this trust policy or remove the entry's project-config refusal.

#### Retention exception

`claude-bridge/*` delegates store conversation copies outside the supervised run directory. Installed stock 0.12 also persists session pointers, prompt/content digests and record IDs under `claude-bridge/sessions/` in Pi's agent directory, with 0700 directory and 0600 file permissions. This private metadata survives shutdown and reload; it is not a raw transcript and is not removed with delegated run artifacts. Concurrent bridge processes for the same Pi session are unsupported. The bridge imports the conversation into Claude Code session files, and Claude Code persists sessions by default, normally under `~/.claude/projects/`. Deleting the private Pi session or run artifacts does not delete these copies, and bridge debug or stream-recording environment variables can write more raw output. The same files already exist for parent sessions that use `claude-bridge`. This is an accepted exception to the delegated privacy boundary for `claude-bridge/*` routes only. Moving the copies to a per-run `CLAUDE_CONFIG_DIR` was rejected for now because that directory also holds the Claude Code login.

The final three-extension preparation verifies these unchanged loadouts through the actual policy: five ordered runtime extensions with seven active tools, and two catalog extensions with four core tools. No browser, Blackhole, AskClaude, retired tools or package skills load in either profile. Synthetic stock Bridge pointer tests stay within synthetic agent directories; no model-backed delegate or real Claude request is part of acceptance. The same checks pass against the installed files; see the [installation record](../changelogs/three-extension-upgrade-installation.md). Existing Pi processes still require a full manual restart.

### Runtime children keep context files

Runtime children do not pass `--no-context-files`. Delegates still receive the global `agent/AGENTS.md` policy and repository `AGENTS.md`/`CLAUDE.md` project instructions, which carry safety rules more important than the additional savings. Removing context files is deliberately out of scope.

### Orchestrator-selected candidate skills

`delegate_run` gains an optional `availableSkills` array parameter whose enum is built from the validated policy allowlist:

- the field means "make these approved skills discoverable to this delegate";
- Pi's two-stage progressive disclosure stays authoritative: the child sees only selected skills' catalog names and descriptions, and full `SKILL.md` bodies load only when the delegate decides its task needs them;
- omitted or empty means no skills are discoverable;
- selection is validated and resolved before manager admission, private artifact creation, or any child spawn; a defined non-array value fails with the exact bounded error `availableSkills must be an array of skill names`, and unknown or excluded names are rejected with the name only;
- duplicate requested names collapse and paths are emitted in policy order for deterministic child prompts;
- there is no arbitrary maximum count: selecting the complete allowed set is valid;
- the extension never reads, appends, or copies selected skill content, never forces `/skill:name` expansion, and never adds forced-load instructions.

Extension selection stays fixed by the policy. There is deliberately no model-controlled `availableExtensions`.

### Fixed selection across fallback and recovery

The runner builds one immutable resource selection per delegate invocation and reuses those exact argument arrays for every sequential route attempt, catalog preflight, and same-session report-recovery round. Provider fallback never changes the child's extensions or candidate skills. If a previously validated path disappears or is replaced by a symlink that resolves outside an approved root, argument construction and every catalog or runtime spawn re-resolve canonical identity, containment, and regular-file/directory/`SKILL.md` invariants and fail closed before the child command line exists; the immutable argument arrays stay byte-for-byte identical across attempts.

### Stability and privacy preserved

Routing policy and ordering, Oracle self-review prevention, role contracts, gate concurrency and waiver rules, deadlines, idle policy, output bounds, RPC framing, report recovery, terminal markers and typed reasons, restart-after-work notes, manager IDs and targeted cancellation, diagnostics schemas and privacy exclusions, and Git/hosted-service authorization rules are unchanged. Selected skill names never enter failure diagnostics, progress, rendering, or logs. `delegateEnvironment()` is unchanged: provider credentials inherit from the parent and stale parent session metadata stays scrubbed. Claude Code session files written for `claude-bridge/*` routes are the one documented exception; see "Retention exception" above.

### Parent retirement amendment; packages retained

No package is uninstalled or disabled. `agent/settings.json` keeps `pi-browser-harness` and every other configured package. It excludes the retained `codegraph/index.ts` and `context-mode/src/index.ts` extensions from normal parent discovery. The openSUSE migration removed the previously excluded `codegraph-upgrade.md` prompt and its redundant settings entry. Child isolation remains separately allowlisted.

Do not re-enable the retired resources, load them explicitly with `-e`, change child profiles to restore them, or bypass retirement with their CLIs. Use native file reads and bounded shell searches/history/diagnostics. Retain source, dependencies, indexes, state, and caches. Normal loading exclusions are not an OS security boundary. After user-authorized deployment, finish active children and restart fresh parent, child, and side sessions; do not reload or deploy during worktree preparation.

## Consequences

- The current delegated child exposes 7 model-visible tools: 4 core tools plus 3 from `web-search`, with only orchestrator-selected skill descriptions. Historical evidence: the inherited loadout measured 56 tools; original isolation measured 17, and the later pre-retirement profile had 18 (4 built-ins + 14 extension tools, after `web_code_search` was added). Those historical byte/token measurements were not rerun for retirement.
- The largest per-child reduction is the absence of `pi-browser-harness`: 38 `browser_*` tool schemas and the `pi-browser-harness` skill description disappear from every child.
- Excluded local extensions (`footer`, `theme-overrides`), package extensions (`pi-blackhole`, `pi-btw`, `pi-browser-harness`, `pi-cursor`), every project-local extension, and every future extension are absent from children unless explicitly added to the policy. `pi-claude-bridge` reaches children only through the provider-only entry.
- `claude-bridge/*` routes bill whatever account and plan Claude Code resolves, normally the parent's Claude subscription, and each child runs its own Claude Code process. The routes are approved for trusted repositories only. Repositories with a project `.pi/claude-bridge.json` cannot use these routes in delegates. Catalog preflight with the bridge entry measured about 1-2 seconds against the fixed 15-second catalog deadline.
- Risk accepted: excluding all project extensions also excludes project-specific safety hooks. The delegated role contract, global and project context files, process supervision, and separate mutation authorization remain the safety boundary. A future repository that requires a project safety extension in children must add it to the policy explicitly after review.
- Catalog preflight no longer exercises unrelated extensions, so an unrelated extension failure cannot spuriously fail a route catalog check; conversely, an alias extension failure now reports alias routes unavailable through the existing catalog behavior without any broad-discovery fallback.
- The `availableSkills` parameter enum adds a small one-time parent schema cost; the parent already carries the complete skill catalog and needs the exact machine-visible delegated allowlist.
- The policy adds a maintenance point: installing a new skill or extension requires an explicit `resources.json` update before delegated children can use it.

## Alternatives rejected

- **Deny selected extensions while keeping discovery:** rejected for child isolation because new installs would enter delegates automatically. The retirement amendment uses exact parent settings exclusions without replacing the strict child allowlist.
- **Uninstall `pi-browser-harness`:** rejected because the parent session still uses browser tools; child-only CLI isolation solves the delegate-context problem without changing global package state.
- **Give every delegate all non-excluded skills:** rejected as the default because it retains unrelated skill descriptions in every child; the orchestrator can still select the complete approved set when a task needs it.
- **Force every selected skill to load:** rejected because candidates are not requirements; forced full reads defeat progressive disclosure and can load irrelevant instructions.
- **Hard-cap selected skills:** rejected because task scope, not a fixed number, determines how many candidates are appropriate.
- **Let the model pass arbitrary skill paths:** rejected because it bypasses the approved boundary and lets project-controlled paths enter child startup.
- **Infer skills inside the extension:** rejected because keyword matching duplicates model reasoning and makes resource behavior less observable; the parent already has the complete catalog and task context.
- **Disable runtime context files:** rejected for this phase; project instructions and safety rules outweigh the savings.
- **Fall back to broad discovery when an explicit resource fails:** rejected because silent fallback negates the isolation guarantee.

## Validation

1. Extension suite including the resource-policy, duplicate-key-scope, canonical-profile identity/order, skill-selection, catalog-isolation, runtime-argv, fallback-stability, pre-spawn failure, and post-selection symlink-swap regressions.
2. Strict TypeScript with unused-symbol checks against installed Pi declarations.
3. No-inference real-Pi RPC resource probes with the production child resource arguments plus a temporary probe extension: tool names, skill names, provenance, context files, and command sources recorded to a private temporary file and deleted afterwards.
4. No-inference lean-catalog `pi --list-models` checks for every configured route.
5. Privacy and source scans plus `git diff --check`.
6. Paid inference only with separate explicit authorization.
