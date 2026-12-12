# markdown

> Linear-flavored Markdown: mentions, issue references and collapsible sections

## Usage

```
Linear-flavored Markdown: mentions, issue references and collapsible sections

These rules apply to comment bodies, issue descriptions, document content,
project overviews, and status update bodies.

MENTIONS

A resource's plain Linear URL becomes a linked mention. A literal `@name`, an
`@[Name](id)`, or a Markdown link such as `[Name](url)` does not — it stays
plain text and notifies nobody. Put the bare URL in the body:

https://linear.app/acme/profiles/someuser can you take a look?

REFERENCING ISSUES

In comments and other Markdown bodies, reference another issue by its full URL,
not a bare ID such as `ENG-123` or `@ENG-123`. Get the URL from the CLI instead
of constructing it:

linear issue url ENG-123

Paste the returned URL verbatim into the body, without Markdown link syntax
or backticks. For example:

Blocked by https://linear.app/acme/issue/ENG-123/fix-the-login until that fix lands.

RESOLVING PEOPLE

Look the person up in the relevant team first. The team can usually be
inferred from the issue identifier or the current directory:

linear team members ENG --json

Paste the selected member's `url` field verbatim. If the intended person is
not a member of that team, stop and confirm before searching the whole
workspace with `linear user list --json`; mentioning someone outside the team
is likely accidental.

COLLAPSIBLE SECTIONS

Open a section with `+++ [title]` and close it with `+++`:

+++ [Server log]

Markdown content that is initially hidden.

+++

The square brackets around the title and the closing `+++` are both required.

Usage: linear markdown [OPTIONS]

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
