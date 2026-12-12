# config

> Generate project config, check it or inspect template preferences

## Usage

```
Generate project config, check it or inspect template preferences

Without a subcommand, writes .linear.toml for the current repository, asking for settings the flags
leave out. `config list` and `config get` inspect templates only. `config check` validates loaded
settings and reports ignored options. All three subcommands work without login or network access.

Usage: linear config [OPTIONS]
       linear config <COMMAND>

Commands:
  check  Check loaded configuration locally and report ignored settings
  list   Print effective template preferences as TOML (including empty command hooks)
  get    Print the raw body of a templates.NAME or template-aliases.NAME preference
  help   Print this message or the help of the given subcommand(s)

Options:
      --team <TEAM>
          Default team (key, name, or ID); asked for when omitted

      --sort <SORT>
          Default issue sort order; asked for when omitted

          [possible values: manual, priority]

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

### check

> Check loaded configuration locally and report ignored settings

```
Check loaded configuration locally and report ignored settings

Validates environment, .env, selected global/project config and template overlays without login, API
requests or file changes. Ignored settings are informational and safe to leave in place. Invalid
active settings or malformed config fail with exit 1; harmless leftovers exit 0.

Usage: linear config check [OPTIONS]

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

### get

> Print the raw body of a templates.NAME or template-aliases.NAME preference

```
Print the raw body of a templates.NAME or template-aliases.NAME preference

Usage: linear config get [OPTIONS] <KEY>

Arguments:
  <KEY>
          Preference key, including its templates. or template-aliases. prefix

Options:
      --defaults
          Ignore all configuration and overlays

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

Template variables and function signatures:
https://github.com/schpet/linear-cli/blob/main/docs/templating.md#templates-and-data
```

### list

> Print effective template preferences as TOML (including empty command hooks)

```
Print effective template preferences as TOML (including empty command hooks)

Usage: linear config list [OPTIONS]

Options:
      --defaults
          Ignore all configuration and overlays; print compiled defaults and empty hooks

      --show-origin
          Add TOML comments naming the source of each value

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
