# initiative-update

> Post and list initiative status updates

## Usage

```
Post and list initiative status updates

Usage: linear initiative-update [OPTIONS] <COMMAND>

Commands:
  create  Post a status update on an initiative
  list    List an initiative's status updates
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

## Subcommands

### create

> Post a status update on an initiative

```
Post a status update on an initiative

Usage: linear initiative-update create [OPTIONS] <INITIATIVE>

Arguments:
  <INITIATIVE>
          Initiative ID, slug, or name

Options:
      --body <TEXT>
          Update text, in Markdown

      --body-file <FILE>
          Read the update from a Markdown file (- for stdin)

      --health <HEALTH>
          How the work is going

          [possible values: on-track, at-risk, off-track]

  -i, --interactive
          Also prompt for the optional fields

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

### list

> List an initiative's status updates

```
List an initiative's status updates

Usage: linear initiative-update list [OPTIONS] <INITIATIVE>

Arguments:
  <INITIATIVE>
          Initiative ID, slug, or name

Options:
  -j, --json
          Print JSON

      --limit <LIMIT>
          Maximum number of updates to show, newest first (a number or `all`)

          [default: 10]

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
