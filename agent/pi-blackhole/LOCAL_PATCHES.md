# Local pi-blackhole patches

## Pre-compaction notice on native openSUSE

Version 0.5.20 reads `showPreCompactionMessage` from [the tracked configuration](pi-blackhole-config.json). The value is `false`. Leave `PI_BLACKHOLE_SHOW_PRE_COMPACTION_MESSAGE` unset. An exported value takes precedence over the file. The workaround for 0.5.18 ended with the WSL launcher.

## 0.5.20 on Pi 1.10.0: installed on 2026-12-12

Use the three `0.5.20` helpers only on a verified disposable extraction under a canonical `TMPDIR`, in order: percentage, nullable headers, context edits. Run `port-0.5.20.test.mjs` with `PI_BLACKHOLE_0_5_20_TARBALL` and that `TMPDIR`, then the behavior, worker and context suites with `PI_BLACKHOLE_STOCK_ROOT`, `PI_BLACKHOLE_PACKAGE_ROOT` and `PI_BLACKHOLE_TEST_RUNTIME` (isolated Pi 1.10.0 plus Bridge 0.13.3). The guard suite pins the registry integrity and the full repaired identity. Retrieve the superseded 0.5.19 files with `git show 628e5f6:<path>`.

Stock `bf85d55ec9d78f1ca93c94cacb50aaf60e912cd2dfa4eab3ec71ef9533160b16` lacks all three repairs. The new overflow cut must look up the raw tool call, not its projected wrapper. The new worker cache keys and usage fields remain intact. The installed 149-file package `6bd0e41b250cfac9b9b575ae42aeaa58ed1e932fecce484af0dcaf9424813024` loads `./index.ts`, not the stock bundle. All 50 checks passed with a fresh sandbox per suite. The worker suite needs its own empty agent directory. Fresh offline SDK and RPC processes verified loading from the installed cache. See the [cutover record](../../docs/changelogs/pi-1.10.0-sequential-maintenance.md).

## 0.5.19 with three repairs installed on Pi 1.6.0

Installed on 2026-11-21 from the verified candidate graph, and unchanged after a fresh Pi start. The backup of the previous cache was later deleted at the user's request. The installed package has the repaired identity below. Before this, the cache held repaired 0.5.18 (`94240a11…`) while settings already pinned 0.5.19. See the [post-upgrade record](../../docs/changelogs/pi-1.6.0-post-upgrade-compatibility-and-skills.md).

Registry artifact: gitHead `db2fcaebbe8a19376ea46f0dbef7aa218edd10ba`, SRI `sha512-higTGzS5JBkSRCcj+30ZHvR8xyaRWGZnENv6Q6l9JVml4bk36lFmGvsyNlLGYxbj62nBVR1dLLNIoo6g9ShXBg==`. Upstream 0.5.19 still lacks all three repairs: stock fails eight of nine context checks and three of five percentage checks.

The helpers keep every guard and transformation. Only stock and prerequisite hashes changed, plus two context-edit anchors: the hook's type import now includes `ExtensionContext`, and the retained-tail predicate is now `isProviderConversationEntry`. The complete stock-to-repaired delta is line-identical to the accepted 0.5.18 delta apart from those two names. The repaired package has 147 files with identity `a78ea6b206254f8b31ae50a69ee45c54585ef890d4cb31c2ac51842673db7fea`; the manifest selects `./index.ts` and `dist` stays stock.

Results on Pi 1.6.0: guards 10/10, behavior 5/5, workers 25/25, context 9/9 including Blackhole-owned summaries with stock Bridge 0.13.0 and zero SDK calls. The worker suite now expects `showPreCompactionMessage: false` because 0.5.19 reads the file option; the wrapper variable still takes precedence. Configuration is unchanged. Upstream's new transient-failure cooldown (5 minutes) applies to the Gemini fallbacks; Terra primaries keep `cooldownHours: 0`. With GPT-6.2 Sol (500K) the effective threshold is 325,000 tokens, and with Astra (272K) it is 176,800.

## Blackhole 0.5.18 installed on Pi 1.5.2

The installed cache contains the exact reviewed three-repair package with its source entrypoint. Actual installed-file SDK and bundled/unbundled RPC checks pass. Configuration stays unchanged; existing Pi sessions need a full manual restart. Installation used normal-user operations without sudo and retained the old cache. See the [installation record](../../docs/changelogs/three-extension-upgrade-installation.md). Preparation sections below are historical.

## Historical preparation: Blackhole 0.5.18 with Pi 1.5.2

Increment C prepares only the private candidate. Live 0.5.15, configuration bytes, historical helpers/tests and accepted A/B1 evidence remain unchanged. Increment D's actual SDK and bundled/unbundled RPC checks now pass with the complete final graph, including tree restoration, compaction and graceful shutdown. Cutover/recovery is tested only on disposable trees; no live installation occurred. See the [combined preparation record](../../docs/changelogs/three-extension-upgrade-preparation.md).

The exact registry artifact has gitHead `90dc1aad8bd2e996efbb75fc9909de68e04d12d0`, archive SHA-256 `e65b1881a985e29e1332e981723f5965d9bb4a62c59d66f64eb27cfbd05e277a`, and SRI `sha512-+jvRzBfwmhzWgPEh/wpJO+9Iroouv6LL+0O02VcvlIWhBcnLUXCshJ50N0Oi0dAudj7ILbGL/5G8tdrc/rqDxA==`.

Apply these new helpers, in order, only to a fresh canonical extraction beneath an explicit canonical disposable `TMPDIR`:

