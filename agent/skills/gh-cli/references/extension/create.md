# gh extension create

Source: https://cli.github.com/manual/gh_extension_create
Generated from: `gh version 2.107.0 (2026-12-10)` via `gh help extension create`.

## Summary

Create a new extension

## Subcommands

- None

## Manual

```text
Create a new extension

USAGE
  gh extension create [<name>] [flags]

FLAGS
  --hash-algorithm string   Git object hash algorithm for the extension repository: {sha1|sha256}
  --precompiled string      Create a precompiled extension. Possible values: go, other

INHERITED FLAGS
  --help[=true|false]   Show help for command

EXAMPLES
  # Use interactively
  $ gh extension create

  # Create a script-based extension
  $ gh extension create foobar

  # Create a Go extension
  $ gh extension create --precompiled=go foobar

  # Create a non-Go precompiled extension
  $ gh extension create --precompiled=other foobar

  # Create an extension whose git repository uses SHA-256 object IDs
  $ gh extension create --hash-algorithm sha256 foobar

LEARN MORE
  Use `gh <command> <subcommand> --help` for more information about a command.
  Read the manual at https://cli.github.com/manual
  Learn about exit codes using `gh help exit-codes`
  Learn about accessibility experiences using `gh help accessibility`
```
