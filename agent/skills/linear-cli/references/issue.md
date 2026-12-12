# issue

> Manage issues

## Usage

```
Manage issues

Usage: linear issue [OPTIONS] <COMMAND>

Commands:
  mine           List issues, assigned to you by default
  query          Find issues by filters or full-text search
  view           Show one or more issues
  create         Create an issue
  update         Update an issue
  delete         Delete an issue (moves it to the trash)
  archive        Archive an issue
  unarchive      Unarchive an issue, or restore it from the trash
  start          Move an issue to its team's first started status
  complete       Move an issue to its team's completed status
  cancel         Move an issue to its team's canceled status
  git            Work on issues in a git repository
  jj             Work on issues in a jj repository
  id             Print the issue IDs an issue argument resolves to
  title          Print an issue's title
  url            Print an issue's URL
  describe       Render an issue's commit message with templates.commit_description
  gh             Open GitHub pull requests for issues
  comment        Add, list, edit, and delete comments on an issue
  attach         Upload a file and attach it to an issue
  link           Link a URL to an issue
  relation       Manage relations between issues, like blocks and duplicates
  agent-session  Inspect agent sessions on an issue
  help           Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Issue references:
  Wherever a command takes an ISSUE (and for --parent and document
  --issue), `@git` and `@jj` read it from the repository instead. Nothing is read from the
  repository
  otherwise.
  @git  the first issue ID in the current git branch's name
  @jj   every issue named by the `Linear-issue` trailers of the changes in
        trunk()..@ (refused when trunk() is the root commit)
  The issues a reference names are printed on stderr before anything is
  sent. A command that acts on one issue refuses a reference that names
  several. In PowerShell, quote them: '@git'.
```

## Subcommands

### agent-session

> Inspect agent sessions on an issue

```
Inspect agent sessions on an issue

Usage: linear issue agent-session [OPTIONS] <COMMAND>

Commands:
  list  List an issue's agent sessions
  view  Show an agent session and its activity
  help  Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### agent-session subcommands

##### list

```
List an issue's agent sessions