1. `reapply-compact-after-percent-patch-0.5.18.mjs` preserves percentage precedence and the fixed-token fallback.
2. `reapply-nullable-provider-headers-patch-0.5.18.mjs` preserves null deletion markers through auth and attribution.
3. `reapply-context-edit-compaction-patch-0.5.18.mjs` preserves fresh-summary and capacity projection.

All three retain the exact accepted source transformations, with stock, patched and prerequisite hashes rederived from 0.5.18. They reject repository, installed `node_modules`, wrong-version, linked/shared, drifted and partial targets. Writable-file preflight opens all destinations before writing; repeat application preserves bytes and mtimes. This is not an atomic transaction or a concurrent-writer lock. Copy only the complete verified repaired package after testing. Its 147-file identity is `94240a11a1ac5c5a7c0fc69c7c4ccf3d0fef48ec28ced64d6f592f54c8665ea9`, hashing JSON of sorted `[relativePath, sha256]` pairs. Exactly nine source files and `pi.extensions` differ from stock. The manifest selects `./index.ts`; `dist` stays stock.

The repository retains helper guard, percentage/header, worker-header and edited-context tests for the three local repairs. Broader lifecycle and consolidation/memory suites remain local upgrade evidence.

The final isolated candidate passed 64 focused tests: 10 guards, five percentage/config cases, 25 fake-worker cases, nine context groups and ownership checks, four lifecycle fixtures, and eleven consolidation/memory cases. The 396 cut/cancel comparisons and custom omission/growth matrix remain active. Stock and repaired strict production checks cover all 137 roots against Pi 1.5.2's actual filesystem-extension declarations with zero diagnostics; six nullable-header controls fail on stock and pass on repaired source. Source bundling and manifest discovery pass. Bridge 0.12 is present in the native-summary hook check, but Blackhole owns the summary and makes zero Bridge SDK calls.

The 65% active declared-window policy, 180,000-token fallback, fixed worker budgets/models/fallbacks, `sessionFallback: true`, quiet switches and `midRunCompaction: "off"` remain unchanged. Native `compactAfterRatio` is not a replacement. New stock child-memory defaults, consolidation follow-up/shutdown behavior and other upstream changes remain intact. Pi 1.5.2 aborts and settles before shutdown; the recorded upgrade checks explicitly proved that order. Queued cancellation remains `aborted_agent_start`; replacement/shutdown remain exactly `stale_ctx`.

The inherited file loader still ignores `showPreCompactionMessage: false`; upstream now makes its effective display behavior work after compaction. C accepts that behavior rather than adding a fourth repair or environment wrapper. There is no explicit global `compaction.enabled: false`; C adds none. Native-auto-compaction disabling appears only in synthetic lifecycle fixtures.

Candidate reconciliation uses exact 0.5.18 with scripts disabled. Published `tsup: ^9.0.0`, TypeScript 6.0.3 and `postinstall` remain declared, but no package script runs. Only the required dependency closure changes: 43 installed additions and 25 uninstalled optional lock additions; no unrelated version changes or removals occur. Repaired Harness/BTW and accepted Pi/Bridge bytes stay intact. Exact commands, all dependency/file deltas, helper hashes, corrected fixture failures, logs, preservation proofs and limits are under `/home/gc/.pi-extension-upgrade-Jts5jY/c/REPORT.md`. Checks use Node 26.13.1, synthetic state, network-denied namespaces and fake transports. No live installation, reload, provider, browser or daemon acceptance is claimed.

## Pi 1.5.2 installed

The live cache now contains 0.5.15 with all three accepted repairs and the source entrypoint. Complete installed-byte and fresh SDK/RPC checks pass; no live helper or package reinstall ran. The 51 retained plus one revised shutdown result remains historical validation, not a new 52-case rerun. See the [installation record](../../docs/changelogs/pi-1.5.2-full-setup-installation.md). The preparation sections below remain historical.

These notes track local changes made under `~/.pi/agent/npm/node_modules/pi-blackhole/`. Package upgrades or reinstalls can overwrite those files, so re-check this file after every `pi-blackhole` upgrade.

## Pi 1.5.2 full-setup preparation, not deployed

Retain 0.5.15 and the identical three-helper repair chain. Exact-target acceptance covers 51 retained cases plus one revised shutdown case, with cancellation/no-extra-work assertions intact; the original 51/52 run remains failed evidence. Stock/repaired production and nullable-header strict checks pass using Pi 1.5.2's actual filesystem-extension declarations. The selected-graph SDK and bundled/unbundled RPC check also passes. No production source/configuration or historical fixture changed, and 0.5.18 remains held.

See the [full preparation record](../../docs/changelogs/pi-1.5.2-full-setup-maintenance-preparation.md) and `RUN/reports/s10` and `RUN/reports/s10-fix` for exact bindings, results and limits. Helpers still target verified private TMPDIR extractions, never live packages. This is not installed-byte or live-provider acceptance.

## C2 combined preparation: 0.5.15, not deployed

The candidate now pins 0.5.15. A fresh scripts-disabled offline `npm ci` reconstructs the selected Pi 1.4.0 graph under `RUN/reports/increment-c2/target/agent/npm`. The supported Pi installer preserves settings filters and manifest/lock bytes. The reviewed three-helper chain runs only on fresh canonical TMPDIR extractions; complete verified package bytes are then copied into that isolated cache.

