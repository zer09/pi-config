# Node test migration, December 2026

This work starts at `dca3ff0` on `opensuse-migration-dec-2026`. The [openSUSE audit](opensuse-migration-dec-2026.md#bun-references) recorded three test suites that needed Bun and several Node checks that looked for its global packages. The migration uses the Node test runner and npm. Test fixtures stay offline.

## Linear documentation tests

Run `node --test agent/skills/linear-cli/scripts/generate-docs.test.ts` from the root. Node strips types from the generator before running it in the existing VM with a mock filesystem and mock commands. All 12 tests passed, including the help round trip and the three failure-before-write cases. The Linear skill passed local validation. No live CLI, account, regenerated reference or new dependency was needed.

## Retained theme tests

Run `node --test agent/extensions/theme-overrides/index.test.ts`. The test redirects the Pi import while loading the fixture and restores built-in methods after each case. All 16 tests passed under Node. The historical upgrade check still extracts the same `ExecResult` contract. No theme entry point was restored.

## Web search tests

Run `npm --prefix agent/extensions/web-search test`. The loader runs only in test processes. Provider code, HTTP mocks, fake Google Cloud commands and private configuration boundaries stay unchanged. Each table row registers its own Node test.

All 459 tests passed. Strict equality exposed a difference in the Tavily fixture. The parser returns an explicit `score: undefined` for a nonnumeric score, so the test now checks that exact object. Two response-length assertions also check the exact character count.

## npm package discovery

The [test helper](../../agent/tests/npm-host.mts) reads `npm root -g`. A local `npm --prefix` for running a script must not redirect that global lookup. The SDK tests can also find Pi next to Node when npm is unavailable.

- Fastlane, footer, Codex aliases and session checks accept an absolute `PI_TEST_NODE_MODULES` directory. Explicit selections never fall back to a different host.
- The session sandbox resolves Pi's own copy of `pi-ai` first and accepts a flat SDK directory too. It still mounts the configured package cache separately.
- GitHub CI uses `PI_GITHUB_CI_HOST_NODE_MODULES` for an isolated target. Without that variable the tests find the native npm Pi package and its nested TypeBox.

The three extension scripts, 78 GitHub CI tests and 14 discovery, session and browser policy tests passed. The session and policy checks used temporary package copies verified against the [installation record](pi-1.10.0-sequential-maintenance.md).
