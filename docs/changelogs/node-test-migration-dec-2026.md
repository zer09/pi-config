# Node test migration, December 2026

This work starts at `dca3ff0` on `opensuse-migration-dec-2026`. The [openSUSE audit](opensuse-migration-dec-2026.md#bun-references) recorded three test suites that needed Bun and several Node checks that looked for its global packages. The migration uses the Node test runner and npm. Test fixtures stay offline.

## Linear documentation tests

Run `node --test agent/skills/linear-cli/scripts/generate-docs.test.ts` from the root. Node strips types from the generator before running it in the existing VM with a mock filesystem and mock commands. All 12 tests passed, including the help round trip and the three failure-before-write cases. The Linear skill passed local validation. No live CLI, account, regenerated reference or new dependency was needed.

## Retained theme tests

Run `node --test agent/extensions/theme-overrides/index.test.ts`. The test redirects the Pi import while loading the fixture and restores built-in methods after each case. All 16 tests passed under Node. The historical upgrade check still extracts the same `ExecResult` contract. No theme entry point was restored.