The C2 graph passes all 52 focused tests and three strict checks, including B1 custom-message capacity, 396 no-edit cut/cancellation comparisons, actual source discovery, lifecycle and summary ownership. With Bridge present, Blackhole owns its summary and makes zero Bridge SDK requests. Raw history, recall, OM ownership, quiet configuration and fixed worker budgets remain unchanged. Upstream memory behavior remains accepted; the inherited `showPreCompactionMessage` loader limitation remains unrepaired.

Commands, fingerprints, corrected fixture failures and the explicit-target offline smoke entrypoint are in `RUN/reports/increment-c2/`. C2 is isolated preparation, not a record of live installation or current-session activation. Historical preparation evidence below remains unchanged.

## Pi 1.4.0 / Blackhole 0.5.15 isolated preparation, not deployed

Increment B's three-helper 0.5.15 preparation chain includes the verified B1 capacity remediation. This is preparation, not deployment. It does not select or install that version in user settings or the active package graph. The accepted percentage/header helpers and their behavior/worker tests remain byte-identical. Historical helpers and existing configuration remain unchanged.

Use the SRI-verified `pi-blackhole@0.5.15` archive with SHA-256 `b3c25b2e4d4b7970313a09ac4fa9c2a6c907dddaf88848c774cd2513f2d1d397`. Apply `reapply-compact-after-percent-patch-0.5.15.mjs`, `reapply-nullable-provider-headers-patch-0.5.15.mjs`, then `reapply-context-edit-compaction-patch-0.5.15.mjs` to an explicit canonical extracted package under a disposable `TMPDIR`. Never target the repository or an installed `node_modules` tree. The helpers preflight exact prerequisites, version, source, links and patch state. Clean reinstall reproduces all patched bytes. Repeated application preserves bytes and mtimes. The manifest selects patched `./index.ts`; `dist/index.js` remains stock. Preflight is not an atomic transaction.

The context helper changes only the 0.5.15 hook. Normal and unobserved fresh summaries remain message-only. The separate pressure/final capacity view honors canonical active custom-message omissions and replacements. Omitted custom entries keep zero-content anchors with original IDs/order. It preserves source identity/ref alignment, raw history/recall, previous summaries, OM ownership and tool pairing. It retains stock no-edit cuts/cancellations and the new minimal split-turn behavior. It does not restore the old hook or add a fourth repair. New upstream supersession, deterministic decision capture and reflection timestamps remain unchanged.

Repaired hook SHA-256: `b9f771eb57d8d0580ced08553a5241d72c478f9b0632db21e8b0873381fdc823`. Context helper SHA-256: `6d3b7a30473eb5f2a697544203c3f3991da36b038c77426fb3cbb5b367368da8`. Stock hook remains `8bf4a1eeb40fe2016b911aaa1b0f178d9a53da594644bbe0f7e69cdf0e83afaa`. The prior hook `6dbbf1f056cc828d5b154141d42f5ff0243ecee60628b374856faf3cd8ea07e1` is superseded, not a deployment source.

The repaired complete-chain suite passes 52 tests: 10 guards, 8 context groups, 4 lifecycle fixtures, 5 percentage/config tests and 25 fake worker-transport tests. Strict stock, patched and nullable-header contract checks pass against Pi 1.4.0 with zero diagnostics. Context tests retain 396 stock cut/cancel comparisons plus projected and stock pressure/append capacity checks. B1's public Pi omission/growth matrix now has zero mismatches across eight combinations and eight passing no-edit controls, versus eight historical mismatches. Custom content stays excluded from fresh summaries. Boundary anchors, latest/off-branch edits and raw history/ID/ledger preservation pass. Unobserved and pressure settings are synthetic test inputs only. The inherited `showPreCompactionMessage` loader limitation remains, without a repair.

See [the context port notes](CONTEXT_EDIT_PATCH.md) and `/home/gc/worktree/pi-extensions-1.4.0-iZ3kXz/reports/increment-b/remediation-b1/handoff.md` for current hashes, fresh roots, exact commands, corrected fixture failures and limits. Pre-remediation B roots/logs remain historical evidence; the earlier B handoff's completion claim did not cover B1. A evidence remains under `reports/increment-a`; its two-patch roots are not complete deployment sources. All-package reconciliation, combined acceptance and live deployment are deferred.

## Earlier Pi 1.4.0 preparation: retain `pi-blackhole@0.5.13`, not deployed

The isolated candidate retains 0.5.13 and all three existing helpers in the documented order. Latest 0.5.15 changes tail/projection/supersession behavior and would require patch redesign. No fourth patch or native `compactAfterRatio` substitution was added.

Exact Pi 1.4.0 checks pass: 11 guard tests, 13 fake worker-transport tests, four deferred/queued/replacement/shutdown fixtures, 162 stock projection comparisons plus retained pairing/omission/raw-history assertions, and strict stock/patched production types. The installed entry remains patched `./index.ts`; repeated application preserves bytes and mtimes. Actual Blackhole ownership with selected Bridge 0.9.3 makes zero Bridge SDK requests.

The 65% policy, 180,000 fallback, fixed worker budgets, quiet controls and disabled mid-run compaction remain unchanged. Larger Codex and Haiku context windows raise effective thresholds. Native summary output-cap removal is separate. The inherited `showPreCompactionMessage` loader limitation remains. These are offline checks, not a new live-installation or full upstream-suite claim. See the [Pi 1.4.0 preparation report](../../docs/changelogs/pi-to-1.4.0-compatibility-preparation.md) for calculations, evidence and limits.

## 2026-10-16: `pi-blackhole@0.5.13` live upgrade

