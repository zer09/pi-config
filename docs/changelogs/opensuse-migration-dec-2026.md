# Native openSUSE migration, December 2026

The migration starts from `8940a4b` on 30 December. The repository contains the configuration under review. The native workstation runs Pi 1.10.0 through npm under NVM.

## Start Pi directly

Use `pi` from PATH. There is no repository launcher, shell function, injected theme, browser port or extra Node flag. When migrating a shell separately, leave out the old `pi()` function and the `~/.pi/agent/bin` PATH entry. A fresh openSUSE shell already selects the npm executable.

Blackhole 0.5.20 reads [the existing preference](../../agent/pi-blackhole/pi-blackhole-config.json) in `src/core/unified-config.ts`. Its cosmetic output hook returns early when the preference is false. The shell needs no change. Keep the environment override unset for the tracked value to apply.

The wrapper tests and the synthetic Windows launcher case in the Pi 1.5.2 checks retired with the script. The remaining historical upgrade checks still require their original fixtures.

## Use the default theme

Pi can select a light and dark pair based on terminal colors. This configuration leaves the choice unset. The [retained extension](../../agent/extensions/theme-overrides/) has no discoverable entry point. The exclusion also protects installs with a leftover `index.ts`. For a previous installation, move old custom `dark.json` and `light.json` files out of the active themes directory.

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

- `skills/impeccable/reference/live.md` and `skills/impeccable/scripts/live-browser.js` mention development servers and hot reload. No skill entry point requires Bun.
- `pi-blackhole/CONTEXT_EDIT_PATCH.md` records old commands. The Pi 1.5.2 upgrade checks for process lifecycle, prompt reads, startup themes and tool validation mention a fixture or reject paths into the real home directory.
- The earlier [delegation guide](../delegated-pi-loop-agent-instructions.md) pointed to a Bun installation for Pi's extension documentation. It now gives the npm location. Other records include `docs/skills/{delegated-pi-loop,firebase-skills,linear-cli,notion}-update-process.md`, the changelog, previous upgrade reports, context measurements and `findings/`.

To reproduce the original list with line numbers, run the following command from the repository root. Omit the revision to check the current tree.

```sh
git grep -inE '(^|[^[:alnum:]_])bun([^[:alnum:]_]|$)|bun_install|bunx|bunfs' a7dc805 -- agent docs findings
```
