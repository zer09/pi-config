---
name: pp-posthog
description: "Access PostHog from Pi through the local `posthog-pp-cli`. Use for PostHog reads, feature flags, experiments, persons, dashboards, errors, events, LLM traces, cache hydration/sync/search, flag blast-radius or rollout checks, and when the user asks to query or check PostHog data."
---

# PostHog CLI

Use the local `posthog-pp-cli` for PostHog reads and carefully gated writes. PostHog is an external hosted service: stay read-only unless the user explicitly requests the exact create, update, delete, import, bulk update, or other remote mutation.

## Core rules

- Verify the binary before use: `command -v posthog-pp-cli && posthog-pp-cli --version`.
- If missing, stop and report the missing Go installation. Do not switch to `posthog-cli` or an npm installer. Reinstallation requires explicit approval and the reviewed Go pin in the maintenance guide.
- Verify connectivity with `posthog-pp-cli doctor` only within an authorized authenticated-read task. For offline maintenance, use version and help checks only. Do not print tokens, OAuth headers, config secrets, cookies, `api_token`, or full config files.
- For authorized live identity and project reads, use `--data-source live` to prevent fallback to unfiltered cached rows. For offline requests, skip connectivity and identity calls. Verify the cache belongs to the intended project before using it, or stop if scope is unclear.
- Prefer `--agent` for read-only commands. Use `--select` for output filtering only when the subcommand's `--help` defines that meaning; see the [command reference](references/commands.md#project-scoped-reads) for the events exception.
- Do not print raw `users retrieve @me` output. It can include email and team tokens; parse only the fields needed, usually `.results.team.project_id`.
- `posthog-pp-cli sync` reads from PostHog and writes local SQLite. Run it only for a requested sync, hydration or refresh. An offline search alone does not authorize it.
- For remote mutations, do a `--dry-run` first when supported and ask for confirmation unless the user has already requested that exact mutation. Remember `--agent` includes `--yes`, so do not use it casually on destructive commands.
- Never automatically replay a write after an ambiguous transport or 5xx failure. Inspect the target state before any separately authorized retry; the write may already have succeeded.

## Live read workflow

1. Check health:
   ```bash
   posthog-pp-cli doctor
   ```
2. Resolve the current project ID without printing the full user response:
   ```bash
   tmp=$(mktemp)
   trap 'rm -f "$tmp"' EXIT
   posthog-pp-cli users retrieve @me --data-source live --agent > "$tmp"
   project_id=$(jq -r '.results.team.project_id // .team.project_id' "$tmp")
   ```
3. Inspect help before syntax-sensitive commands:
   ```bash
   posthog-pp-cli --help
   posthog-pp-cli projects feature-flags list --help
   ```
4. Run bounded reads with `--agent` and help-confirmed output filtering:
   ```bash
   posthog-pp-cli projects feature-flags list <project_id> --data-source live --limit 20 --agent --select id,key,active
   ```

## Cache and offline analysis

Hydrate or refresh the local cache when the user asks:

```bash
posthog-pp-cli sync --agent
```

Parse the final `sync_summary` and summarize warning counts instead of dumping all output. Expected non-fatal warnings include denied scopes for resources the token cannot read.

Check [local cache scope](references/commands.md#cache-hydration-search-and-local-analytics) before using local data. Project paths and page limits do not constrain cached resource lists.

```bash
posthog-pp-cli search "checkout" --data-source local --agent --limit 20
posthog-pp-cli analytics --type users --agent
```

## Command reference

Read [commands](references/commands.md) for tested command shapes, feature-flag safety recipes, local cache/search usage, and known command-surface drift.

Important local note: installed CLI versions may differ from the generated README. If a README command fails, trust `posthog-pp-cli --help` and `posthog-pp-cli api` from the installed binary. Treat `posthog-pp-cli which` as a fuzzy discovery hint and verify its suggestions with `--help` before use.

## Maintenance

Update this Local Skill using `../../../docs/skills/pp-posthog-update-process.md`. Preserve the local invariants in `../../../docs/skills/local-skill-update-invariants.md`, keep hosted-service safety gates in this runtime file, and keep longer command catalogs in `references/`.