The live package, npm manifest/lock, and Pi settings pin **0.5.13** on Pi 1.1.0. The 0.5.13 changelog adds thinking-only worker models, observer turn-cap partial coverage, notice dedupe, and quieter fold debug logs. Stock still lacks all three local patches.

The `-0.5.13.mjs` helpers are the 0.5.12 helpers with the version and every stock, patched, and prerequisite hash rederived from the published 0.5.13 archive. All edit anchors are unchanged. The patch delta (stock to patched) is line-identical to the 0.5.12 delta. Archive SRI:

`sha512-wBFrl4xH9FFWZeD54N54mX4i1TgfruOTzVM8KNDx4H8ygfciv0WGavD/R17KOl16w3rT6kG63e1kxOy5sBUuTw==`

Apply them in the same order to an extracted package under `TMPDIR` (they refuse `node_modules`), then copy the ten changed files into the live package after confirming the live stock bytes match the archive:

```bash
node agent/pi-blackhole/reapply-compact-after-percent-patch-0.5.13.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-nullable-provider-headers-patch-0.5.13.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-context-edit-compaction-patch-0.5.13.mjs "$TMPDIR/isolated-package"
```

Verification:

- The live patched 0.5.12 package matched the 0.5.12 helper output byte-for-byte before the upgrade.
- Second helper passes return `already patched`.
- Official tag `v0.5.13` (`1907ede09b5f81922a149ff1622a42325b60b87e`) sources match the npm archive. With the pnpm lockfile, `tsc --noEmit` passes on patched sources. Stock and patched each pass 2,698/2,699 tests. The one failure, `writeConfig blocks a real-home-like dir`, also fails on stock under a synthetic `HOME`.
- Live package equals the patched candidate; `pi.extensions` is `["./index.ts"]`. A fresh `pi -p` run answered, and RPC `get_commands` lists `blackhole`, `blackhole-export`, `blackhole-memory`, and `blackhole-recall`.

The npm install also added 100 optional `@aws-sdk/*` and related packages that `@earendil-works/pi-ai@1.3.0` declares and the old lock omitted. No existing package changed version. Rollback copy of patched 0.5.12, npm manifest/lock, settings, and config: `/home/gc/.pi-upgrade-rollback-blackhole-0.5.13-3AnPia`.

## Pi 1.1.0 preparation: `pi-blackhole@0.5.12` isolated port, not deployed

The worktree settings pin exactly **0.5.12**. The isolated runtime uses Pi **1.1.0**. No live package, original settings, or original sessions were changed. Historical helpers remain unchanged. There is no 0.5.12 live entrypoint.

Official `v0.5.12` resolves to `a2e4c136bb0e8775cca0e8b2583f5d24e86776fb`. Upstream widens Pi peers to `<2.0.0` and changes worker budgeting, completion, and stream refusal handling. Stock still lacks all three local patches. Their transformations are identical to the accepted 0.5.10 transformations. Fingerprints and complete prerequisite hashes were rederived from the published 0.5.12 archive, not bypassed with a version change.

Pinned npm archive SRI:

`sha512-Py9Dv01rv6Fz4pnVqNJWGemmUralYbFnkQC1BRyoEddsBtGCfPRiIKX5BYmLZG3ukSwY2PXLItw4k284kuySuQ==`

Extract that archive into an explicit disposable package root under `TMPDIR`, outside the repository and outside `node_modules`. Apply the new helpers in order:

```bash
node agent/pi-blackhole/reapply-compact-after-percent-patch-0.5.12.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-nullable-provider-headers-patch-0.5.12.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-context-edit-compaction-patch-0.5.12.mjs "$TMPDIR/isolated-package"
```

The helpers retain canonical-path, version, exact-source, prerequisite, link, partial-state, and drift refusal guards. They require an explicit target. Repeat application preserves bytes and mtimes. Preflight does not make the writes atomic; stop and inspect an interrupted application. The manifest changes only `pi.extensions` to `["./index.ts"]`. The stock bundle and all other package files remain unchanged.

Verification in `/home/gc/worktrees/pi-config-1.1.0-UkWvry`:

- `port-0.5.12.test.mjs`: 11/11 passed, including clean application, order, reinstall, byte/mtime idempotence, bad SRI, malformed identity, version/source/prerequisite drift, partial states, and links.
- Stock and patched strict production typechecks: all 129 TypeScript files passed against exact target declarations. Six nullable-header assignment checks fail on stock as expected and pass on patched source.
- The official-tag upstream suite: stock and patched each passed 2,613/2,613 tests across 138 files. All 129 published production files match the official tag before patching. Tests ran offline with isolated dependencies and synthetic HOME.
- RUN-adapted copies of the four existing lifecycle fixtures: 4/4 passed without weakening lifecycle assertions. Settled and queued compaction preserve projected summaries and raw history. Replacement and shutdown skip stale deferred compaction.
- Existing context-edit fixture mode passed 162 stock cut/cancel comparisons plus active/latest/off-branch edits, omitted boundaries, both tail policies, tool checkpoints, compiler references, raw recall, and synthetic JSONL checks.
- `port-0.5.12-workers.test.mjs`: 13/13 passed through the target agent loop, auth facade, attribution, and fake HTTP transport. Observer, reflector, and dropper cover success, cancellation, HTTP refusal, and synchronous stream refusal. Null headers delete the provider's User-Agent and the attribution client header before fake dispatch.