Usage: linear issue agent-session list [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
      --limit <LIMIT>
          Maximum number of sessions to show (a number or `all`)

          [default: all]

  -j, --json
          Print JSON

      --status <STATUS>
          Show only sessions with this status

          [possible values: pending, active, complete, awaiting-input, error, stale]

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### view

```
Show an agent session and its activity

Usage: linear issue agent-session view [OPTIONS] <SESSION>

Arguments:
  <SESSION>
          Agent session ID

Options:
  -j, --json
          Print JSON

      --no-pager
          Do not page long output

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### archive

> Archive an issue

```
Archive an issue

Linear archives closed issues on its own, so prefer closing an issue (`issue update --state`) and
letting auto-archive run, or `issue delete` to trash it. Archived issues drop out of mine, query,
and search results unless --include-archived is passed. See
https://linear.app/docs/delete-archive-issues

Usage: linear issue archive [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; required unless a --bulk option is given

Options:
  -y, --yes
          Do not ask for confirmation

      --bulk [<IDS>...]
          Act on several issue IDs at once instead of one (IDs only: not @git or @jj)

      --bulk-file <FILE>
          Read the IDs from a file, one per line

      --bulk-stdin
          Read the IDs from stdin, one per line

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### attach

> Upload a file and attach it to an issue

```
Upload a file and attach it to an issue

The file is listed in the issue's sidebar; images do not render inline. To show an image in the
conversation, use `issue comment add --attach`.

Usage: linear issue attach [OPTIONS] <ISSUE> <FILE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

  <FILE>
          File to upload

Options:
  -t, --title <TITLE>
          Attachment title [default: the file name]

  -c, --comment <TEXT>
          Also add a comment with this text, linked to the attachment

      --public
          Make the upload public instead of visible to workspace members only

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### cancel

> Move an issue to its team's canceled status

```
Move an issue to its team's canceled status

An issue that is already canceled is left as it is. When the team has several canceled statuses,
name one with `issue update --state`.

Usage: linear issue cancel [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### comment

> Add, list, edit, and delete comments on an issue

```
Add, list, edit, and delete comments on an issue

Usage: linear issue comment [OPTIONS] <COMMAND>

Commands:
  add        Comment on an issue, or reply to a comment
  list       List an issue's comments
  update     Edit a comment
  delete     Delete a comment
  resolve    Resolve comment threads
  unresolve  Reopen resolved comment threads [alias: reopen]
  help       Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### comment subcommands

##### add

```
Comment on an issue, or reply to a comment

Images uploaded with --attach render inline.

Usage: linear issue comment add [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -b, --body <TEXT>
          Comment text, in Markdown

      --body-file <FILE>
          Read the comment from a Markdown file (- for stdin)

  -p, --reply-to <COMMENT>
          Reply to this top-level comment (by ID)

          [alias: --parent]

  -y, --yes
          Do not ask for confirmation

  -a, --attach <FILE>
          Upload a file and link it in the comment (images render inline); repeatable

      --public
          Make uploaded files public instead of visible to workspace members only

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Linear Markdown: use plain Linear URLs for mentions and issue references, not
bare issue IDs, `@name`, `@[Name](id)` or `[Name](url)`. Get a person's URL from
the `url` field of `linear team members <TEAM> --json`, or an issue's from
`linear issue url <ID>`.
Run `linear markdown` for collapsible sections and the full reference.
```

##### delete

```
Delete a comment

Usage: linear issue comment delete [OPTIONS] <COMMENT>

Arguments:
  <COMMENT>
          Comment ID

Options:
  -y, --yes
          Do not ask for confirmation

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### list

```
List an issue's comments

Usage: linear issue comment list [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
      --limit <LIMIT>
          Maximum number of comments to show (a number or `all`); with --resolved or --unresolved it
          counts the comments left, so it can cut a thread short

          [default: all]

      --resolved
          Show only resolved threads, with their replies

      --unresolved
          Show only open threads, with their replies

  -j, --json
          Print JSON

      --no-pager
          Do not page long output

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### resolve

```
Resolve comment threads

Name each thread by its top-level comment's ID, as `issue comment list --json` shows it. A reply's
ID is refused, and the error names its thread's top-level comment. Nothing is asked before
resolving. A thread that is already resolved is left as it is, unless --with names a different
reply.

Usage: linear issue comment resolve [OPTIONS] [COMMENT]...

Arguments:
  [COMMENT]...
          Top-level comment ID of each thread to resolve

Options:
      --with <REPLY>
          Record this reply as the one that resolved the thread (one thread only)

          [alias: --resolving-comment]

      --bulk [<IDS>...]
          More comment IDs; IDs from every source are combined

      --bulk-file <FILE>
          Read the IDs from a file, one per line

      --bulk-stdin
          Read the IDs from stdin, one per line

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### unresolve

```
Reopen resolved comment threads

Name each thread by its top-level comment's ID, as `issue comment list --json` shows it. A reply's
ID is refused, and the error names its thread's top-level comment. A thread that is already open is
left as it is.

Usage: linear issue comment unresolve [OPTIONS] [COMMENT]...

Arguments:
  [COMMENT]...
          Top-level comment ID of each thread to reopen

Options:
      --bulk [<IDS>...]
          More comment IDs; IDs from every source are combined

      --bulk-file <FILE>
          Read the IDs from a file, one per line

      --bulk-stdin
          Read the IDs from stdin, one per line

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### update

```
Edit a comment

Usage: linear issue comment update [OPTIONS] <COMMENT>

Arguments:
  <COMMENT>
          Comment ID

Options:
  -b, --body <TEXT>
          New text, in Markdown

      --body-file <FILE>
          Read the new text from a Markdown file (- for stdin)

  -y, --yes
          Do not ask for confirmation

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Linear Markdown: use plain Linear URLs for mentions and issue references, not
bare issue IDs, `@name`, `@[Name](id)` or `[Name](url)`. Get a person's URL from
the `url` field of `linear team members <TEAM> --json`, or an issue's from
`linear issue url <ID>`.
Run `linear markdown` for collapsible sections and the full reference.
```

### complete

> Move an issue to its team's completed status

```
Move an issue to its team's completed status

An issue that is already completed is left as it is. When the team has several completed statuses,
name one with `issue update --state`.

Usage: linear issue complete [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### create

> Create an issue

```
Create an issue

Usage: linear issue create [OPTIONS]

Options:
  -t, --title <TITLE>
          Issue title

  -d, --description <DESCRIPTION>
          Issue description, in Markdown

      --description-file <FILE>
          Read the description from a Markdown file (- for stdin)

      --team <TEAM>
          Team (key, name, or ID); defaults to the configured team

  -a, --assignee <USER>
          Assignee: a username, email, name, or @me

      --delegate <AGENT>
          Delegate the issue to an agent: its username, email, name, or ID

          The delegate is an agent user working on the issue, separate from the assignee.

  -s, --state <STATE>
          Workflow state, by name or type

  -p, --priority <PRIORITY>
          Priority, by name or number (0 none, 1 urgent to 4 low)

          [possible values: none, urgent, high, medium, low]

      --estimate <POINTS>
          Estimate, in points

  -l, --label <LABEL>
          Label; repeat for several labels

      --due-date <DATE>
          Due date (YYYY-MM-DD)

      --parent <ISSUE>
          Parent issue: an ID like ENG-123, a URL, @git or @jj

      --project <PROJECT>
          Project (ID, slug, or name)

      --milestone <MILESTONE>
          Project milestone (ID, or name with --project)

      --cycle <CYCLE>
          Cycle: a name, number, `active`, `next`, `previous`, or an offset like +1 or -1

      --template <TEMPLATE>
          Start from this issue template (name or ID) instead of the team's default

          The team's templates and workspace templates are searched. The template fills in anything
          you do not pass: flags override it, --label adds to its labels, and --description replaces
          its body. With a template, --title is optional.

      --no-use-default-template
          Do not apply the team's default template

      --start
          Create the issue in the team's first started status, assigned to you

  -i, --interactive
          Ask for every field instead of taking them as flags

          Only --parent and --project can be combined with it.

  -y, --yes
          Do not ask for confirmation

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Linear Markdown: use plain Linear URLs for mentions and issue references, not
bare issue IDs, `@name`, `@[Name](id)` or `[Name](url)`. Get a person's URL from
the `url` field of `linear team members <TEAM> --json`, or an issue's from
`linear issue url <ID>`.
Run `linear markdown` for collapsible sections and the full reference.
```

### delete

> Delete an issue (moves it to the trash)

```
Delete an issue (moves it to the trash)

Usage: linear issue delete [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; required unless a --bulk option is given

Options:
  -y, --yes
          Do not ask for confirmation

      --bulk [<IDS>...]
          Act on several issue IDs at once instead of one (IDs only: not @git or @jj)

      --bulk-file <FILE>
          Read the IDs from a file, one per line

      --bulk-stdin
          Read the IDs from stdin, one per line

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### describe

> Render an issue's commit message with templates.commit_description

```
Render an issue's commit message with templates.commit_description

The default prints the title and Linear-issue trailers. The same template describes changes made by
`issue jj start`.

Usage: linear issue describe [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -r, --references
          Write "References" instead of "Fixes" in the trailer

          [alias: --ref]

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### gh

> Open GitHub pull requests for issues

```
Open GitHub pull requests for issues

Usage: linear issue gh [OPTIONS] <COMMAND>

Commands:
  pull-request  Open a GitHub pull request for one or more issues with gh
  help          Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### gh subcommands

##### pull-request

```
Open a GitHub pull request for one or more issues with gh

Before `--` is what linear builds from the issues: the title and the
body. Everything after `--` is passed to `gh pr create` as it is,
after linear's --title and --body, so a flag given there wins.

The title is --title exactly as given, or templates.pr_title. Its
default is "<ID> <issue title>" for one issue and needs --title for
several; a custom template can summarize several issues. The body is
templates.pr_body, whose default is --body or --body-file, then a
"Fixes ENG-1, ENG-2, and ENG-3" clause that Linear
reads to close the issues on merge, then each issue URL on its own
line. --references writes a non-closing "References <IDs>" clause
instead. Repeated issues are included once, in the order first named,
and every issue is fetched before gh runs. The issues are always
named: IDs, or `@git` or `@jj` to read them from the repository.
Both templates must render nonblank text before gh runs. --body and
--body-file provide description data to the body template; a custom
body template controls whether issue links are included.

A --title or --body after `--` replaces linear's, issue links
included. gh's own --template cannot be used, since linear always
passes a body. See `gh pr create --help` for everything after `--`:

  linear issue gh pr ENG-7 -- --draft --base main
  linear issue gh pr ENG-7 -F body.md            # your own description
  linear issue gh pr ENG-7 -- --editor           # edit it all before creating
  linear issue gh pr ENG-7 -- --web              # finish in the browser
  linear issue gh pr ENG-7 -- --reviewer alice

linear itself never creates, moves or pushes a branch or bookmark.
Without `-- --head`, gh opens the pull request from the current git
branch, and in a terminal it may offer to push that branch, or to fork
the repository, first. `-- --head <BRANCH>` names a branch that is
already pushed and turns gh's pushing and forking off.

From jj, push a bookmark first. @- assumes @ is an empty scratch
change on top of the finished one; right after `issue jj start`, @ is
the described change, so run `jj new` first (or push @):

  branch=$(linear issue view ENG-7 --json | jq -r .branchName)
  jj git push --named "$branch=@-"
  linear issue gh pr ENG-7 -- --head "$branch"

Later, `jj git push --bookmark "$branch"` updates the pull request.
The bookmark follows a rewritten change on its own; after adding new
commits on top, first run `jj bookmark move "$branch" --to @-`.

Add --remote <REMOTE> to `jj git push` for a remote other than jj's
default. Without a git checkout (a non-colocated jj repository), also
pass `-- --repo OWNER/REPO`. For a fork, push the branch there and
pass `-- --repo upstream/project --head alice:topic`.

Usage: linear issue gh pull-request [OPTIONS] <ISSUE>... [-- <GH_ARGS>...]

Arguments:
  [ISSUE]...
          Issue IDs like ENG-123, URLs, numbers in the configured team, @git or @jj (which may name
          several); at least one

  [GH_ARGS]...
          Arguments for `gh pr create`, passed after linear's --title and --body, unchanged

Options:
  -t, --title <TITLE>
          Title, used exactly as given; overrides templates.pr_title [default: "<ID> <issue title>"
          for one issue, --title required for several]

  -b, --body <TEXT>
          Markdown description for templates.pr_body; its default appends issue links

  -F, --body-file <FILE>
          Read description data for templates.pr_body from a Markdown file (- for stdin)

  -r, --references
          Write a non-closing "References" clause instead of "Fixes"

          [alias: --ref]

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Issue references:
  Wherever a command takes an ISSUE (and for --parent and document
  --issue), `@git` and `@jj` read it from the repository instead. Nothing is read from the
  repository
  otherwise.
  @git  the first issue ID in the current git branch's name
  @jj   every issue named by the `Linear-issue` trailers of the changes in
        trunk()..@ (refused when trunk() is the root commit)
  The issues a reference names are printed on stderr before anything is
  sent. A command that acts on one issue refuses a reference that names
  several. In PowerShell, quote them: '@git'.
```

### git

> Work on issues in a git repository

```
Work on issues in a git repository

Usage: linear issue git [OPTIONS] <COMMAND>

Commands:
  start  Create or switch to a git branch, then start the issue and report both results
  help   Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### git subcommands

##### start

```
Create or switch to a git branch, then start the issue and report both results

Runs these steps in order, printing one line on stdout for each as it
is done:

1. Creates the branch Linear suggests for the issue (or --branch) from
   --from-ref, which defaults to HEAD, and switches to it. If the local
   branch exists, asks whether to switch to it or to create a suffixed
   branch; switching leaves its history unchanged and does not use
   --from-ref.

2. Moves the issue to its team's first started status, as `issue start`
   does. An issue that is already started or closed keeps its status.

The lines name the actual branch, the ref and commit it was created
from or the checkout it replaced, and whether the Linear status
changed:

  ✓ Created and switched to git branch "eng-7" from "HEAD" (0123456789ab); previous branch: "main"
  ✓ Moved Linear issue ENG-7 from "Todo" to "In Progress"

If starting the issue fails, the branch stays and the lines already
printed say what was done.

Usage: linear issue git start [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; asked for when omitted

Options:
      --team <TEAM>
          Team to pick from, and the team of a bare issue number (key, name, or ID); defaults to the
          configured team

  -A, --all-assignees
          Offer issues of every assignee in the picker

  -U, --unassigned
          Offer only unassigned issues in the picker

  -f, --from-ref <REF>
          Git ref to create a new branch from; unused when switching to an existing branch [default:
          HEAD]

  -b, --branch <BRANCH>
          Branch name to use instead of the one Linear suggests

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### id

> Print the issue IDs an issue argument resolves to

```
Print the issue IDs an issue argument resolves to

Prints one ID per line. Useful to see what `@git` or `@jj` stands for before passing it to a command
that changes something. Needs no credentials unless the argument is a URL.

Usage: linear issue id [OPTIONS] <REF>

Arguments:
  <REF>
          Issue ID like ENG-123, a URL, a number in the configured team, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Issue references:
  Wherever a command takes an ISSUE (and for --parent and document
  --issue), `@git` and `@jj` read it from the repository instead. Nothing is read from the
  repository
  otherwise.
  @git  the first issue ID in the current git branch's name
  @jj   every issue named by the `Linear-issue` trailers of the changes in
        trunk()..@ (refused when trunk() is the root commit)
  The issues a reference names are printed on stderr before anything is
  sent. A command that acts on one issue refuses a reference that names
  several. In PowerShell, quote them: '@git'.
```

### jj

> Work on issues in a jj repository

```
Work on issues in a jj repository

Usage: linear issue jj [OPTIONS] <COMMAND>

Commands:
  start  Describe a new or reused jj change, then start the issue and report both results
  help   Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### jj subcommands

##### start

```
Describe a new or reused jj change, then start the issue and report both results

Runs these steps in order, printing what it did on stdout as each is
done:

1. Creates a new change on the current one (`jj new`), or reuses the
   current change when it is empty and undescribed.

2. Writes "<ID> <issue title>" as that change's description, with
   "Linear-issue: Fixes <ID>" and "Linear-issue-url: <URL>" trailers.
   Keep the Linear-issue trailer when rewording if you want @jj to
   find the issue. `@` stays on this change: run `jj new` before
   editing to keep new edits out of it.
   templates.commit_description customizes this text, shared with
   `issue describe`. It must render nonblank text before any jj change
   is prepared. A custom template must keep Linear-issue trailers to
   retain @jj issue discovery. Only trailers actually written are reported.

3. Moves the issue to its team's first started status, as `issue start`
   does. An issue that is already started or closed keeps its status.

No bookmark is created and nothing is pushed. The lines name the full
change ID, show the description and trailers written, and say whether
the Linear status changed:

  ✓ Created and switched to jj change <NEW> from <PREVIOUS>
  ✓ Wrote jj change <NEW> description: "ENG-7 Fix the widget"
  ✓ Wrote trailers (keep Linear-issue when rewording to use @jj):
    Linear-issue: Fixes ENG-7
    Linear-issue-url: https://linear.app/acme/issue/ENG-7/fix-the-widget
  ✓ @ is now the described change; run jj new to edit in an empty change on top
  ✓ Moved Linear issue ENG-7 from "Todo" to "In Progress"

The first line is "✓ Reused empty, undescribed jj change <ID>" when
the change is reused. If starting the issue fails, the change stays
and the lines already printed say what was done.

Usage: linear issue jj start [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; asked for when omitted

Options:
      --team <TEAM>
          Team to pick from, and the team of a bare issue number (key, name, or ID); defaults to the
          configured team

  -A, --all-assignees
          Offer issues of every assignee in the picker

  -U, --unassigned
          Offer only unassigned issues in the picker

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### link

> Link a URL to an issue

```
Link a URL to an issue

Name both the issue and the URL: `linear issue link ENG-123 https://example.com/doc`.

Usage: linear issue link [OPTIONS] <ISSUE> <URL>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

  <URL>
          URL to link (http:// or https://)

Options:
  -t, --title <TITLE>
          Link title

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### mine

> List issues, assigned to you by default

```
List issues, assigned to you by default

Usage: linear issue mine [OPTIONS]

Options:
  -s, --state <STATE>
          Show issues in this state: a type (triage, backlog, unstarted, started, completed,
          canceled), name, or ID; repeatable

          [default: unstarted]

      --all-states
          Show issues in every state

      --sort <SORT>
          Sort order [default: the issue_sort setting, or priority]

          [possible values: manual, priority]

      --team <TEAM>
          Show this team's issues (key, name, or ID); defaults to the configured team

      --assignee <USER>
          Show only issues assigned to this user: a username, email, name, or @me

  -A, --all-assignees
          Show issues of every assignee

  -U, --unassigned
          Show only unassigned issues

      --project <PROJECT>
          Show only this project's issues (ID, slug, or name)

      --project-label <LABEL>
          Show only issues in projects with this project label

      --cycle <CYCLE>
          Show only this cycle's issues: a name, number, `active`, `next`, `previous`, or an offset
          like +1 or -1

      --milestone <MILESTONE>
          Show only this milestone's issues (ID, or name with --project)

  -l, --label <LABEL>
          Show only issues with this label; repeat to require several

      --created-after <DATE>
          Show only issues created after this date (YYYY-MM-DD or RFC 3339)

      --updated-after <DATE>
          Show only issues updated after this date (YYYY-MM-DD or RFC 3339)

      --limit <LIMIT>
          Maximum number of issues to show (a number or `all`)

          [default: 50]

  -w, --web
          Open the list in the browser

  -a, --app
          Open the list in the Linear app

  -j, --json
          Print JSON

      --columns <COLUMN,...>
          Show only these table columns, in the given comma-separated order

          Possible values:
          - priority: Priority glyph
          - id:       Formatted issue identifier and lifecycle marker
          - team:     Team key
          - title:    Issue title
          - labels:   Comma-separated label names
          - blocked:  Marker for an issue blocked by unfinished work
          - estimate: Estimated points
          - cycle:    Cycle relative to the team's active cycle, or cycle number
          - assignee: Assignee initials
          - state:    Workflow state name
          - updated:  Time since the last update

      --format <NAME>
          Render each issue on its own line with a name from [template-aliases].

          Experimental. Enable with --experimental-templates or with templates = true under
          [experimental] in Linear config. This option may change or be removed in a minor release.

          The issue object has the fields shown by --json plus issue.project.url and
          issue.workspace_url_key (from the issue URL, or none). Use format_issue_id(issue) for the
          configured ID label. Use format_project_name(issue.project) for the configured project
          label. Use literal tabs for tab-delimited fields.

          Field names and types:
          https://github.com/schpet/linear-cli/blob/main/docs/templating.md#issue-row-fields

      --no-pager
          Do not page long output

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### query

> Find issues by filters or full-text search

```
Find issues by filters or full-text search

Usage: linear issue query [OPTIONS]

Options:
      --search <TEXT>
          Search issue titles and descriptions for this text

      --search-comments
          Also search comments (with --search)

      --team <TEAM>
          Show this team's issues (key, name, or ID); repeatable [default: the configured team]

      --all-teams
          Show every team's issues

  -s, --state <STATE>
          Show issues in this state: a type (triage, backlog, unstarted, started, completed,
          canceled), name, or ID; repeatable

      --sort <SORT>
          Sort order, except with --search [default: the issue_sort setting, or priority]

          [possible values: manual, priority]

      --assignee <USER>
          Show only issues assigned to this user: a username, email, name, or @me

  -U, --unassigned
          Show only unassigned issues

      --project <PROJECT>
          Show only this project's issues (ID, slug, or name)

      --project-label <LABEL>
          Show only issues in projects with this project label

      --cycle <CYCLE>
          Show only this cycle's issues: a name, number, `active`, `next`, `previous`, or an offset
          like +1 or -1

      --milestone <MILESTONE>
          Show only this milestone's issues (ID, or name with --project)

  -l, --label <LABEL>
          Show only issues with this label; repeat to require several

      --created-after <DATE>
          Show only issues created after this date (YYYY-MM-DD or RFC 3339)

      --updated-after <DATE>
          Show only issues updated after this date (YYYY-MM-DD or RFC 3339)

      --limit <LIMIT>
          Maximum number of issues to show (a number or `all`)

          [default: 50]

      --include-archived
          Include archived issues (excluded by default)

  -j, --json
          Print JSON

      --columns <COLUMN,...>
          Show only these table columns, in the given comma-separated order

          Possible values:
          - priority: Priority glyph
          - id:       Formatted issue identifier and lifecycle marker
          - team:     Team key
          - title:    Issue title
          - labels:   Comma-separated label names
          - blocked:  Marker for an issue blocked by unfinished work
          - estimate: Estimated points
          - cycle:    Cycle relative to the team's active cycle, or cycle number
          - assignee: Assignee initials
          - state:    Workflow state name
          - updated:  Time since the last update

      --format <NAME>
          Render each issue on its own line with a name from [template-aliases].

          Experimental. Enable with --experimental-templates or with templates = true under
          [experimental] in Linear config. This option may change or be removed in a minor release.

          The issue object has the fields shown by --json plus issue.project.url and
          issue.workspace_url_key (from the issue URL, or none). Use format_issue_id(issue) for the
          configured ID label. Use format_project_name(issue.project) for the configured project
          label. Use literal tabs for tab-delimited fields.

          Field names and types:
          https://github.com/schpet/linear-cli/blob/main/docs/templating.md#issue-row-fields

      --no-pager
          Do not page long output

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### relation

> Manage relations between issues, like blocks and duplicates

```
Manage relations between issues, like blocks and duplicates

Usage: linear issue relation [OPTIONS] <COMMAND>

Commands:
  add     Relate two issues
  delete  Remove a relation between two issues
  list    List an issue's relations
  help    Print this message or the help of the given subcommand(s)

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

#### relation subcommands

##### add

```
Relate two issues

Usage: linear issue relation add [OPTIONS] <ISSUE> <RELATION> <RELATED>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

  <RELATION>
          How ISSUE relates to RELATED

          [possible values: blocks, blocked-by, related, duplicate]

  <RELATED>
          The other issue: an ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### delete

```
Remove a relation between two issues

Usage: linear issue relation delete [OPTIONS] <ISSUE> <RELATION> <RELATED>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

  <RELATION>
          How ISSUE relates to RELATED

          [possible values: blocks, blocked-by, related, duplicate]

  <RELATED>
          The other issue: an ID like ENG-123, a URL, @git or @jj

Options:
  -y, --yes
          Do not ask for confirmation

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

##### list

```
List an issue's relations

Usage: linear issue relation list [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### start

> Move an issue to its team's first started status

```
Move an issue to its team's first started status

Changes only the issue's status, like Linear's "Move issue to started status". An issue that is
already started, completed, canceled or a duplicate is left as it is. Nothing is done to the
repository: use `issue git start` or `issue jj start` to prepare a branch or change too, and `issue
update --state` for any other status.

Usage: linear issue start [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; asked for when omitted

Options:
      --team <TEAM>
          Team to pick from, and the team of a bare issue number (key, name, or ID); defaults to the
          configured team

  -A, --all-assignees
          Offer issues of every assignee in the picker

  -U, --unassigned
          Offer only unassigned issues in the picker

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### title

> Print an issue's title

```
Print an issue's title

Usage: linear issue title [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### unarchive

> Unarchive an issue, or restore it from the trash

```
Unarchive an issue, or restore it from the trash

Brings back an issue that was archived, by Linear or by `issue archive`, or deleted with `issue
delete` while it is still in the trash. An issue that is neither is left as it is.

Usage: linear issue unarchive [OPTIONS] [ISSUE]

Arguments:
  [ISSUE]
          Issue ID like ENG-123, a URL, @git or @jj; required unless a --bulk option is given

Options:
  -y, --yes
          Do not ask for confirmation

      --bulk [<IDS>...]
          Act on several issue IDs at once instead of one (IDs only: not @git or @jj)

      --bulk-file <FILE>
          Read the IDs from a file, one per line

      --bulk-stdin
          Read the IDs from stdin, one per line

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### update

> Update an issue

```
Update an issue

Usage: linear issue update [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -t, --title <TITLE>
          New title

  -d, --description <DESCRIPTION>
          New description, in Markdown

      --description-file <FILE>
          Read the new description from a Markdown file (- for stdin)

      --team <TEAM>
          Move the issue to this team (key, name, or ID)

  -a, --assignee <USER>
          Assignee: a username, email, name, or @me

      --unassign
          Remove the assignee

      --delegate <AGENT>
          Delegate the issue to an agent: its username, email, name, or ID

          The delegate is an agent user working on the issue, separate from the assignee.

      --clear-delegate
          Remove the delegate

  -s, --state <STATE>
          Workflow state, by name or type

  -p, --priority <PRIORITY>
          Priority, by name or number (0 none, 1 urgent to 4 low)

          [possible values: none, urgent, high, medium, low]

      --estimate <POINTS>
          Estimate, in points

      --clear-estimate
          Remove the estimate

  -l, --label <LABEL>
          Set the labels, replacing the current ones; repeatable

      --add-label <LABEL>
          Add a label, keeping the others; repeatable

      --remove-label <LABEL>
          Remove a label, keeping the others; repeatable

      --due-date <DATE>
          Due date (YYYY-MM-DD)

      --clear-due-date
          Remove the due date

      --parent <ISSUE>
          Parent issue: an ID like ENG-123, a URL, @git or @jj

      --clear-parent
          Remove the parent

      --project <PROJECT>
          Project (ID, slug, or name)

      --clear-project
          Remove the issue from its project

      --milestone <MILESTONE>
          Project milestone (ID, or name within --project or the issue's project)

      --clear-milestone
          Remove the issue from its milestone

      --cycle <CYCLE>
          Cycle: a name, number, `active`, `next`, `previous`, or an offset like +1 or -1

      --clear-cycle
          Remove the issue from its cycle

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Linear Markdown: use plain Linear URLs for mentions and issue references, not
bare issue IDs, `@name`, `@[Name](id)` or `[Name](url)`. Get a person's URL from
the `url` field of `linear team members <TEAM> --json`, or an issue's from
`linear issue url <ID>`.
Run `linear markdown` for collapsible sections and the full reference.
```

### url

> Print an issue's URL

```
Print an issue's URL

Usage: linear issue url [OPTIONS] <ISSUE>

Arguments:
  <ISSUE>
          Issue ID like ENG-123, a URL, @git or @jj

Options:
  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.
```

### view

> Show one or more issues

```
Show one or more issues

The issue_view template renders each issue as Markdown. With experimental templates enabled,
override issue_view or its heading, metadata, description, and footer. Inspect the shipped layout
with `linear config get templates.issue_view --defaults`.

Usage: linear issue view [OPTIONS] <ISSUE>...

Arguments:
  <ISSUE>...
          Issue IDs like ENG-123, URLs, @git or @jj (which may name several)

Options:
  -w, --web
          Open the issues in the browser

  -a, --app
          Open the issues in the Linear app

      --no-comments
          Leave out comments

      --show-resolved-threads
          Include resolved comment threads

      --no-pager
          Do not page long output

  -j, --json
          Print JSON: an object for one issue, an array for multiple issues (counted after @git and
          @jj are read)

      --no-download
          Keep remote image and file URLs instead of downloading them (and so draw no images inline)

  -h, --help
          Print help (see a summary with '-h')

Global options:
      --workspace <SLUG>
          Workspace to use, by the name its credential is stored under

      --no-input
          Never prompt; fail instead when a required value is missing

      --config-file <FILE>
          Template-only TOML overlay (repeatable; files apply in order before all --config values)

      --config <KEY=TOML-VALUE>
          Template preference KEY=TOML-VALUE (repeatable; values apply in order after all files)

          Example: --config 'templates.skill_issue_comment="Ask before posting."'

      --experimental-templates
          Enable experimental template features for this invocation

          Set `templates = true` under [experimental] in your Linear config to enable them
          persistently.

Issue references:
  Wherever a command takes an ISSUE (and for --parent and document
  --issue), `@git` and `@jj` read it from the repository instead. Nothing is read from the
  repository
  otherwise.
  @git  the first issue ID in the current git branch's name
  @jj   every issue named by the `Linear-issue` trailers of the changes in
        trunk()..@ (refused when trunk() is the root commit)
  The issues a reference names are printed on stderr before anything is
  sent. A command that acts on one issue refuses a reference that names
  several. In PowerShell, quote them: '@git'.
```
