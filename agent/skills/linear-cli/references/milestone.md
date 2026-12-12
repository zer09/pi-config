# milestone

> Manage project milestones

## Usage

```
Manage project milestones

Usage: linear milestone [OPTIONS] <COMMAND>

Commands:
  list    List a project's milestones
  view    Show a milestone and its issues
  create  Create a project milestone
  update  Update a project milestone
  delete  Delete a project milestone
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

> Create a project milestone

```
Create a project milestone

Usage: linear milestone create [OPTIONS]

Options:
      --project <PROJECT>
          Project ID, slug, or name; picked from a list on a terminal when not given

      --name <NAME>
          Milestone name; asked for on a terminal when not given

      --description <DESCRIPTION>
          Milestone description

      --target-date <DATE>
          Target date (YYYY-MM-DD)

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
```

### delete

> Delete a project milestone

```
Delete a project milestone

Usage: linear milestone delete [OPTIONS] <ID>

Arguments:
  <ID>
          Milestone ID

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

### list

> List a project's milestones

```
List a project's milestones

Usage: linear milestone list [OPTIONS] --project <PROJECT>

Options:
      --project <PROJECT>
          Project ID, slug, or name

      --limit <LIMIT>
          Maximum number of milestones to show (a number or `all`)

          [default: all]

  -j, --json
          Print JSON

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

> Update a project milestone

```
Update a project milestone

Usage: linear milestone update [OPTIONS] <ID>

Arguments:
  <ID>
          Milestone ID

Options:
      --name <NAME>
          New name

      --description <DESCRIPTION>
          New description

      --target-date <DATE>
          New target date (YYYY-MM-DD)

      --sort-order <NUMBER>
          Position among the project's milestones

      --project <PROJECT>
          Move the milestone to this project (ID, slug, or name)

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

> Show a milestone and its issues

```
Show a milestone and its issues

Usage: linear milestone view [OPTIONS] <MILESTONE>

Arguments:
  <MILESTONE>
          Milestone ID, or its name with --project

Options:
      --all
          List every issue instead of the first 10

      --project <PROJECT>
          Project (ID, slug, or name) to find the milestone name in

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