Configuration bytes, model identities and fallback order, fixed worker budgets, `midRunCompaction: "off"`, dropper pressure, theme, and configured quiet switches are unchanged. **Reproduced baseline limit:** the file loader ignores `showPreCompactionMessage: false` and returns its default `true`. Untouched 0.5.10 with isolated Pi 0.99.2 and stock 0.5.12 with Pi 1.1.0 reproduce the same behavior. This port does not add a fourth patch to change it. `statusBar` and `showWorkerNotifications` remain effectively false.

The runtime contains all 138 exact patched package-owned files. SDK package discovery resolves patched `index.ts`, not `dist/index.js`. Installation preserved 16,671 pre-existing dependency files or links, including bytes and file mtimes. The existing AWS compatibility pins remain in the runtime locks. Exact commands, exits, manifests, source hashes, fixture adaptations, type bindings, and graph evidence are under `RUN/reports/blackhole-b-*` and `RUN/reports/commands.jsonl`. No real inference, credentials, browser, delegation, or live activation was tested. Later package increments remain deferred.

## 2026-10-01: `pi-blackhole@0.5.10` isolated port, not deployed

The isolated compatibility candidate and worktree settings pin exactly **0.5.10** against Pi **0.99.2**. The original `~/.pi` installation is unchanged. The three new `-0.5.10.mjs` helpers preserve the accepted percentage threshold, nullable provider headers, and fresh `context_edit` summary transformations. They retain version/source, prerequisite, isolation, link, partial-state, drift, and byte/mtime idempotence guards. All older helpers remain unchanged. There is no 0.5.10 live entrypoint.

Use a stock package extracted from the SRI-verified 0.5.10 archive under an explicit disposable `TMPDIR` outside the worktree. The helpers reject `node_modules` targets. Apply them in this order:

```bash
export TMPDIR=/home/gc/worktrees/pi-0992-20261001T105108Z-57871/tmp
node agent/pi-blackhole/reapply-compact-after-percent-patch-0.5.10.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-nullable-provider-headers-patch-0.5.10.mjs "$TMPDIR/isolated-package"
node agent/pi-blackhole/reapply-context-edit-compaction-patch-0.5.10.mjs "$TMPDIR/isolated-package"
PI_BLACKHOLE_0_5_10_TARBALL=/home/gc/worktrees/pi-0992-20261001T105108Z-57871/archives/pi-blackhole-0.5.10.tgz node --test agent/pi-blackhole/port-0.5.10.test.mjs
```

The focused gate passed 8/8 tests. Strict compilation passed for all 123 production files in both stock and patched candidates against target declarations. The adapted offline lifecycle fixture passed 1/1 through manifest-selected `./index.ts`: one fake-provider request, one settled compaction, projected canaries, and unchanged raw JSONL prefix. Configuration bytes remain unchanged. Runtime manifests/locks select 0.5.10; exact package replacement preserved all other runtime dependency bytes and mtimes without npm pruning. Run package/runtime checks through the RUN `run-command.mjs` offline sandbox. These checks do not establish live activation or broader lifecycle coverage for 0.5.10.

## 2026-09-27 — `pi-blackhole@0.5.9` local port and live deployment

The 0.5.9 changelog adds worker notifications, elapsed worker timeouts, early worker completion, cache retention, capped recall drill-downs, dropper pool-pressure fixes, Git environment isolation, and settings persistence. It does not include this installation's percentage threshold, nullable `ProviderHeaders`, or fresh `context_edit` compaction repair. The live package, npm manifest/lock, and Pi settings now pin **0.5.9**. The three local patches are applied to its source and its manifest selects `./index.ts`. `showWorkerNotifications: false` preserves quiet output; `dropperPressureThreshold: 1` disables the newly effective pool-pressure trigger without disabling normal dropper cadence. Cache warming remains off. Fresh-process activation was confirmed after deployment.

Three separate, version- and stock-source-pinned candidate helpers apply in order to an explicit disposable package root only: `reapply-compact-after-percent-patch-0.5.9.mjs`, `reapply-nullable-provider-headers-patch-0.5.9.mjs`, and `reapply-context-edit-compaction-patch-0.5.9.mjs`. They reject the installed `node_modules` path and incomplete/drifted patch sets before writing. The first helper changes three source files and switches only the manifest's `pi.extensions` from the stock bundle to patched `index.ts`; the other helpers require exact predecessor bytes. The existing 0.5.8 helpers remain necessary and must not be run against 0.5.9.

The registry-SRI-pinned offline test suites for all three helpers, `port-0.5.9-integration.test.mjs`, `port-0.5.9-package-discovery.test.mjs`, and `port-0.5.9-lifecycle.test.mjs` passed independent review. Together they verify a clean stock-to-patch/reinstall cycle, second-pass byte/mtime idempotence, drift refusal, strict production-source typecheck of 123 files with zero stock and patched diagnostics, source bundling, manifest-based Pi 0.87.1 loading with a stock-bundle negative control, and one fake-provider settled-turn compaction after `agent_before_settle`. The summary uses projected `context_edit` content and leaves prior raw JSONL unchanged. Acquire an isolated 0.5.9 tarball and set `PI_BLACKHOLE_0_5_9_TARBALL` to its `/tmp` path for these tests; they check its pinned npm SRI before extraction. The percentage and nullable-header suites need `node --experimental-vm-modules --test --test-isolation=none`.

