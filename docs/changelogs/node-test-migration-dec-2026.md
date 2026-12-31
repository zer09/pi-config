# Node test migration, December 2026

This work starts at `dca3ff0` on `opensuse-migration-dec-2026`. The [openSUSE audit](opensuse-migration-dec-2026.md#bun-references) recorded three test suites that needed Bun and several Node checks that looked for its global packages. The migration uses the Node test runner and npm. Test fixtures stay offline.

## Run the checks

From the repository root, run `npm test` with Node 22.19 or newer. No local dependency installation is needed. Web search runs in its own npm script so its TypeScript loader stays scoped to that suite. The remaining process runs theme, Linear and npm host tests.

Use the [README](../../README.md#what-to-run-after-an-extension-change) for additional checks that need an installed SDK or package fixtures. Installing the configuration, signing in to providers and enabling extensions are separate operations.

## Linear documentation tests

Run `node --test agent/skills/linear-cli/scripts/generate-docs.test.ts` from the root. Node strips types from the generator before running it in the existing VM with a mock filesystem and mock commands. All 12 tests passed, including the help round trip and the three failure-before-write cases. The Linear skill passed local validation. No live CLI, account, regenerated reference or new dependency was needed.

## Native theme tests

Run `node --test agent/tests/theme-palettes.test.mjs` to compare both active palettes with the original seven thinking colors. With the Pi SDK installed, run `node --test agent/tests/native-theme-switching.test.mjs` to check the editor and footer when the terminal changes appearance. The historical upgrade check now defines its `ExecResult` fixture locally.

## Web search tests

Run `npm --prefix agent/extensions/web-search test`. The loader runs only in test processes. Provider code, HTTP mocks, fake Google Cloud commands and private configuration boundaries stay unchanged. Each table row registers its own Node test.

All 459 tests passed. Strict equality exposed a difference in the Tavily fixture. The parser returns an explicit `score: undefined` for a nonnumeric score, so the test now checks that exact object. Two response-length assertions also check the exact character count.

## npm package discovery

The [test helper](../../agent/tests/npm-host.mts) reads `npm root -g`. A local `npm --prefix` for running a script must not redirect that global lookup. The SDK tests can also find Pi next to Node when npm is unavailable.

- Fastlane, footer, Codex aliases and session checks accept an absolute `PI_TEST_NODE_MODULES` directory. Explicit selections never fall back to a different host.
- The session sandbox resolves Pi's own copy of `pi-ai` first and accepts a flat SDK directory too. It still mounts the configured package cache separately.
- GitHub CI uses `PI_GITHUB_CI_HOST_NODE_MODULES` for an isolated target. Without that variable the tests find the native npm Pi package and its nested TypeBox.

The three extension scripts, 78 GitHub CI tests and 14 discovery, session and browser policy tests passed. The session and policy checks used temporary package copies verified against the [installation record](pi-1.10.0-sequential-maintenance.md).

## SDK checks and child processes

The GitHub CI and delegated-loop drivers resolve package declarations under the selected npm root. The delegated launcher reuses the running Node executable and an existing script, or looks up `pi` on PATH when Node has no script. The disabled extension stays excluded.

Use `npm run typecheck` from each extension directory. The npm Pi installation supplies SDK declarations. For a separate compiler, point `PI_GITHUB_CI_COMPILER_NODE_MODULES` and `PI_DELEGATED_COMPILER_NODE_MODULES` at an absolute directory containing TypeScript and `@types/node`. No compiler is installed automatically. See the [GitHub CI checks](../../agent/extensions/github-ci/README.md#local-checks) and [delegated checks](../skills/delegated-pi-loop-update-process.md#required-checks).

Against the installed npm Pi 1.10.0 SDK and isolated TypeScript 6.0.3 and Node 26.6.12 declarations, both drivers returned zero diagnostics across 12 and 59 files respectively. The full suite exposed two additional flat package assumptions in the delegated rendering and monitor fixtures. All 64 focused fixture, declaration and documentation checks passed after updating the paths.

## Progress timing fixture

One full run recorded a 0.3 second gap for a child delay of 350 ms. The parent measures the time between observed events and rounds to tenths of a second. A small scheduling difference at the midpoint can put the result below the 0.35 second assertion. The fixture now waits 450 ms and retains both assertions for maximum and current idle time. Three consecutive focused runs passed.

## Historical upgrade checks

The Pi 1.5.2 sandbox checks now reject hidden directories under the workstation home, including npm caches, NVM and previous installations. They still require explicit, version-matched fixtures. The edited scripts passed Node syntax checks. The old 1.5.2 runtime and Blackhole 0.5.8 checks were not rerun.

## Skill maintenance

All 41 skill directories present during the Node migration passed local validation. The [subsequent inventory](../skills/installed-skills-trim-verdict.md) covers the current checkout.

The npm package records in the [Linear](../skills/linear-cli-update-process.md#native-opensuse) and [Notion](../skills/notion-update-process.md#native-opensuse) guides describe upstream comparisons and previous installations. On this host the selected Linear executable is under Cargo and the selected Notion CLI is a Homebrew cask. Neither installation was changed. Dated records retain the package manager names that applied at the time.

## Root test command

The private ESM package defines only the test script and Node baseline. At migration time, `npm test` passed all 490 cases in the empty, offline home with no project dependencies. That count included 459 search, 16 former theme extension, 12 Linear and three npm host tests. Node 26.15.1 emits an experimental API warning when the Linear fixture calls `stripTypeScriptTypes`.

## Final verification

The checks ran on openSUSE with Node 26.15.1, npm 12.2.3 and Pi 1.10.0. The test sandbox had networking disabled and a disposable home. Bun was absent. The package-dependent checks used verified temporary copies. No dependency was installed into the checkout or globally.

| Checks | Passed |
| --- | ---: |
| Root `npm test` | 490 |
| `npm --prefix agent/extensions/github-ci test` | 78 |
| `npm --prefix agent/extensions/delegated-pi-loop test` with the target SDK | 1,653 |
| Discovery, tool guidance, session lifecycle and browser policy | 14 |
| Total, excluding reruns | 2,235 |

The three migrated suites retained all 487 cases and 1,882 assertion sites. The three CommonJS scripts for Fastlane, footer and Codex aliases passed separately. Both strict type checks passed with the separate compiler directory. All 41 skills passed validation. The active `agent/` tree, root package and README contain no Bun references. The historical migration and package records and archived research under `findings/` retain their original context.

A final `npm test` ran directly against the read-only checkout. A separate Pi RPC startup check used a temporary copy of the agent configuration with the root manifest and verified packages. It returned the expected commands and left settings unchanged. The empty offline profile still produced the [three model warnings](opensuse-migration-dec-2026.md#offline-verification) from the original openSUSE check. Live provider access was outside these tests.
