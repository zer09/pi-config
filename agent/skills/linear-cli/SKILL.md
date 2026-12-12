---
name: linear-cli
description: "Manage Linear from the terminal with the local `linear` CLI. Use for reading/searching issues, teams, users, projects, cycles, labels, documents, and GraphQL API data, or for drafting/running Linear mutations only when the user explicitly requests the exact hosted-service write."
---

# Linear CLI

Use the local `linear` command for Linear reads and carefully gated writes. Linear is an external hosted service: stay read-only unless the user explicitly requests the exact create, update, delete, comment, assign, label, attach, link, relation, close, reopen, auth, or other mutation.

## Core rules

- Prefer the installed `linear` command. If the npm launcher lacks its native `node_modules/.bin_real/linear` beside `run-linear.js`, even `--version` downloads it. Stop and report the missing executable rather than installing or switching tools.
- Run read commands with direct `bash` so the complete Linear response enters agent context. Do not intentionally summarize, filter, or bound the issue response before it enters agent context. If the native tool hard-truncates an unusually large response, retrieve the explicit missing sections with the Linear CLI rather than Context Mode.
- Never use `ctx_batch_execute`, `ctx_execute_file`, or `ctx_search` for Linear output or recovery.
- Before any mutation, verify the target identifier, team/project/workspace, command, flags, and body file. If the user did not request that exact mutation, provide a command draft instead of running it.
- Do not log in, refresh credentials or log out without explicit authorization. OAuth logout revokes the token remotely unless `--local-only` is used. Do not install upstream skills or hooks over local policy.
- Never print tokens. `linear auth token` writes a secret to stdout; do not run it in a way that enters the transcript, logs, shell history, or committed files.

## Syntax and identifier discovery

Bundled command references match Linear CLI 4.1.0. Resolve command syntax in this order:

1. Open the smallest bundled family reference, such as [issue](references/issue.md), and use its documented signature and flags.
2. Construct the command from that reference.
3. Consult live `linear <command> --help` when the reference lacks the needed command or option, the installed CLI version differs from the generated references, or Linear rejects the documented syntax.

Establish the installed version once when it is not already known:

```bash
linear --version
```

Use `linear team list` or project/cycle list commands to resolve identifiers before writes. Some commands infer team from repository config, but mutations require an explicitly verified target.

## Hosted mutation guard handling

When a Linear mutation is blocked with a message that begins `Hosted-service mutation blocked: Linear ...`, treat it as an expected Pi hosted-service mutation guard block, not as a Linear CLI, issue, GraphQL, or reference problem.

- Do not load `references/issue.md` or other command references solely to diagnose that guard block.
- Read the exact `/authorize-hosted-mutation ...` command from the blocked warning.
- Ask the user whether to authorize and retry that exact blocked Linear mutation. Include the exact authorization command and target/action in the question.
- After authorization is granted, retry the unchanged blocked command within 10 minutes. If the retry then fails with a non-guard Linear error, load the smallest command reference needed.

## Reference navigation

Open the smallest command-family reference directly. Use [commands](references/commands.md) as the family index when the relevant family is unclear:

- [api](references/api.md) - Send a raw GraphQL request to the Linear API
- [auth](references/auth.md) - Log in to workspaces and manage their credentials
- [config](references/config.md) - Generate project config, check it or inspect template preferences
- [cycle](references/cycle.md) - View team cycles
- [document](references/document.md) - Manage documents
- [initiative](references/initiative.md) - Manage initiatives
- [initiative-update](references/initiative-update.md) - Post and list initiative status updates
- [issue](references/issue.md) - Manage issues
- [label](references/label.md) - Manage issue labels
- [markdown](references/markdown.md) - Linear-flavored Markdown: mentions, issue references and collapsible sections
- [milestone](references/milestone.md) - Manage project milestones
- [project](references/project.md) - Manage projects
- [project-update](references/project-update.md) - Post and list project status updates
- [schema](references/schema.md) - Print the Linear GraphQL schema
- [skill](references/skill.md) - Teach coding agents to use linear
- [team](references/team.md) - Manage teams
- [template](references/template.md) - Browse issue, project and document templates
- [user](references/user.md) - List workspace members

For curated organization workflows, see [organization-features](references/organization-features.md).

## Issue and comment content

For Markdown descriptions or comment bodies, prefer file-based flags:

```bash
linear issue create --title "<title>" --description-file <description.md>
linear issue update <ISSUE-ID> --description-file <description.md>
linear issue comment add <ISSUE-ID> --body-file <comment.md>
```

Use inline `--description` or `--body` only for simple one-line text. File flags preserve formatting, avoid shell escaping issues, and prevent literal `\n` from appearing in Linear.

For mentions and collapsible sections, read [markdown](references/markdown.md). Mentions require a plain Linear URL, not `@name` or a Markdown link. Resolve people within the relevant team first; confirm before widening the search to the workspace.

Known gotchas:

- `document create` requires exactly one attachment target. See [document](references/document.md) for target flags, including cycle/team scoping.
- Use `--add-label` or `--remove-label` to change selected labels without replacing the full set. Repeated `--label` flags replace the full label set.
- `issue list` was removed. Use `issue mine` for your issues (default state: unstarted, default sort: priority) or `issue query` for filtering and search. Verify the team and assignee scope. `--no-pager` works on both, not on `project list`.
- Supply explicit issue IDs. Only use `@git` or `@jj` when repository inference is intended. `issue view --json` returns an object for one resolved issue and an array for several. `--limit` accepts a positive number or `all`, not `0`.
- `issue start` changes status only. `issue git start` and `issue jj start` also change the local repository. `issue create --start` assigns and starts the new issue without creating a branch. Require authorization for each effect, including restoring deleted issues with `issue unarchive`.
- `issue gh pull-request` invokes `gh pr create`. Load `gh-cli` and require exact approval. Pass gh flags after `--`; without an explicit `--head`, gh may offer to push or fork. Do not authorize either implicitly.
- Exit 2 indicates incorrect usage, 3 not found, 4 authentication failure and 5 unavailable. Check the error and current state before retrying a write.
- For an image that should render inline, use `linear issue comment add <ISSUE-ID> --attach <image-path>`; `linear issue attach` creates a sidebar link attachment.

## GraphQL fallback

Prefer first-class CLI commands. Use `linear api` only when the CLI does not expose the needed read or mutation.

```bash
linear schema
```

The initial `linear schema` response must enter agent context through direct `bash` before any filtering or storage. Do not redirect, pipe, or filter the initial schema output, and never use Context Mode for it.

Pass GraphQL queries with variables through heredoc stdin, especially when a query contains non-null markers such as `String!`:

```bash
linear api --variable teamId=<team-id> <<'GRAPHQL'
query($teamId: String!) { team(id: $teamId) { name } }
GRAPHQL
```

For JSON processing, the complete `linear api` read response must enter agent context through direct `bash` before any derived-field processing or temporary-file storage. Do not pipe, redirect, summarize, filter, or bound the initial read so only partial output reaches context. If the harness hard-truncates the output, retrieve the explicit missing sections with narrower or paginated Linear API queries, never Context Mode. Avoid direct `curl` unless full HTTP control is required and the user explicitly requested the operation.

## Maintenance

Update this Local Skill using `../../../docs/skills/linear-cli-update-process.md`. Preserve the local invariants in `../../../docs/skills/local-skill-update-invariants.md` and keep generated command catalogs in `references/`, not in this runtime file.