Additional reviewed Pi 0.87.1 tests cover a real queued follow-up, `AgentSessionRuntime.newSession()` while a deferred wait is pending, and `AgentSessionRuntime.dispose()` during a held settlement boundary. Queued work cancels the first wait and compacts only after final settlement. Replacement and graceful shutdown each skip the old wait through `stale_ctx` without compacting or rewriting the original synthetic JSONL. Each focused test passed 1/1 against a SRI-pinned three-patch candidate whose package-owned bytes match live 0.5.9. Fresh RPC activation, real-provider, delegated-path, Browser Harness, and interactive theme/footer checks also pass. A reinstall without ported patches would load stock `dist/index.js` and lose context-edit-aware summaries.

## 0.5.9 live-reapply helper

`agent/pi-blackhole/reapply-live-0.5.9-patches.mjs` applied the three reviewed patches to the live 0.5.9 package. Do not run the old 0.5.8 helpers against 0.5.9.

The CLI requires both `--live` and an explicit absolute `--tarball` path. It accepts no target argument or environment override. Its only target is the repository-derived `agent/npm/node_modules/pi-blackhole`, currently `/home/gc/.pi/agent/npm/node_modules/pi-blackhole`. The exported `reapplyIsolatedPatches(target, tarballPath)` permits only explicit disposable roots under the OS temp directory, outside this repository.

The helper reads a local, canonical, unlinked archive file. It verifies this pinned npm registry SRI before extraction:

`sha512-VlCdj0Dy7T+Qx9tZKjExpCcJ77vZNMWi4qvPddo7ed9dVCUn3Npjub3kveYOsj8gCNvoWpviIe0UBywlTu6irQ==`

It extracts into a private temporary directory and applies the unchanged accepted percentage, nullable-header, and context-edit candidates in that order. It then compares the complete target inventory with those exact stock and patched bytes. All 132 package-owned files, including the 123 production TypeScript files, manifest and bundle, must match one complete state. Mixed, partial, missing, extra or drifted files are refused before any target write. Temporary reference construction can still write under the OS temp directory during a refused invocation.

The package must be exactly `pi-blackhole@0.5.9`. The root and package-owned paths must be canonical and not symlinked. Every package-owned file must be a regular file with one hard link. The helper opens all ten write targets without truncation and rechecks file identity and bytes before writing. A fully patched target returns without changing its bytes or modification times.

Only these nine source files and the manifest's `pi.extensions` are changed:

- `src/core/unified-config.ts`
- `src/om/model-budget.ts`
- `src/commands/memory.ts`
- `src/om/runtime.ts`
- `src/om/provider-stream.ts`
- `src/om/agents/observer/agent.ts`
- `src/om/agents/reflector/agent.ts`
- `src/om/agents/dropper/agent.ts`
- `src/hooks/before-compact.ts`

`pi.extensions` becomes `["./index.ts"]`, after writing the source files. The helper preserves `main`, all dependency declarations, `dist`, npm's parent manifest and lockfiles, settings, local configuration, and the existing helpers. No npm commands, package code, providers, sessions, network requests or browser processes run.

An optional root `node_modules` directory is allowed only as a separate dependency tree. Its regular files must have one hard link. Internal npm `.bin` symlinks are allowed, but links outside that dependency tree, dangling links, and a linked dependency root are refused. The helper checks dependency bytes and filesystem metadata before and after patching. It never patches dependencies.

### Offline preparation check

Run from `/home/gc/.pi` using the existing verified archive:

```bash
PI_BLACKHOLE_0_5_9_TARBALL=/tmp/pi-blackhole-0.5.9-increment1-aqrwBx/pi-blackhole-0.5.9.tgz node --test agent/pi-blackhole/reapply-live-0.5.9-patches.test.mjs
```

All 57 preparation tests passed under Node 24.18.0 before deployment. They verify exact ten-file output, second-pass byte/mtime idempotence, clean reinstall reproducibility, npm manifest/lock and nested dependency preservation, version and source drift refusal, partial/mixed states, link refusal, bad archive SRI, and CLI gating. The test requires live 0.5.8 and must not be run unchanged after this upgrade. A separate live second pass returned `already patched: pi-blackhole@0.5.9`.

### Live application and future reinstallation

After installing stock 0.5.9 with package writers stopped and Pi idle, reapply the local patches with:

```bash
node agent/pi-blackhole/reapply-live-0.5.9-patches.mjs --live --tarball /tmp/pi-blackhole-0.5.9-increment1-aqrwBx/pi-blackhole-0.5.9.tgz
```

The live upgrade used this command after `npm install pi-blackhole@0.5.9 --save-exact --ignore-scripts --no-audit --no-fund`; a second invocation was byte-idempotent. An isolated Pi 0.87.1 loader probe then discovered the actual installed package from its manifest and verified nine hooks and context-edit-aware fresh summary input with zero network, browser, inference, or original-session access. Use an explicit path to another copy with the same pinned SRI if the temporary archive expires. The rollback copy of patched 0.5.8 and its manifests/settings/configuration is `/home/gc/.pi-upgrade-rollback-blackhole-0.5.9-lZNZJE`. Never open a Pi 0.87.1-written session under an older Pi during rollback. Fresh-process activation has passed.

**Limits:** this is not an atomic ten-file transaction and does not lock out concurrent writers. Do not run it during npm operations or other package edits. An I/O failure or process interruption can leave a partial patch set; the next run refuses that state rather than repairing or reverting it. Stop and inspect any failed application. Recovery requires a separately authorized clean reinstall. The application and idempotent re-run succeeded. Focused lifecycle tests: `PI_BLACKHOLE_0_5_9_TARBALL=/tmp/pi-blackhole-0.5.9-increment1-aqrwBx/pi-blackhole-0.5.9.tgz node --test --test-concurrency=1 agent/pi-blackhole/port-0.5.9-lifecycle.test.mjs agent/pi-blackhole/port-0.5.9-queued-continuation.test.mjs agent/pi-blackhole/port-0.5.9-session-replacement.test.mjs agent/pi-blackhole/port-0.5.9-shutdown.test.mjs`.

