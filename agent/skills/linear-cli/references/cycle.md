# cycle

> View team cycles

## Usage

```
View team cycles

Usage: linear cycle [OPTIONS] <COMMAND>

Commands:
  list  List a team's cycles
  view  Show a cycle and its issues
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

## Subcommands

### list

> List a team's cycles

```
List a team's cycles

Usage: linear cycle list [OPTIONS]

Options:
      --team <TEAM>
          Team key, name, or ID; defaults to the configured team

      --limit <LIMIT>
          Maximum number of cycles to show, newest first (a number or `all`)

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

### view

> Show a cycle and its issues

```
Show a cycle and its issues

Usage: linear cycle view [OPTIONS] <CYCLE>

Arguments:
  <CYCLE>
          Cycle name, number, `active`, `next`, `previous`, or an offset like +1 or -1

Options:
      --team <TEAM>
          Team key, name, or ID; defaults to the configured team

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
