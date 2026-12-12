# auth

> Log in to workspaces and manage their credentials

## Usage

```
Log in to workspaces and manage their credentials

Usage: linear auth [OPTIONS] <COMMAND>

Commands:
  login    Log in to a workspace with an API key or with OAuth in your browser
  logout   Remove a workspace's credential, revoking an OAuth login at Linear
  list     List the workspaces you are logged in to, with how each is authenticated
  default  Set the workspace used when none is named
  token    Print the API key or OAuth access token in use
  whoami   Show who you are logged in as
  migrate  Move API keys and OAuth logins from the credentials file to the system keyring
  help     Print this message or the help of the given subcommand(s)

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

### default

> Set the workspace used when none is named

```
Set the workspace used when none is named

Usage: linear auth default [OPTIONS] [WORKSPACE]

Arguments:
  [WORKSPACE]
          Workspace to make the default [default: --workspace, or asked for]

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

### list

> List the workspaces you are logged in to, with how each is authenticated

```
List the workspaces you are logged in to, with how each is authenticated

Usage: linear auth list [OPTIONS]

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

### login

> Log in to a workspace with an API key or with OAuth in your browser

```
Log in to a workspace with an API key or with OAuth in your browser

On a terminal, with no --key, no piped key and no --oauth, it asks
which: "API key" (the default) or "OAuth (log in with your browser)".
Otherwise it logs in with the API key from --key or stdin.

The OAuth login prints a link to Linear's consent page on stderr and
opens it in a browser, unless --no-browser is given or the session
looks remote (SSH_CONNECTION, SSH_CLIENT or SSH_TTY set; on Linux,
neither DISPLAY nor WAYLAND_DISPLAY set). Approve there, and the
browser returns to this machine on http://127.0.0.1:47653. If that
browser runs on another machine, either forward the port first
(ssh -o ExitOnForwardFailure=yes -L 127.0.0.1:47653:127.0.0.1:47653
<host>) or, on a terminal, paste the URL the browser lands on when
the CLI asks for it. The login gives up after 10 minutes.

The login is stored for the workspace you approved, replacing any login
stored for it. With --workspace, approving a different workspace is
refused. Logins go in the system keyring unless --plaintext is given,
with one exception: when the credentials file already stores logins
as plaintext, an API key login is added to it as plaintext too (run
`linear auth migrate` first to move them all to the keyring). An
OAuth login is refused there without --plaintext.

Usage: linear auth login [OPTIONS]

Options:
  -k, --key <KEY>
          API key; asked for, or read from stdin when it is piped

      --oauth
          Log in with OAuth in your browser, without asking; stdin must not carry a key

      --no-browser
          Print the OAuth link without opening a browser. Requires --oauth

      --plaintext
          Store the login (API key or OAuth) in the credentials file instead of the system keyring

          When your logins are in the keyring, this moves the whole credentials file to plaintext:
          the other workspaces' API keys are copied out of the keyring into the file. It is refused
          while another workspace's OAuth login is in the keyring, or while a workspace is named
          `default` or `workspaces`. Without it, an API key still goes in the credentials file when
          that file already holds plaintext logins; `linear auth migrate` moves them to the keyring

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

### logout

> Remove a workspace's credential, revoking an OAuth login at Linear

```
Remove a workspace's credential, revoking an OAuth login at Linear

An OAuth login is revoked at Linear first, and kept if Linear cannot
be reached to revoke it; --local-only forgets it without revoking. An
API key is only forgotten: revoke it at
https://linear.app/settings/account/security.

Usage: linear auth logout [OPTIONS] [WORKSPACE]

Arguments:
  [WORKSPACE]
          Workspace to log out of [default: --workspace, or asked for when several are stored]

Options:
      --local-only
          Forget an OAuth login without revoking it at Linear; it stays authorized there until
          revoked at https://linear.app/settings/account/security. No effect on an API key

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

### migrate

> Move API keys and OAuth logins from the credentials file to the system keyring

```
Move API keys and OAuth logins from the credentials file to the system keyring

Usage: linear auth migrate [OPTIONS]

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

### token

> Print the API key or OAuth access token in use

```
Print the API key or OAuth access token in use

With an API key, this prints the key, which Linear takes as the whole
Authorization header value. With an OAuth login, it prints the access
token, renewed first if it expires within 5 minutes; Linear documents
it as `Authorization: Bearer <token>`.

--header prints the complete header line for either kind, ready for
curl:

  linear auth token --header | curl -s -H @- -H "Content-Type: application/json" \
    -d '{"query": "{ viewer { id } }"}' https://api.linear.app/graphql

Usage: linear auth token [OPTIONS]

Options:
      --header
          Print the whole header line, `Authorization: <key>` or `Authorization: Bearer <token>`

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

### whoami

> Show who you are logged in as

```
Show who you are logged in as

Usage: linear auth whoami [OPTIONS]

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