## 2026-09-26 — `pi-blackhole@0.5.8` port

The published 0.5.8 release adds `compactAfterRatio`, but its threshold precedence and fallback differ from this local policy. Keep `compactAfterPercent: 0.65`: use the active model's declared `contextWindow`, then fixed `compactAfterTokens: 180000` if the declaration is unavailable. The patch now integrates with `src/om/model-budget.ts` and updates `/blackhole-memory` display. It switches the package's advertised extension entrypoint from the published `dist/index.js` to the patched `index.ts` because changes to source alone are inactive. The existing nullable-header patch also updates `src/om/provider-stream.ts` to keep `null` deletion markers across the attribution merge. The percentage helper rejects other package versions and is byte-idempotent. The legacy nullable-header helper checks exact source anchors but has no upfront version gate and can leave partial edits if a later anchor fails; never run it on another version. The separate 0.5.9 candidate fixes that guard and preflights all writes.

The local test suite, source typecheck, and build passed against Pi 0.87.1. Stock and patched 0.5.8 both fail the same two optional Undici dispatcher tests under Node 24.18.0; `providerIdleTimeoutMs` remains unset. The upgrade also explicitly sets `recallResponseMaxChars: 0`, `reflectionsPoolMaxTokens: 0`, `showPreCompactionMessage: false`, and `statusBar: false`. Fresh context-edit compaction input is covered by the separate local patch below. The target-bound deferred-compaction test passes for one settled turn; the current 0.5.9 suite also covers replacement and shutdown cancellation.

## 2026-09-27 — Pi 0.87.1 fresh context-edit compaction input

The former `pi-blackhole@0.5.8` hook uses Pi's public `buildSessionProjection()` to omit or replace selected active-branch messages before fresh compaction. It does not change raw stored history, raw recall, existing summaries, observational memory, or compaction ownership. The offline stock-to-patch, reinstallation, loader, compiler, projection, and idempotence tests passed; three independent reviews found no blocking issue. These historical 0.5.8 commands must not be used on the live 0.5.9 package. For 0.5.9 use the guarded helper above. The 0.5.8 reapply commands were:

```bash
node ~/.pi/agent/pi-blackhole/reapply-context-edit-compaction-patch.mjs
node --test ~/.pi/agent/pi-blackhole/reapply-context-edit-compaction-patch.test.mjs
```

See `agent/pi-blackhole/CONTEXT_EDIT_PATCH.md` for exact boundaries and limits. Restart Pi or run `/reload` while idle after applying the source patch. The isolated `auto-compaction-lifecycle.test.mjs` initializes Pi's theme through its public API. It passed against published Pi 0.87.1 and patched Blackhole 0.5.8: `agent_end` waited through `agent_before_settle`, then exactly one compaction ran after settlement. Its summary excluded an omitted `context_edit` canary, included a visible canary, and left prior raw history unchanged. The current 0.5.9 lifecycle suite also covers queued continuation, replacement, and shutdown cancellation.

## 2026-06-26 — `compactAfterPercent` for auto-compaction only (historical details)

Why: the stock config uses fixed token thresholds. With a 1M-token session model, the previous `compactAfterTokens: 180000` compacted at only ~18% of context. We only want percentage scaling for auto-compaction; worker thresholds stay fixed because worker models may have smaller context windows (for example 200k).

Config:

```json
{
  "compactAfterPercent": 0.65,
  "compactAfterTokens": 180000
}
```

Behavior:

- If the active session model exposes `contextWindow`, auto-compaction threshold is `floor(contextWindow * compactAfterPercent)`.
- If no valid `contextWindow` is available, it falls back to `compactAfterTokens`.
- On the patched `pi-blackhole@0.5.1`, the same effective threshold was used by both the safe `agent_end` path and the opt-in `turn_end` path. In 0.5.8, the patched `autoCompactThreshold()` feeds the trigger and the command display.
- Worker settings (`observeAfterTokens`, `observerChunkMaxTokens`, `reflectorInputMaxTokens`, `dropperInputMaxTokens`, etc.) remain hardcoded and are not percentage-scaled.
- This configuration explicitly keeps `midRunCompaction: "off"`; `ctx.compact()` aborts the shared run signal, so `turn_end` compaction is unsafe with nested/background extension work.

Patched files:

