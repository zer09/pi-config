# Crit commands and review data

Apply the [root action boundary](../SKILL.md#action-boundary) before using any command below. Load only the section needed for the requested operation.

## Reading comments

After an explicitly requested interactive round completes, read the finish prompt on stdout. It may embed unresolved comments as JSON instead of a review file path. Stderr carries `approved: true` or `approved: false`; missing output is not approval. Do not start a review to read existing comments.

The review file path is shown by `crit status`. Use `crit comments` for unresolved comments and `crit comments --json` for flat, structured agent input. Add `--all` to include resolved comments or `--plan <slug>` for a plan review. `crit comments [path]` accepts an explicit `review.json` or `.crit` directory. Review-level comments appear first.

When multiple sessions match the current directory and branch, headless commands refuse to guess. Use `crit status --json`, select the intended session, then pass `--session <id>` to `comment`, `comments`, `share`, `pull`, or `push`.

## Review file format

Persisted review JSON has three comment scopes:

- **Line comments**: tied to specific lines, stored in `files.<path>.comments`. An empty `scope` is omitted; explicit `scope: "line"` is also valid.
- **File comments** (`scope: "file"`): about a file overall, stored in `files.<path>.comments` with `start_line: 0` and `end_line: 0`.
- **Review comments** (`scope: "review"`): general feedback, stored in the top-level `review_comments` array.

Flattened `crit comments --json` output normalizes scopes to explicit `"line"`, `"file"`, or `"review"` values.

```json
{
  "review_comments": [
    {
      "id": "r_f1e2d3",
      "body": "Overall the architecture looks good",
      "scope": "review",
      "author": "User Name",
      "resolved": false,
      "replies": [
        { "id": "rp_b4a5c6", "body": "Thanks, addressed the minor issues", "author": "Pi" }
      ]
    }
  ],
  "files": {
    "path/to/file.go": {
      "comments": [
        {
          "id": "c_a1b2c3",
          "start_line": 5,
          "end_line": 10,
          "body": "Comment text",
          "quote": "the specific words selected",
          "anchor": "The sessions table needs a complete rewrite...",
          "author": "User Name",
          "resolved": false,
          "replies": [
            { "id": "rp_c7d8e9", "body": "Fixed by extracting to helper", "author": "Pi" }
          ]
        }
      ]
    }
  }
}
```

Field rules:

- `resolved`: `false` or **missing** both mean unresolved. Only `true` means resolved.
- `quote` (optional): the specific text the reviewer selected narrows scope within the line range. Focus changes on the quoted text rather than the entire range.
- `anchor` (line comments): full text of the commented lines when placed. When edits shift line numbers, locate content by anchor rather than trusting `start_line`/`end_line`.
- `drifted: true`: original content was removed or heavily rewritten. Line numbers are approximate at best.
- Unresolved comments may have `replies`. Read them before acting.

## Authoring comments

Use these commands only for user-requested local comment writes or replies. The review/file/line authoring forms below target code/file reviews, not live/HTML preview sessions; do not repurpose them for page comments.

```bash
# Review-level (general feedback)
crit comment --author 'Pi' '<body>'

# File-level (whole file, no line numbers)
crit comment --author 'Pi' <path> '<body>'

# Line (single line or range)
crit comment --author 'Pi' <path>:<line> '<body>'
crit comment --author 'Pi' <path>:<start>-<end> '<body>'

# Reply to an existing comment
crit comment --reply-to <id> --author 'Pi' '<body>'
```

- Pass `--author 'Pi'` so comments are attributed correctly.
- Single-quote the body. Double quotes break on backticks and shell metacharacters.
- Line numbers reference the file on disk (1-indexed), not diff line numbers. If the reviewed file changed, check the current text before posting. Use the ID printed for a new comment when confirming it.
- Reply bodies support Markdown. Use code fences and inline code where helpful.
- Only pass `--resolve` when the user explicitly asks. Never resolve proactively. The same rule applies to the `resolve` field in `--json` mode.

## Bulk commenting (3+ comments)

Use `--json` for atomicity (single write, no partial state) and speed (one process). The JSON can come from stdin or `--file <path>`:

```bash
# stdin — fine for short, single-line bodies:
echo '[
  {"body": "overall feedback", "scope": "review"},
  {"path": "session.go", "body": "restructure", "scope": "file"},
  {"file": "src/auth.go", "line": 42, "body": "Missing null check"},
  {"file": "src/auth.go", "line": "50-55", "body": "Extract to helper"},
  {"reply_to": "c_a1b2c3", "body": "Fixed — added null check"},
  {"reply_to": "r_f1e2d3", "body": "Done"}
]' | crit comment --json --author 'Pi'
```

For multi-paragraph bodies, prefer `--file`. A literal newline inside a `"body"` string breaks JSON parsing, and shell-quoted heredocs make this easy to introduce by accident. Write valid JSON with escaped newlines to a temp file using the file-edit tool, then:

```bash
crit comment --json --file /tmp/crit-bulk.json --author 'Pi'
```

`--file -` explicitly reads stdin.

Per-entry schema:

| Field | Type | Required | Notes |
|---|---|---|---|
| `file` / `path` | string | line/file comments | Relative path. `path` alone (no `line`) → file-level. |
| `line` | int/string | line comments | `42` or `"45-47"` |
| `end_line` | int | optional | Defaults to `line` |
| `body` | string | always | |
| `author` | string | optional | Per-entry override; falls back to `--author` |
| `scope` | string | optional | `"review"` / `"file"`; usually inferred |
| `reply_to` | string | replies | Comment ID (`c_…` or `r_…`) |
| `resolve` | bool | optional | Only when user explicitly asks |

Scope inference (when `scope` is omitted): `reply_to` → reply; no `file`/`path` and no `line` → review-level; `path` but no `line` → file-level; `file`/`path` + `line` → line.

## Multi-file disambiguation

Comment IDs belong to the selected session, but the same ID can collide across files. If `crit comment` errors with "comment found in multiple files", disambiguate with `--path`:

```bash
crit comment --reply-to c_a1b2c3 --path src/auth.go --author 'Pi' 'Fixed the null check'
```

In `--json` mode, set the `file` field on the entry. Review-level IDs (`r_…`) are globally unique and never need this.

## Plan-mode comments

Pass `--plan <slug>` from the review feedback prompt. Without it, `crit comment` targets the project review. Plans live under `plans/<slug>/` in Crit's state directory. On Linux, check `$XDG_STATE_HOME/crit` (default `~/.local/state/crit`) and the legacy `~/.crit` location. Do not migrate state to find a review.

```bash
crit comment --plan my-plan-2026-03-23 --reply-to c_a1b2c3 --author 'Pi' 'Updated the plan'
```

## GitHub PR / GitLab MR integration

`pull` updates the local review file and needs a request for that sync and target. `push` posts a PR/MR review and needs explicit instruction for that exact hosted action, target, and review event. A dry-run does not authorize a later push.

```bash
crit pull [number|url]                                  # Fetch PR/MR comments into the local review
crit push [--dry-run] [--event <type>] [-m <msg>] [number|url]
crit pull --forge github <number>                       # Select the requested GitHub provider
crit pull --forge gitlab <number>                       # Select the requested GitLab provider
crit pull --viewed [number|url]                         # Also merge files ticked viewed on the GitHub PR
crit push --viewed [number|url]                         # Also tick locally viewed files on the GitHub PR
```

`--viewed` is GitHub-only and opt-in. With `pull`, it writes viewed marks into the local review file. With `push`, it changes the PR's viewed state after the review posts, so it needs an explicit request beyond the review push itself. `push --dry-run --viewed` only previews. Crit does not push a file as viewed if it changed after being marked.

GitHub requires authenticated `gh`; GitLab requires authenticated `glab`, not `gh`. Use the `gh-cli` skill and authenticated `gh` for separate GitHub reads. Do not install CLIs or change authentication as a side effect.

Crit auto-detects the provider and PR/MR when omitted. Verify the host, repository/project, change request, and local review match the requested target. `--forge auto|github|gitlab` selects the provider for `pull` and `push`; do not guess across providers. Preserve `--session <id>` when selecting a local review.

`--event` values: `comment` (default), `approve`, `request-changes`. `-m` / `--message` adds a review-level body message and is required for `request-changes`. Approval and change-request events must match the user's explicit instruction.

When the user specifies a reviewed commit, preserve it with `push --commit <sha>` using the reviewed head, not a synthetic merge commit. GitHub records the review on that commit. GitLab refuses approval if it is no longer the merge request head. Stop on a mismatch rather than dropping the pin.

## Sharing

Publishing and unpublishing are separate hosted actions. Apply the root's exact-action and target gates before either operation.

Crit can send the repository root's directory name as `repo_name`, including on updates and HTML preview shares. Check the review's recorded working directory, not just the shell's current directory. Older reviews without a recorded directory and HTML previews use the current directory. Plan reviews and folders outside a repository omit the name. If the name is sensitive or outside the approved scope, stop before sharing.

```bash
crit share <file> [file...]                          # Upload and print URL
crit share --share-url <url> <file>                  # Select the authorized deployment
crit share --qr <file>                               # Also print QR code (terminal only)
crit share --org <slug> <file>                       # Share under an organization
crit share --org <slug> --visibility unlisted <file> # Org share with explicit visibility
crit share --preview <file.html>                    # Publish an HTML preview, not a dry-run
crit unpublish [file...]                            # Remove shared review
crit unpublish --share-url <url> [file...]           # Select the original deployment
```

- Relay the output after redacting secrets: copy the URL (and QR if used) into your response. Do not make the user search tool output.
- `--qr` is terminal-only. Skip it in mobile apps, web chat UIs, or anywhere Unicode block characters will not render correctly.
- `--org <slug>` shares under an organization. Visibility defaults to `organization` (members only). Override with `--visibility` (`organization`, `unlisted`, `public`).
- `--share-url` selects among configured `share_targets` or overrides the destination for one invocation. Multiple targets without a default require an explicit choice. Do not change configuration or authentication to make that choice. A CLI override takes precedence over `CRIT_SHARE_URL`; an empty `CRIT_SHARE_URL=` disables sharing unless a CLI override is supplied.
- `crit share --preview` publishes HTML; it is not an offline preview or dry-run. It honors `--org`, `--visibility`, and `--qr` and preserves the original HTML path. Apply the same publication gates.
- If a review file exists, comments for the shared files are included automatically. Include them when checking the authorized publication scope.
- Legacy reviews without `share_base_url` no longer fall back to the current/default deployment. If Crit cannot identify the originating deployment, stop. Rebinding with `crit share --share-url <url> <file...>` requires a configured target and separate authorization for that exact publication, included comments, destination, and visibility. It is not a read-only repair; the binding can persist even if publication fails. Do not add targets or change authentication as a workaround.
- An already-bound review rejects a different deployment. Moving it requires separately authorized unpublishing at the original deployment before separately authorized publication elsewhere.
- Unpublish uses the persisted delete token in the review file. Use `--share-url` for the intended non-default deployment; do not guess a different destination or expose the token. Do not send credentials or delete tokens to an unapproved deployment. If target resolution fails, Crit retains the token; report the incomplete deletion instead of clearing local share state or retrying another deployment.
