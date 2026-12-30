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