- `~/.pi/agent/npm/node_modules/pi-blackhole/src/core/unified-config.ts`
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/compaction-budget.ts` (new helper)
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/compaction-trigger.ts`
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/commands/memory.ts`

Stock `pi-blackhole@0.5.1` loaded `index.ts`. Version 0.5.8 loads `dist/index.js` by default, so the new helper changes its package extension entrypoint back to the patched `index.ts`.

Reapply helper:

```bash
node ~/.pi/agent/pi-blackhole/reapply-compact-after-percent-patch.mjs
# Optional isolated-package target for upgrade testing:
node ~/.pi/agent/pi-blackhole/reapply-compact-after-percent-patch.mjs /tmp/pi-blackhole-package
PI_BLACKHOLE_PACKAGE_ROOT=/tmp/pi-blackhole-package node --test ~/.pi/agent/pi-blackhole/reapply-local-patches.test.mjs
```

Quick verification after an upgrade:

```bash
rg --no-ignore "compactAfterPercent|effectiveCompactAfterTokens|compactThreshold\\.tokens" ~/.pi/agent/npm/node_modules/pi-blackhole/src ~/.pi/agent/pi-blackhole/pi-blackhole-config.json
```

Expected result in 0.5.8: matches in the config, `src/core/unified-config.ts`, `src/om/model-budget.ts`, and `src/commands/memory.ts`. Check `package.json` for `pi.extensions: ["./index.ts"]`. If the source matches disappear after an upgrade, reapply this patch or port it to the new version.

After reapplying, restart Pi or run `/reload`. Then `/blackhole-memory` should show compaction like `triggers at 650,000 = 65% of 1,000,000` when the active model has a 1M `contextWindow`.

## 2026-06-30 — OM worker auth fallback for env-only providers (retired 2026-07-19)

Pi 0.80.10's `ModelRegistry.getApiKeyAndHeaders()` compatibility facade now delegates to `ModelRuntime.getAuth()` and returns canonical provider auth, including ambient environment-backed credentials. The local fallback duplicated that resolution and was removed during the 0.80.10 upgrade.

Retirement verification used a command-backed `models.json` credential, request-time credential switching and error redaction, an ambient `GEMINI_API_KEY`, and the compatibility facade. All checks passed. Do not reapply `reapply-om-auth-fallback-patch.mjs`; that helper has been removed.

## 2026-09-06 — `pi-blackhole@0.5.1` port and behavior-preserving config

Version 0.5.1 adds Pi 0.85.1 bundled-runtime adapter support, unified `session_compact_failed` handling, custom provider+API stream identity, and lazy loading. It also adds a provider-visible retained tool-output budget that defaults to 20,000 tokens. This configuration sets `retainedToolOutputMaxTokens: 0` so the package upgrade does not change the previous tool-output projection policy.

Both local patches remain required in 0.5.1. The percentage helper was ported to the new source while the package's stock `index.ts` entrypoint is retained. The nullable-header helper also preserves the new worker `env` propagation while removing only the invalid header narrowing.

The full upstream suite passes 1,551 of 1,553 tests under Node 24.18.0 before and after the local patches. The same two untouched optional positive `providerIdleTimeoutMs` dispatcher tests fail because of their Undici test harness; this config leaves `providerIdleTimeoutMs` unset, so that wrapper is inactive. Typecheck and build pass against Pi 0.85.1.

## 2026-08-09 — nullable provider headers for Pi 0.84.1+

Why: Pi 0.84.1 preserves `null` header values as deletion markers in `ProviderHeaders`. Stock `pi-blackhole@0.4.5` casts these headers to `Record<string, string>`, which hides valid deletion markers at its worker boundary.

Behavior:

- Blackhole carries Pi's `ProviderHeaders` unchanged into observer, reflector, and dropper requests.
- A `null` header value continues to suppress the matching provider default.
- API keys, provider endpoints, fallback order, and worker behavior stay unchanged.

Patched files:

- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/runtime.ts`
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/provider-stream.ts` (0.5.8 attribution merge)
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/agents/observer/agent.ts`
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/agents/reflector/agent.ts`
- `~/.pi/agent/npm/node_modules/pi-blackhole/src/om/agents/dropper/agent.ts`

Reapply helper:

```bash
node ~/.pi/agent/pi-blackhole/reapply-nullable-provider-headers-patch.mjs
```

Quick verification:

```bash
rg --no-ignore "ProviderHeaders|headers: auth.headers" ~/.pi/agent/npm/node_modules/pi-blackhole/src/om
```

Expected result: the runtime and three worker argument types use `ProviderHeaders`, with no cast to `Record<string, string>`.

## 2026-07-19 — public custom-provider stream bridge for Pi 0.80.8+ (retired 2026-08-09)

Why: `pi-blackhole@0.3.9` scanned the removed private `modelRegistry.registeredProviders` map during `agent_start`. Pi 0.80.8 replaced registry internals with `ModelRuntime`, so custom worker providers such as Claude Bridge could no longer be copied into Blackhole's cross-module stream bridge.

Retirement: `pi-blackhole@0.4.5` and `0.5.1` include public `getRegisteredProviderIds()` and `getRegisteredProviderConfig()` discovery in `src/om/provider-stream.ts`, plus the legacy private-map fallback. The helper now verifies upstream support and exits without editing.

Behavior:

- The one-time fallback scan enumerates extension providers with public `ModelRegistry.getRegisteredProviderIds()`.
- It reads each public registration with `getRegisteredProviderConfig()` and captures custom `streamSimple` functions.
- The old private-map path remains only as backward compatibility for pre-0.80.8 Pi releases.
- Worker model IDs, fallback order, tools, commands, and thresholds are unchanged.

Patched file:

- `~/.pi/agent/npm/node_modules/pi-blackhole/index.ts`

Reapply helper:

```bash
node ~/.pi/agent/pi-blackhole/reapply-provider-stream-bridge-patch.mjs
```

Quick verification after an upgrade:

```bash
rg --no-ignore "getRegisteredProviderIds|getRegisteredProviderConfig" ~/.pi/agent/npm/node_modules/pi-blackhole/index.ts
```

Expected result on `pi-blackhole@0.5.1`: the helper reports `upstream support present`, and `src/om/provider-stream.ts` contains the public registry facade plus the legacy fallback.
