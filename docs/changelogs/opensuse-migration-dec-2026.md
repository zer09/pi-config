# Native openSUSE migration, December 2026

The migration starts from `8940a4b` on 30 December 2026 on branch `opensuse-migration-dec-2026`. The repository contains the configuration under review. The native workstation runs Pi 1.10.0 through npm under NVM.

## Start Pi directly

Use `pi` from PATH. There is no repository launcher, shell function, injected theme, browser port or extra Node flag. When migrating a shell separately, leave out the old `pi()` function and the `~/.pi/agent/bin` PATH entry. A fresh openSUSE shell already selects the npm executable. When copying files over an old installation, omit any stale `agent/bin/pi` script too. Pi adds its own `agent/bin` to the PATH of tool shells.

Blackhole 0.5.20 reads [the existing preference](../../agent/pi-blackhole/pi-blackhole-config.json) in `src/core/unified-config.ts`. Its cosmetic output hook returns early when the preference is false. The shell needs no change. Keep the environment override unset for the tracked value to apply.

The wrapper tests and the synthetic Windows launcher case in the Pi 1.5.2 checks retired with the script. The remaining historical upgrade checks still require their original fixtures.

## Use the default theme

The initial migration left the theme unset so Pi 1.10.0 used `system` and the terminal colors. The current configuration uses [Latte and Mocha](../../README.md#themes) and follows the terminal’s appearance. The [retained extension](../../agent/extensions/theme-overrides/) has no discoverable entry point. The exclusion also protects installs with a leftover `index.ts`. For a previous installation, move old custom `dark.json` and `light.json` files out of the active themes directory.

The discovery check now uses the existing delegated-loop exclusion and verifies that a stale theme entry cannot load. The earlier check expected a delegated loop even though settings already disabled it.

## Browser access

The WSL guide was a standalone document. No skill depended on it. The browser policy, profile boundary, manual connection checks and recipe repair remain unchanged. The previous test with Windows Chrome says nothing about the native browser connection.

## Google Cloud search

Only `web_search` needs the Google Cloud CLI, and only in `gcloud` mode. On this machine Homebrew supplies it under `/home/linuxbrew/.linuxbrew/bin`. The extension searches that directory after the system directories. It ignores the calling project's PATH and keeps the separate account, project and fingerprint checks.

The ignored `config.json` stays private. Leave out `google.executable` when recreating it, or remove the old WSL path when restoring it. A fresh clone defaults to API-key mode. See the [login procedure](../../agent/extensions/web-search/README.md#isolated-google-cloud-login).

## Retire the CodeGraph prompt

Deleted the obsolete upgrade workflow and removed its exclusion. Parent discovery should now list only `/codex-review`, `/ts-split-module` and `/ts-split-scope` from this checkout. A manual copy over an old installation can leave `agent/prompts/codegraph-upgrade.md` behind. Remove that stale file before starting Pi.

The [retirement decision](../adr/0010-delegated-child-resource-isolation.md#parent-retirement-amendment-packages-retained) still applies to both extensions. Historical cost tables retain the earlier measurements.

## Bun references

**Historical inventory.** The [Node test migration](node-test-migration-dec-2026.md) supersedes the runner requirements and package paths below. Use `npm test` from the repository root for the current offline suites.

At `a7dc805`, 44 tracked files under `agent/` mention Bun. The current Pi launcher and the five enabled local extensions run on Node. No Bun installation or test port is part of this migration.

### Tests that require Bun

| Location under `agent/` | Use |
| --- | --- |
| [extensions/web-search](../../agent/extensions/web-search/) | `package.json` and `README.md` call `bun test`. All 21 `tests/*.test.ts` files plus `tests/helpers.ts` and `tests/pi-tui-mock.ts` import `bun:test`. |
| [extensions/theme-overrides/index.test.ts](../../agent/extensions/theme-overrides/index.test.ts) | Uses Bun mocks to test the inactive implementation. |
| [skills/linear-cli/scripts/generate-docs.test.ts](../../agent/skills/linear-cli/scripts/generate-docs.test.ts) | Imports `bun:test` and uses `Bun.Transpiler`. The documentation generator itself uses Deno. |

### Node checks and optional compatibility

These paths are relative to `agent/`. A package directory override needs to contain the imports used by the check. npm can nest dependencies under Pi, so `npm root -g` alone may be insufficient.

| Files | How to run without a Bun installation |
| --- | --- |
| `tests/retired-session-tools.test.mjs` | Set `PI_TEST_NODE_MODULES` to a directory exposing both `@earendil-works/pi-coding-agent` and `@earendil-works/pi-ai`. The test separately mounts `agent/npm`. |
| `extensions/github-ci/{test-host.ts,typecheck.mjs,README.md}` | Set `PI_GITHUB_CI_HOST_NODE_MODULES` for Pi and TypeBox. Type checks also use `PI_GITHUB_CI_COMPILER_NODE_MODULES` for TypeScript and Node declarations. |
| `extensions/delegated-pi-loop/{typecheck.ts,tests/typecheck.test.ts}` | Set `PI_DELEGATED_TYPECHECK_NODE_MODULES` to a prepared directory with the Pi SDK, TypeBox, TypeScript and Node declarations. The test covers the old `BUN_INSTALL` and `~/.bun` defaults. |
| `extensions/delegated-pi-loop/supervisor.ts` | Recognizes both Node and Bun launchers and Bun virtual scripts. The extension is disabled. |
| `extensions/{fastlane,footer,openai-codex-aliases}/test.cjs` | These Node tests try npm before the old `~/.bun` fallback. Footer and alias tests also accept `PI_TEST_NODE_MODULES`. |

### Examples and history

- `pi-blackhole/CONTEXT_EDIT_PATCH.md` records old commands. The Pi 1.5.2 upgrade checks for process lifecycle, prompt reads, startup themes and tool validation mention a fixture or reject paths into the real home directory.
- The earlier [delegation guide](../delegated-pi-loop-agent-instructions.md) pointed to a Bun installation for Pi's extension documentation. It now gives the npm location. Other records include `docs/skills/{delegated-pi-loop,firebase-skills,linear-cli,notion}-update-process.md`, the changelog, previous upgrade reports, context measurements and `findings/`.

To reproduce the original list with line numbers, run the following command from the repository root. Omit the revision to check the current tree.

```sh
git grep -inE '(^|[^[:alnum:]_])bun([^[:alnum:]_]|$)|bun_install|bunx|bunfs' a7dc805 -- agent docs findings
```

## Offline verification

Pi 1.10.0 ran under Node 26.15.1 in a network-isolated Linux Bubblewrap sandbox with an empty home. For package checks, the sandbox mounted a disposable copy of dependencies from the 27 December WSL backup. The four top-level package trees matched the [recorded SHA-256 identities](pi-1.10.0-sequential-maintenance.md) for repaired Blackhole 0.5.20, BTW 0.9.1, Browser Harness 0.19.2 and stock Claude Bridge 0.13.3. The host SDK came from the native npm Pi installation. The backup supplied Bun 1.4.5 only for the three Bun suites.

| Check | Result |
| --- | --- |
| `pi --offline --no-approve --no-session --mode rpc` against a temporary configuration | `get_state` and `get_commands` succeeded. Three prompts, `/fastlane`, `/btw` and `/browser-setup` appeared. Neither retired command appeared. Settings were unchanged after exit. |
| `node --test agent/tests/retired-*.test.mjs agent/pi-browser-harness/policy.test.mjs` | 14 passed. Five local extensions, four local tools, no retired imports, no custom themes. Synthetic reload, tree navigation and resume passed. |
| Node extension tests | 78 GitHub CI tests and 10 delegated documentation and typecheck-driver tests passed. The Fastlane, footer and Codex alias test scripts passed. |
| Bun suites in separate processes | 459 web search, 16 retained theme and 12 Linear generator tests passed. |
| Blackhole config | The 0.5.20 loader returned `showPreCompactionMessage: false` with the shell override unset. |
| Google Cloud CLI | The real CLI read an empty disposable profile. A separate Node check chose a test executable in the Linuxbrew directory and ignored a project executable earlier on the parent PATH. |

In the empty offline profile Pi reported no matches for `openai-codex/gpt-6.2-sol`, `openai-codex/gpt-6.3-astra` and `orcarouter/deepseek/deepseek-v4-flash-free`. Model selection and credentials were left alone. No live model call, Google login, browser connection or interactive terminal color check was performed. The historical Pi 1.5.2 upgrade fixtures were syntax-checked only.

This work changes the repository. It leaves the live Pi directory, shell configuration and global packages untouched.

## Manual Google Cloud sign-in

Use `gcloud auth login --no-launch-browser` with the [isolated search profile](../../agent/extensions/web-search/README.md#isolated-google-cloud-login). The CLI prints a URL and waits for the code. Pi shows the same flag in its fallback and error messages. The extension never starts a login on its own. All 459 search tests passed, including the rendered hint and fallback reason. The original benchmark response remains verbatim so its citation offsets stay valid.

## Remove the frontend design skill

Removed the complete skill directory, including the browser editor and its server, and cleaned up the maintenance index, policy, tests and references. The delegated allowlist did not change. The browser harness and other design and walkthrough skills remain available.

All 40 remaining skill directories passed validation and matched the inventory. Pi 1.10.0 discovered all 40 without diagnostics. Only `crit` requires explicit invocation. The offline rerun passed 490 root tests, 1,653 delegated tests and eight discovery and guidance tests. The Pi 1.5.2 resource fixture passed syntax checking only.

## Private state in a Git checkout

A checkout used as `~/.pi` shares its working tree with local Pi state. The original ignore rules missed `agent/mcp-auth.json`, `agent/mcp.json`, `agent/oauth.json` and `agent/crashes.json`. None were tracked. MCP remains disabled. The new rules keep these paths out of ordinary staging while preserving the tracked settings, models and Blackhole configuration.

## First-run checks

Three reviewers checked WSL dependencies, npm compatibility and profile activation. The remaining Windows probes belong to the disabled theme extension and its tests. The NotebookLM reference documents an optional flag. No active launcher, skill or extension requires WSL or Bun.

The review used separate disposable homes and a network-isolated Pi 1.10.0 process.

- **Empty cache.** A recording npm stub rejected install requests. A normal launch tried to install all four packages under `agent/npm`. With `--offline`, Pi still queried the global npm root but made no install requests. Local prompts and Fastlane loaded. BTW and Browser Harness commands were absent.
- **Prepared checkout.** A temporary `~/.pi` symlink pointed to the checkout with verified package fixtures. The RPC checks found `/btw`, `/browser-setup`, `/fastlane` and all three local prompts. The retired commands remained absent. Settings stayed unchanged and Git reported only ignored local state. The unauthenticated model warnings described above remained.
- **Git exclusions.** A dry run of `git add` with empty fixture files selected settings and models and skipped all four private paths. Ten local paths passed `git check-ignore`. The settings, models and Blackhole configuration stayed trackable.
- **Regression checks.** All 490 root tests, 78 GitHub CI tests, 14 discovery, session and policy tests and three CommonJS scripts passed. Pi discovered 40 local skills without diagnostics.

Offline mode limits Pi's automatic network activity. It does not sandbox extension code. These checks did not sign in, exercise providers, attach a browser or change the live profile.
