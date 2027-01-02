# pi-config

Personal Pi configuration for the Pi coding agent harness from [pi.dev](https://pi.dev).

This repository is a versioned snapshot of my global Pi agent setup. It tracks the configuration, local extensions, skills, prompts, themes, maintenance notes, and local patch records that make up my preferred Pi environment.

> This is **not** Raspberry Pi configuration. It is configuration for the Pi coding agent harness.

## What this repo contains

The tracked config root is `agent/`, which maps to the local Pi agent config directory.

| Path                       | Purpose                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `agent/settings.json`      | Main Pi settings: configured packages, enabled models, default provider/model, thinking level and transport. |
| `agent/claude-bridge.json` | Claude Bridge package config; keeps the provider installed while disabling the AskClaude delegate tool.              |
| `agent/AGENTS.md`          | Global agent instructions, communication preferences, safety defaults, and tool-routing rules.                       |
| `agent/extensions/`        | Local TypeScript Pi extensions.                                                                                      |
| `agent/skills/`            | Local runtime skills, references, scripts, and agent metadata.                                                       |
| `agent/prompts/`           | Slash-command prompt templates.                                                                                      |
| [`agent/themes/`](agent/themes/) | Active Latte and Mocha palettes for Pi’s automatic switching. |
| `archive/themes/`          | Inactive palettes outside Pi discovery.                                                                                 |
| `agent/pi-blackhole/`      | pi-blackhole config, local patch notes, and patch reapply helpers.                                                   |
| `agent/pi-btw/`            | Local pi-btw patch helper, notes, and offline regression tests.                                                     |
| `agent/pi-claude-bridge/`  | Historical Claude Bridge ordering repair notes. The pinned package needs no patch.                              |
| `docs/`                    | Config changelog, upgrade notes, ADRs, and skill maintenance docs.                                                   |
| `.gitignore`               | Boundary between tracked config and local-only runtime state, caches, secrets, and generated data.                   |

## First start on native openSUSE

**Native openSUSE uses the npm Pi 1.10.0 executable directly.** A fresh clone contains the settings and local sources. It does not include the installed npm packages, local account state or Google Cloud login. See the [migration record](docs/changelogs/opensuse-migration-dec-2026.md) for setup differences and offline checks.

**Use `pi --offline` for the first inspection of an empty profile.** A normal launch can install missing packages or replace mismatched pins with stock copies. Offline mode skips missing packages. It still runs local extensions, so use it only with a reviewed checkout.

Before normal use, verify the native package tree under `agent/npm/node_modules` against the [recorded package identities](docs/changelogs/pi-1.10.0-sequential-maintenance.md#package-cutover-and-rollback). Blackhole, BTW and Browser Harness need their local repairs. Claude Bridge uses the stock package. A matching version alone does not verify those repairs. See the [first-run checks](docs/changelogs/opensuse-migration-dec-2026.md#first-run-checks) for what to expect.

## Current settings snapshot

`agent/settings.json` is the main tracked settings file. The snapshot below describes the pinned selection; accounts remain unchanged.

Current defaults:

| Setting                | Value                       |
| ---------------------- | --------------------------- |
| Default provider       | `openai-codex`              |
| Default model          | `gpt-6.3-astra` |
| Default thinking level | `xhigh`                     |
| Theme                  | Pi default, no saved selection |
| Transport              | `websocket-cached`          |

The existing `enabledModels` selection and provider/account aliases remain authoritative in `agent/settings.json`. TUI mode remains `regular`; cache warming remains `off`.

Package pins:

- `npm:pi-blackhole@0.5.20`
- `npm:pi-btw@0.9.1`
- object-form `npm:pi-browser-harness@0.19.2` with `skills: []`, followed by the local [browser policy](agent/pi-browser-harness/policy.ts)
- `npm:pi-claude-bridge@0.13.3`

Cursor is not configured. OpenAI Codex account aliases are configured separately under `agent/extensions/openai-codex-aliases/`; the canonical provider and every alias keep independent stored credentials. Cache warming is explicitly `off` to avoid automatic provider requests.

Keep this section in sync whenever `agent/settings.json` changes.

## Context-cost accounting

The current startup/first-request context-cost snapshot lives in:

```text
docs/config-context-cost.md
```

It breaks down Pi system prompt, `AGENTS.md`, skill catalog, active tool schemas, prompt templates, extension commands, user prompt examples, and on-demand skill loads using local `tiktoken` `o200k_base` counts.

Its retirement note labels all token tables as historical. This worktree preparation does not remeasure tokens or run inference. Future measurements require separate authorization; do not present historical totals as the current retired-tool loadout.

## Global agent instructions

`agent/AGENTS.md` is the global behavior contract for sessions.

It defines:

- concise, direct communication preferences
- read-only mode as the default for analysis/review/investigation tasks
- guarded change mode for edits, commits, pushes, hosted-service mutations, and other persistent changes
- Git/version-control rules
- preferred file-reading and file-editing behavior
- Python tooling defaults around `uv`, `ruff`, and `ty`
- targeted native file reads and bounded shell searches, history, and diagnostics, with authenticated GitHub CLI routing and full unfiltered native Linear reads
- CodeGraph/Context Mode retirement and no-bypass guidance

Delegation-specific policy is deliberately absent: the parent receives the delegated workflow exactly once through the active `delegate_run` guidelines in `agent/extensions/delegated-pi-loop/instructions.ts`. The general `OVERRIDE:` mechanism in `AGENTS.md` is user-controlled instruction precedence, not a workflow step or permission that an agent may request. Delegated children load `AGENTS.md` without receiving parent delegation policy.

Project-local `AGENTS.md` or `CLAUDE.md` files may add more specific instructions. The most specific applicable instruction wins.

## Local extensions

Local extensions normally live under `agent/extensions/`. The [browser policy](agent/pi-browser-harness/policy.ts) loads as a local file in `packages` so it runs after Browser Harness. It tells the agent to check owned tabs before requesting setup and removes automatic recipe offers. Run the [browser policy check](docs/skills/pi-browser-harness-update-process.md#browser-policy-check) after changing the policy or upgrading the harness. `pi update` does not run it automatically.

| Extension          | Purpose                                                                                                                                               |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `codegraph/`       | Retained-but-retired source exploration extension. Excluded from normal loading; not an active tool capability. |
| `context-mode/`    | Retained-but-retired large-output extension. Excluded from normal loading; not an active tool capability. |
| `delegated-pi-loop/` | Disabled in the current settings. Native TypeScript `delegate_run` tool with persistent Pi RPC children, config-driven version-2 routing (role families derive from ordered `assignments` arrays in `routing.json`, with one normalized registry for validation, classification, contracts, and generated schemas/guidance), strict delegated child resource isolation with five fixed runtime extensions (Fastlane, then the provider-only Claude Bridge entry; catalog loads only the Codex alias and Claude Bridge provider entries), optional invocation-local `fastlane` (default off, increases subscription usage; call/progress/final/list indicators require child-confirmed enabled configuration), a read-only `delegate_model_catalog` lookup for exceptional one-run substitutions, renewable programmatic liveness with no total runtime ceiling (five-minute activity warning, ten-minute activity-idle stop, 15-minute structural-progress warning, and a renewable 45-minute gap between novel structural checkpoints), sequential operational fallback with live same-child continuation first and private persisted-session replacement for unusable children, bounded cleanup, schema 9 private run telemetry (failure diagnostics retain the exact final report up to 50 KiB with recognized terminal lines preserved and the watchdog-selected active `bash` command up to 4 KiB in `activeBashCommand`; both can contain secrets and stay local under 0700/0600 permissions, never in ToolResult data or rendering; metadata-only success records use `success-v9-` with 4,096-record retention, historical schema 3-8 files stay untouched, and the read-only percentile analyzer uses schema-9 completed samples), one same-session report recovery per route, and role isolation. Model-visible delegation text is centralized in `instructions.ts`: flat parent guidelines name their tool, children receive compact role prompts without parent workflow or mental time tracking, and failed attempts stop automatic advancement before the parent follows the user's ordinary next instruction without requesting special syntax. Direct Claude CLI delegation is removed; Claude-named models remain available through normal Pi providers. |
| `web-search/`      | `web_search` uses Gemini Helium with Parallel, then Exa, then direct Tavily search. It supports an API key or an [isolated Google Cloud login across projects](agent/extensions/web-search/README.md#isolated-google-cloud-login). `web_code_search` uses Firecrawl Developer and Exa Code. `fetch_contents` uses Firecrawl Scrape with Exa Contents as fallback. |
| `github-ci/`       | Read-only GitHub Actions run checks through `github_ci_wait`. |
| `footer/`          | Custom compact Pi TUI footer with git state, cwd, extension status, user-prompt waiting state, wall-clock timer, token/context usage, model, thinking glyph, and Fastlane indicator. |
| `fastlane/`        | Session toggle for eligible Codex Fast mode via `/fastlane`; publishes active state consumed by `footer`. Delegated children use runtime-only `--fastlane` when `delegate_run.fastlane` is explicitly true, with child-owned eligibility and protected tiers; parent/footer state stays unchanged.                                             |
| `openai-codex-aliases/` | Config-driven native provider aliases that keep separate Codex accounts, credentials, histories, and cached WebSocket identity. |
| `claude-bridge-provider/` | Delegated-child entry (`delegate-entry.ts`) that loads the installed `pi-claude-bridge` package so `claude-bridge/*` routes exist in delegates. Forwards only provider and hook registration (AskClaude never reaches a child), commits nothing if activation fails, and skips the bridge in repositories with a project `.pi/claude-bridge.json`. Claude Code still loads project `.claude/` settings and hooks, so use `claude-bridge/*` delegate routes in trusted repositories only (ADR 0010). Not auto-discovered: the parent loads the package through `agent/settings.json`. |

### Retained-but-retired CodeGraph and Context Mode

**CodeGraph and Context Mode remain retired in this configuration.** `agent/settings.json` excludes the retained entries with `-extensions/codegraph/index.ts` and `-extensions/context-mode/src/index.ts`. The CodeGraph upgrade prompt has been removed. The delegated runtime profile omits both extensions and requires exactly five entries in order: `delegated-pi-loop/index.ts`, `openai-codex-aliases/index.ts`, `web-search/index.ts`, `fastlane/index.ts`, and provider-only `claude-bridge-provider/delegate-entry.ts`. The two-entry catalog is unchanged.

Do not re-enable these resources, load them explicitly through CLI `-e` entries, alter child profiles to restore them, or bypass retirement with their CLIs. Use targeted native file reads and bounded shell searches/history/diagnostics instead. Preserve authenticated `gh` and the full unfiltered native Linear CLI exception. The extension sources remain in the repository. Retiring the prompt leaves local indexes and caches untouched.

Normal loading exclusions and model instructions are not an OS security boundary. Shell access can still execute programs; no absolute shell prevention is claimed. Synthetic Pi 1.10.0 parent discovery and RPC checks confirmed that these resources stay excluded. A Pi process started before an upgrade keeps its old modules in memory until it fully restarts.

Delegated implementation follows one small, independently reviewable increment per fresh delegate, with code and regression tests together. The parent checks and reviews each increment before assigning the next, then reviews the integrated task. Children use small edit-and-check steps and existing patterns. These are model instructions, not runtime size limits; routing, supervision, fallback, and report parsing are unchanged. See [ADR 0019](docs/adr/0019-delegated-incremental-implementation.md).

Delegated assignments require explicit tool-compatible execution and acceptance checks without silently relaxing user or project requirements. Child `policy_violation` covers material breaches and explicit project or assignment rules that make a procedural deviation terminal. Harmless corrected or rejected deviations require disclosure; completion still requires finished work and required checks, no material breach, and no terminal deviation rule. Failed or invalid required verification uses `verification_failure`; a policy preventing work before a breach uses `BLOCKED`/`policy_restriction`. Reasons are child self-reports, not runtime breach detection. Passing checks never erase material breaches, relax explicit acceptance rules, or relabel historical failures.

Delegated routing overrides follow the assigned profile's `overridePolicy` for every role, including Oracle: `allowed` or `rejected`, with omission defaulting to `allowed`. The shipped Oracle policy remains `rejected`; routes are unchanged. Overrides still require an explicit user or project operational request and a non-empty reason. Oracle self-review prevention checks configured profile models before selection, then every selected model, including overrides and fallbacks, before runner resource selection, artifacts, or children. Selection runs once; permissions and concurrency do not change.

Delegated fallback preserves one conversation across providers intentionally. Live reuse is primary. After positive cleanup of an unusable child, the selected route resumes the same private Pi session with `--session-dir` and an exact `--session` file. The run precreates an empty 0600 file under its 0700 artifact directory. Prompt preparation and history I/O finish before the final synchronous runtime-resource and session-metadata checks, in that order, immediately before every execution spawn. Finalization deletes this ephemeral run-scoped session. Session contents, path, and ID never enter telemetry or ToolResult data. Prompt success acknowledges acceptance, not persistence. After cleanup, an acknowledged replacement requires positive durable active-history verification before spawn. The check validates every parsed branch and projects the active branch using Pi 0.99.2's latest compaction boundary and latest `context_edit` per target. A null edit omits its target, and a replacement contributes only its validated content. Legacy `retainedTail` is validated but cannot make an assignment visible because Pi 0.99.2 ignores it; `firstKeptEntryId` controls retained ancestry, and a self-boundary retains none. A user string or array of only text blocks must concatenate exactly to the original built assignment or its canonical restart-note form; compacted-away ancestry and mixed image content do not count. Verified history selects the exact canonical continuation with no restart count. Valid history without the assignment uses the one context-free replay fail-safe on the same selected route: original assignment plus one restart note, cleared acknowledgement, one count increment, and attribution to the prior acknowledged supervised attempt. Unacknowledged live and fresh fallback resend the selected assignment prompt: the base assignment before degradation, or the same restart prompt with exactly one note after degradation. Rejection adds no increment or attribution. Invalid identity, unsafe structure, or history beyond fixed 64 MiB file, 4 MiB line, or 100,000 physical-record limits fails closed before spawn with a fixed sanitized error. Continuity does not guarantee exactly-once execution of interrupted side effects.

Extension-specific docs live inside the extension directories where available. Retained retired-extension docs describe historical behavior, not instructions to activate those extensions. Run local checks after extension edits; deploy and restart only when authorized. Later live reloads or runtime updates require separate user authorization.

## Themes

Run `pi` directly. The [`latte/mocha` setting](agent/settings.json) selects the light theme first and the dark theme second. Pi follows Kitty’s appearance changes automatically. On this desktop, **Super + Shift + T** switches between the two modes.

| Kitty appearance | Pi theme | Text | Terminal background |
| --- | --- | --- | --- |
| Light | [Latte](agent/themes/latte.json) | `#654735` | `#f9f5d7` |
| Dark | [Mocha](agent/themes/mocha.json) | `#b7ab90` | `#1d2021` |

Pi uses Kitty’s default foreground for plain replies and Markdown table borders. For styled text, edit `vars.text` in the matching Pi theme. Keep that value in sync with `foreground` in Kitty’s corresponding `light-theme.auto.conf` or `dark-theme.auto.conf` in SetupScripts. Pi stores its accent colors and tinted message and tool backgrounds in the JSON files.

The input border and [footer indicator](agent/extensions/footer/README.md) use the same seven thinking colors from `thinkingOff` through `thinkingMax`. **Shift + Tab** cycles the levels available for the current model. Bash mode uses its own border color and keeps the thinking indicator. To change a level, edit its color once in each active palette. The footer reads the same color from Pi when it renders. The [archived palettes](archive/themes/) supply the original colors for regression tests.

When restoring over an older installation, remove any [obsolete theme extension directories](docs/CHANGELOG.md#remove-the-two-legacy-theme-extensions) before starting Pi. Run `/reload` in an existing session after restoring the files. To preview Pi’s generated colors for one run, use `pi --use-theme system`.

## Prompt templates

Prompt templates live under `agent/prompts/`.

Current tracked prompts include:

| Prompt                  | Purpose                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `codex-review.md`      | Review code changes with structured Markdown findings and a strict correctness verdict.                                                              |
| `ts-split-module.md`    | Split a single monolithic TypeScript file into a documented multi-file module while preserving behavior and public API.                              |
| `ts-split-scope.md`     | Split and simplify a broader TypeScript scope, such as a package, directory tree, or project area, with staged analysis, planning, and verification. |

Prompt templates should be config-specific workflows that encode my preferred agent behavior. Avoid adding generic prompts that duplicate normal model capability.

## Local skills

Local skills live under `agent/skills/`.

This repo tracks skills as regular files. Runtime caches and project-local skill install targets are ignored, but `agent/skills/*` is intentionally tracked.

Important skill groups include:

- GitHub, Linear, PostHog, Directus Studio browser operation, and NotebookLM CLI workflows
- Firebase, Firestore, Firebase Auth, Firebase Hosting, Firebase App Hosting, Firebase Data Connect, and Genkit guidance
- Python tooling skills for `uv`, `ruff`, and `ty`
- database skills for Postgres and MySQL
- Figma and OpenAI-derived skills
- session handoff and local continuity workflows. Delegated Pi and Z.AI loops depend on the disabled delegated extension.
- skill creation and maintenance workflows

The canonical skill inventory and keep/slim/remove decisions live in:

```text
docs/skills/installed-skills-trim-verdict.md
```

### Hand off a code review

In the implementation session, ask **“Give me a fresh reviewer prompt.”** The [review-handoff skill](agent/skills/review-handoff/SKILL.md) returns a prompt you can paste into a new Pi session in the same checkout. It does not start the review. Use `/codex-review` instead if you want the current agent to review the code.

The prompt explains what the code should do, which changes to inspect, and what remains unverified. It asks for two read-only passes: first check correctness, then look for simpler ways to preserve the same behavior. The reviewer reports defects separately from optional simplifications.

After another round of edits, ask **“Refresh the reviewer prompt and focus on duplicate queries.”** The implementer checks the current changes again rather than reusing the previous scope.

## Skill maintenance policy

Before updating or installing skills, read:

```text
docs/skills/README.md
docs/skills/local-skill-update-invariants.md
docs/skills/skill-slimming-process.md
```

Then read the relevant `docs/skills/*-update-process.md` file.

Local policy:

1. Classify each skill as `keep it`, `make it slim`, or `remove it`.
2. Keep runtime `SKILL.md` files compact.
3. Move long examples, command catalogs, troubleshooting, and API details into `references/` or `docs/skills/`.
4. Preserve local safety gates, exact CLI/MCP workflows, hosted-service mutation guards, and project-specific conventions.
5. Add or update `agents/openai.yaml` when installing local skills.
6. Update the installed-skill inventory when the active skill set changes.
7. Validate skills before committing.

Do not restore retired skills unless the workflow is explicitly needed again.

## pi-blackhole config and local patches

pi-blackhole config lives in:

```text
agent/pi-blackhole/pi-blackhole-config.json
```

The observer, reflector and dropper use `openai-codex` first, then `google/gemini-helium`, then the active session model. The Google fallback uses Pi's Google credential or `GEMINI_API_KEY`, not the web-search extension's `gcloud` login.

Blackhole 0.5.20 reads `showPreCompactionMessage: false` from this file. Leave `PI_BLACKHOLE_SHOW_PRE_COMPACTION_MESSAGE` unset in the shell to use the tracked preference.

Local package patches are documented in:

```text
agent/pi-blackhole/LOCAL_PATCHES.md
```

Active patch notes currently cover:

- `compactAfterPercent` for auto-compaction thresholds
- Pi 0.84.1+ nullable provider-header preservation for Blackhole workers
- Pi 0.87.1 active `context_edit` projection for fresh Blackhole compaction input

The repaired `pi-blackhole@0.5.20` loads all three guarded repairs from `index.ts`. It keeps compaction, budget and quiet settings unchanged. Raw recall, history and prior summaries remain unchanged. Earlier public-provider and OM-auth repairs stay retired.

The `pi-btw@0.9.1` repair lets cancellation stop runtime credential synchronization. Its version-specific helper targets verified disposable TMPDIR source, never live `node_modules`. Optional SSH remains inactive.

`pi-browser-harness@0.19.2` needs the recipe-snapshot repair. The [browser skill](agent/skills/pi-browser-harness/SKILL.md#required-user-setup-gate) describes how to check access and when the user should run `/browser-setup`. Use the intended native browser profile. This setup does not select a Windows browser or set a debugging port.

Use stock `pi-claude-bridge@0.13.3`. It removes AskClaude and forwards Pi's whole system prompt as the Claude Code preset's append. Its old prompt-ordering repair remains retired; do not reapply a historical helper. User-only Claude settings remain. Trusted-repository delegation remains required.

Package reinstalls can overwrite Blackhole, BTW and Harness repairs. Review their `LOCAL_PATCHES.md` records, prepare verified private repaired copies, and recheck every sibling after a transaction. These preparation notes authorize no live helper or deployment.

### What to run after an extension change

From the repository root, run `npm test` with Node 22.19 or newer. This runs the offline web search, [palette](agent/tests/theme-palettes.test.mjs) and Linear suites and the npm package lookup checks. No `npm install`, Pi account or provider credentials are needed. The [Node migration guide](docs/changelogs/node-test-migration-dec-2026.md) lists the individual commands and compiler overrides.

With npm Pi available on PATH, run `node --test agent/tests/retired-extension-discovery.test.mjs agent/tests/retired-tool-guidance.test.mjs` in a fresh checkout. Run the [footer and native theme checks](agent/extensions/footer/README.md#testing) after changing colors or glyphs. The [npm host checks](docs/changelogs/node-test-migration-dec-2026.md#npm-package-discovery) use the installed Pi SDK by default. Once the verified packages are available under `agent/npm`, run `node --test agent/tests/retired-*.test.mjs` to include the offline package smoke test. The smoke test uses a disposable session to check reload, tree navigation and resume. It checks package identities and expected tools, not an exact tool count. It needs the installed packages, Node and Linux bubblewrap. Extension-owned suites stay with their extensions; the delegated loop discovers `tests/*.test.ts` through its `npm test` script.

Use the five current patch helpers only on disposable, verified package extractions. On upgrade, test the required behavior against the **unmodified** package first. If upstream now provides it, retire the helper and keep the relevant behavior check. Otherwise port the helper, verify the repaired bytes and rerun its behavior, refusal and repeated-application checks before copying anything. The [Pi 1.10.0 maintenance record](docs/changelogs/pi-1.10.0-sequential-maintenance.md) records the installed versions, verified package hashes and rollback steps.

When changing package pins in `agent/settings.json`, prepare and verify the matching package tree before starting Pi online.

[`agent/upgrade-checks/`](agent/upgrade-checks/README.md) holds checks for specific Pi upgrade environments, not everyday tests. Superseded patch scripts and older port tests remain in Git: `git show d752800:<old-path>` retrieves a file without restoring it into the live agent directory.

## Changelog and decisions

Use these docs to understand why the config looks the way it does:

| Path                | Purpose                                                                            |
| ------------------- | ---------------------------------------------------------------------------------- |
| `docs/CHANGELOG.md` | Human-readable timeline of local Pi config changes.                                |
| `docs/TODO.md`      | Deferred maintenance checks, including when to reconsider upstreaming local package fixes. |
| `docs/changelogs/`  | Detailed upgrade notes for specific Pi/package transitions, including the 0.80.3 → 0.80.6 recovery, 0.80.6 → 0.80.10 SDK migration, 0.80.10 → 0.82.1, 0.82.1 → 0.84.1, and 0.85.1 → 0.87.1 upgrades. |
| `docs/adr/`         | Architecture decision records for long-lived config choices.                       |
| `docs/skills/`      | Skill inventory, maintenance workflows, update processes, and retired-skill notes. |

Update `docs/CHANGELOG.md` for meaningful config changes, especially extension updates, package changes, skill inventory changes, and local patch changes.

## What should not be committed

The repo intentionally ignores local runtime state, caches, generated data, auth files, and secrets.

Do not commit:

- `agent/auth.json` and legacy `agent/oauth.json`
- local MCP server configuration and credentials in `agent/mcp.json`, `agent/mcp-auth.json` and `agent/mcp-oauth/`
- local error details in `agent/crashes.json`
- generated `agent/models-store.json` catalog state and machine-local `agent/trust.json`
- session and delegate-session logs
- local npm/package caches
- `.env` files
- private keys and certificates
- `.codegraph/` indexes
- temporary data, scratch files, logs, notes, and plans
- local agent install/cache directories such as `.agents/`, `.claude/`, `.codex`-style tool state, or generated skill lock files

`agent/settings.json` and `agent/models.json` are tracked. Keep credentials in the local auth store or environment. Review changes to both files before committing.

## Maintenance checklist

When changing this config:

1. Identify the config surface being changed: settings, instructions, extension, skill, prompt, theme, pi-blackhole, docs, or ignore rules.
2. Keep changes narrow and config-related.
3. Update the nearest local README or maintenance doc when behavior changes.
4. Update `docs/CHANGELOG.md` for meaningful changes.
5. For skill changes, follow `docs/skills/README.md`.
6. For pi-blackhole upgrades, review `agent/pi-blackhole/LOCAL_PATCHES.md`.
7. For extension changes, run the extension’s local checks when available.
8. Verify no runtime state, cache, auth file, or secret was added to git.

## README scope

This README documents this repository’s Pi configuration.

It should not duplicate general Pi documentation such as:

- how to install Pi
- generic Pi CLI commands
- generic package-management commands
- general skill/theme/extension tutorials
- public Pi documentation links unless they explain a local config choice

Those topics belong in Pi’s own docs, not in this config repo.
