# pp-posthog command reference

Use these as starting points, then inspect `--help` on the installed binary because Printing Press command surfaces can drift.

## Current release safety notes

The installed CLI is `posthog-pp-cli 2026.12.1`, built from stamped release-ledger commit `e8cc18b0de384a41b6cd6cff3966cb641cad1ad6`. The ledger records `0d75409ead0c6fd42e2adcdd6cdb3db606a7a341` as the source commit, not the stamped build commit. The 2026.9.1 safety behavior below still applies.

- Ambiguous transport and 5xx retries are limited to GET, HEAD, and OPTIONS. Other methods are not replayed on these failures; bounded authentication and rate-limit recovery remain available. Do not replay an ambiguous write without checking the target state and obtaining authorization for the retry.
- Path parameters are percent-encoded, including special handling for `.` and `..` values.

## Health and identity

`doctor` and identity reads contact PostHog. Use only version and help checks during offline maintenance.

```bash
posthog-pp-cli --version
posthog-pp-cli doctor
posthog-pp-cli users retrieve @me --data-source live --agent --select id,uuid,is_staff
```

For the current project ID, pipe the response directly to `jq`. Never print or save the full response because it can contain email and team tokens. Stop if the CLI fails or the response lacks a single positive project ID.

```bash
project_id=$(
  set -o pipefail
  posthog-pp-cli users retrieve @me --data-source live --agent |
    jq -ers 'select(length == 1) | .[0] | (.results // .) | .team.project_id |
             tostring | select(test("^[1-9][0-9]*$"))'
) || exit 1
```

## Discover commands

```bash
posthog-pp-cli --help
posthog-pp-cli api
posthog-pp-cli api projects
posthog-pp-cli projects feature-flags list --help
```

Known drift confirmed on `posthog-pp-cli 2026.12.1`: top-level `organizations` and `query` commands remain absent from the installed binary, despite historical examples. Use `projects ...`, `users ...`, `api`, and `--help` from the installed binary. The `which` command uses fuzzy matching and may omit the direct CRUD namespace; treat its results as hints and verify them with `--help`.

## Project-scoped reads

Most resource commands need `<project_id>`. Verify it against the requested target. Do not substitute the current project for a different requested project.

```bash
posthog-pp-cli projects feature-flags list <project_id> --data-source live --limit 20 --agent --select id,key,active,created_at
posthog-pp-cli projects events list <project_id> --data-source live --limit 20 --agent
posthog-pp-cli projects insights list <project_id> --data-source live --limit 20 --agent --select id,name,short_id
posthog-pp-cli projects dashboards list <project_id> --data-source live --limit 20 --agent --select id,name
posthog-pp-cli projects experiments list <project_id> --data-source live --limit 20 --agent --select id,name,feature_flag_key
posthog-pp-cli projects persons list <project_id> --data-source live --limit 20 --agent --select id,distinct_ids,created_at
```

Exception: `projects events list --select` is an experimental JSON-serialized array of HogQL query expressions sent to the API, not the root's comma-separated output-field selector. Do not use it to filter output fields; check the subcommand's `--help` for flag meanings.

## Feature flag safety

Verify the target project before checking flags. Without `--project` the CLI can choose the first organization project, not the intended one.

```bash
posthog-pp-cli flags blast-radius --project <project_id> --key <flag-key> --agent
posthog-pp-cli flags rollout-health --project <project_id> --key <flag-key> --window 24h --agent
posthog-pp-cli flags stale --project <project_id> --days 60 --agent --select stale_flags.key,stale_flags.days_since_last_use
```

The stale report nests each flag under `stale_flags`. Check the selected project and report before proposing a change.

## Cache hydration, search, and local analytics

The default `auto` mode can cache successful API reads and fall back to local data on network errors. Cached resource lists ignore project paths, endpoint filters and page limits. Version 2026.12.1 removed the implicit 200-row cap, so a local list can return every cached row of that type. Do not rely on `--limit` or field selection to isolate a project.

For offline work, verify project scope independently and bound the output. Stop if you cannot establish scope. Local search still has its own result limit. For grouped analytics, `--limit` caps the displayed groups, not the rows analyzed. Run `sync` only when the user requests cache hydration.

```bash
posthog-pp-cli sync --agent
posthog-pp-cli sync --latest-only --agent
posthog-pp-cli search "checkout" --data-source local --agent --limit 20
posthog-pp-cli analytics --type users --agent
posthog-pp-cli analytics --type organizations --agent
```

Summarize `sync_summary` and warning counts. Permission warnings for unavailable resources are often non-fatal if the summary reports successful resources.

## Compound analysis

```bash
posthog-pp-cli dashboard health --stale-days 7 --agent
posthog-pp-cli experiments pre-check --agent
posthog-pp-cli persons at-risk --cohort <cohort-id> --silent-days 14 --agent
posthog-pp-cli events property-drift <event-name> --agent
posthog-pp-cli llm cost-attribution --flag <flag-key> --since 2026-01-01 --agent
```

These commands may require synced local data or project-specific identifiers. If results look empty, check connectivity and project selection within the authorized read scope. Hydrate with `sync` only when the user requests local caching.

## Remote mutation gate

Examples of commands that mutate PostHog and require exact user instruction: `create`, `update`, `partial-update`, `destroy`, `bulk-delete-create`, `bulk-update-tags-create`, `import`, invite redemption, and user-home-settings changes.

For mutations:

1. Verify target project/resource IDs.
2. Run `--dry-run` where supported.
3. Ask for explicit confirmation unless already provided.
4. Avoid printing payloads containing secrets or PII.
5. Read back the target and report the observed result. If a transport or 5xx failure leaves the outcome uncertain, report that uncertainty instead of repeating the write.
