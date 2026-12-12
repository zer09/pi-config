# Local pi-btw patches

## Pi 1.10.0: 0.9.1 installed on 2026-12-12

Run `port-0.9.1.test.mjs` with `PI_BTW_0_9_1_TARBALL`, `PI_BTW_HOST_ROOT` (the isolated Pi 1.10.0 package), TypeScript 6.0.3 and a disposable `TMPDIR`. Use `reapply-model-runtime-patch-0.9.1.mjs` only on that archive's private extraction. The 0.8.1 pair remains available at `628e5f6`.

Stock still leaves credential synchronization pending on abort. Only `extensions/btw.ts` changes (`8e2784c5` to `a9e9ae8d`), passing the command signal. The child and summarizer use in-memory sessions, not implicit `open(path)` directories. The seven checks include two turns, shutdown and parent-branch restore with a mocked prompt, cancellation on the real model runtime, and empty child tool and provider extension sources. No SSH, new provider or resource was enabled. The updated package-owned skill stays stock.

All seven checks passed. The installed eight-file package matches the verified repair `ec6d7faf27f913e78fc2d5f6912ec43c5421e1dbfcdacdfcf22afca65b99efc9`. Fresh offline SDK and RPC processes loaded the repaired entry from the cache. See the [cutover record](../../docs/changelogs/pi-1.10.0-sequential-maintenance.md).

## Pi 1.6.0: installed bytes verified

The installed 0.8.1 package is the exact patched build (`extensions/btw.ts` `7ad87e46…`, other seven files stock). Settings still pin 0.8.1, so Pi 1.6.0 does not reinstall it. On Pi 1.6.0 the port suite passes 6/6: stock still ignores cancellation, and the patched entry passes the exact signal and cancels while credential synchronization is pending. Child defaults stay empty. See the [post-upgrade record](../../docs/changelogs/pi-1.6.0-post-upgrade-compatibility-and-skills.md).

## Pi 1.5.2 installed

The live cache now contains 0.8.1 with the guarded cancellation repair. Installed bytes and fresh SDK/RPC checks pass. No helper ran on live packages; credentials, saved sessions and optional SSH settings were not migrated. See the [installation record](../../docs/changelogs/pi-1.5.2-full-setup-installation.md). The preparation statements below describe their earlier phase.

## Final Pi 1.5.2 acceptance, prepared not deployed

The selected 0.8.1 graph now also passes the final SDK and bundled/unbundled RPC resource/lifecycle check after skill/CLI maintenance. Live BTW remains 0.8.0. P1's scoped evidence and historical facts below remain intact; the [full preparation record](../../docs/changelogs/pi-1.5.2-full-setup-maintenance-preparation.md) records completed preparation checks, held updates, remaining limits and separately authorized integration/rollback steps. No live helper, package install or restart occurred.

## P1: 0.8.1 on Pi 1.5.2, prepared in a separate worktree, not deployed

P1 selects exact `pi-btw@0.8.1`. The verified npm archive has SRI `sha512-Aol1JFiillvkAjtv4elc9sVg8Cb8XqIvEsPUMm4AD4csLELHrqvcRqCEJxAH4oLFYjxJ3uHO+sPYz1BD1B6o9A==`; all eight published files match official tag `v0.8.1`, commit `374465f0a2bd3df502c4f981405e61567d92046b`. There are no runtime dependencies or install lifecycle scripts. The bundled BTW skill remains byte-identical to 0.8.0 and package-owned.

`reapply-model-runtime-patch-0.8.1.mjs` faithfully ports the 0.8.0 helper's guards and changes only the credential call to pass `{ signal: ctx.signal }`. Apply it only to verified private canonical TMPDIR extractions, never installed or live `node_modules`. Historical helpers and tests remain unchanged.

Six adapted port/cancellation checks, six existing history/lifecycle/restart regressions, 17 sibling guard checks, and stock/patched upstream suites of 177 tests each pass offline on exact Pi 1.5.2. All three production files pass strict TypeScript 6.0.3 checks. Package-origin loading executes the actual candidate entry with a fake provider, preserving zero BTW tools, ten commands, four events, local scope and empty child-extension defaults. SSH remains inactive.

The separate `RUN/graph-candidate` changes only BTW and its npm manifest/lock entries. Exact registry URL/SRI, all Pi/legacy 1.5.2 identities, sibling repairs and every unrelated byte, link, mode and mtime are preserved; `RUN/graph-baseline` is unchanged. `lastChangelogVersion` remains 1.4.0. Commands, source identities, corrected fixture diagnostics and limits are in `RUN/reports/p1/handoff.md`. Skill/CLI units, final combined acceptance and deployment remain deferred.

## C2 combined preparation: 0.8.0, not deployed

The fresh isolated C2 graph retains the unchanged `reapply-model-runtime-patch-0.8.0.mjs` helper. Its only production change passes `{ signal: ctx.signal }` into runtime credential synchronization. The helper runs on verified TMPDIR source, never directly on an installation.

C2 passes six guarded/cancellation/default-resource checks, six history/lifecycle/restart checks, and the available upstream stock and patched suites, 173 tests each. The restart proof uses two actual offline Pi CLI processes with synthetic sessions and fake providers. SSH and child-extension features remain inactive in production. Exact commands, source identities and corrected runner diagnostics are in `RUN/reports/increment-c2/`. No live repair or deployment is recorded here.

## Pi 1.4.0: isolated `pi-btw@0.8.0` candidate, not deployed

Increment C selects exactly 0.8.0 from 0.7.1. The captured registry latest is 0.8.0. The verified archive SRI is `sha512-vOelcQM1l2CjBPVfa6oBs4vgd11t4sZ+VqE5KCVjEPkKWbW3Qn7iS5bHWFFrf53r7nsC5WRvqlWWx7ZR6MdSKA==`. All eight published files match official tag `v0.8.0`, commit `2bf85893c3755a09e987ce23468757d82bc20e16`. There are no runtime dependencies or install lifecycle scripts.

`reapply-model-runtime-patch-0.8.0.mjs` changes only the credential call to `setRuntimeApiKey(model.provider, auth.apiKey, { signal: ctx.signal })`. It checks stock/patched whole-package fingerprints before writing. Explicit canonical disposable OS-temp targets, repository/node_modules exclusions, identity, links/shared files, missing/extra files, drift and partial-anchor refusal remain guarded. Repeat application preserves bytes and mtimes. Historical helpers and tests remain unchanged.

Six focused tests pass against exact Pi 1.4.0 and TypeScript 6.0.3. Stock credential synchronization remains pending after command cancellation; the patched call receives the exact signal and cancels during synchronization. Six RUN-adapted historical regressions pass: reapplication, two-turn canonical context, failed summary/retry, branch/reset restoration, shutdown/fresh turn and persisted restart. The copies retain their assertions, with exact target bindings and the upstream removal of parent tool deltas reflected in expected child context. Official stock and patched suites each pass 173/173 tests in five files, with no skips. All three production files pass strict target-bound typechecks.

Package-origin loading executes stock and patched source with one fake response each, zero extension errors and unchanged inventories: zero BTW tools, ten commands, four events and the same skill. Inherited `toolsAdded`/`toolsRemoved` filtering preserves parent content and enforces contextual/read-only child scopes. Default child-extension sources remain empty, and the workspace remains local. No BTW or SSH configuration was added.

Offline lock inspection used the verified local archive with scripts disabled. Reconciliation changed only BTW package files and manifest/lock entries. Complete before/after inventories preserve every unrelated dependency byte, link, mode and mtime, including all 138 patched Blackhole files. Its three-patch gate passes 11/11 checks. Factory target loading reports twelve entries, seven extension tools and zero errors. Those seven are not the full post-session parent inventory. Harness `skills: []` and `lastChangelogVersion: "1.1.0"` remain unchanged.

Evidence and isolated drivers are under `/home/gc/worktree/pi-config-1.4.0-eZjOuk/`: `c-*.mjs`, `c-fixtures/`, `c-upstream-*`, `reports/c-*.json` and `logs/c-*.log`. Tests use `offline.mjs` with network denial, a hidden original installation, synthetic HOME/config/sessions and RUN-backed private OS-temp fixtures. Corrected harness diagnostics are recorded separately. No live helper, real inference, external provider/SSH operation or deployment ran. Later Bridge/dependency updates and combined checks passed; see the [final preparation report](../../docs/changelogs/pi-to-1.4.0-compatibility-preparation.md).

## 2026-10-10: isolated `pi-btw@0.7.1` candidate on Pi 1.1.0, not deployed

Increment C pins the worktree and isolated runtime to exactly 0.7.1. The original installation remains unchanged. The verified npm archive SRI is `sha512-XVHTwc6QNYHEXvdobqbUrlkvoEo/pq3pWgq4OPT/BMiyjZpjlhUW/aBO+NjFdyu1app9QL8kyGP+tsB18S1GqA==`. All seven published file fingerprints were checked. Both production sources are byte-identical to 0.7.0. Only the manifest and README changed upstream; the three Pi peers now permit `>=0.85.1 <2`. There are no runtime dependencies or install lifecycle scripts.

`reapply-model-runtime-patch-0.7.1.mjs` retains only `{ signal: ctx.signal }` in `setRuntimeApiKey()`. It preserves the 0.7.0 helper's explicit disposable OS-temp target, repository/node_modules exclusion, canonical path, package identity, shared/linked file, whole-package fingerprint and source-drift guards. All seven files are checked before any write, including an already-patched pass. The helper has no default or live target. Historical helpers and tests remain unchanged.

Five focused port tests pass: stock-to-patch, reinstall, byte/mtime idempotence, whole-package/identity/anchor/isolation refusal, signal identity, and real Pi 1.1.0 credential cancellation through an offline fake native provider. All six established regressions pass in RUN-only copies bound to the published target CLI: patch reapplication, two-turn canonical context, summary failure/retry, branch/reset restoration, shutdown cancellation/fresh turn, and two-process persisted restart. All behavior and security assertions remain active.

The npm archive omits tests. The official `v0.7.1` tag resolves to `d0d1ba5404b66058c501ed3e286733660df56aa9`; its production sources and manifest match npm. Stock and patched upstream suites each pass 144/144 tests in three files, with no skips, using the tag's locked Vitest 4.1.11 and TypeScript 6.0.3. The patched fixture supplies a real command signal and checks its exact identity in both credential-call expectations. Strict production typechecks pass for both files in stock and patched packages against explicitly bound Pi 1.1.0 declarations.

A disposable npm inspector installed the exact verified archive offline with `--ignore-scripts --save-exact`, without force or legacy-peer bypasses. Reconciliation added only the seven patched BTW files and its manifest/lock entries. All pre-existing runtime dependency bytes, links and mtimes remain unchanged, including all 138 patched Blackhole files and the target host. The installed manifest resolves `extensions/btw.ts`; target package-origin loading executes that exact source with one offline fake response. Loading reports zero errors, zero BTW tools, and the same ten commands and four events as stock 0.7.0 and 0.7.1.

No `btw.json`, child-extension sources or new settings were added. Trusted and untrusted defaults remain `[]`; no BTW-owned child install exists. Conversation, read-only and summary tool scopes remain covered by the upstream suite and established regressions. The only settings change in C is the BTW pin.

Evidence is under `/home/gc/worktrees/pi-config-1.1.0-UkWvry/`: `btw-c-*.mjs`, `btw-c-fixtures/`, disposable stock/patched suites and test tools, and `reports/btw-c-*.json`, `reports/btw-c-*.log`, `reports/btw-c-evidence.md` and `reports/commands.jsonl`. Execution uses the existing sanitized offline sandbox, private `/tmp`, synthetic HOME/sessions and fake providers. One initial load check incorrectly expected a `session_switch` handler; stock source and stock loader execution established the unchanged four-event inventory, and the corrected exact comparison passed. No production change or assertion relaxation was used to conceal a regression. No live reapply, deployment, real auth, network inference or interactive acceptance was performed. Later increments remain deferred.

## 2026-10-01: isolated `pi-btw@0.7.0` candidate on Pi 0.99.2, not deployed

The worktree pin and disposable runtime now use exactly 0.7.0. The original installation remains unchanged. The registry archive SRI is `sha512-bvEbqKWRFi6wMa0+tX0yHDEwvqkWhfsS7p7jayl/RNSD4x6GehzJhlb/X+lZcTitFTByTOZuq/66djPEANJ0VQ==`. All seven extracted files match the captured archive. There are no new runtime dependencies; the three Pi peer ranges remain `>=0.85.1 <1`.

`reapply-model-runtime-patch-0.7.0.mjs` retains the single change: `setRuntimeApiKey(model.provider, auth.apiKey, { signal: ctx.signal })`. The helper requires an explicit disposable package under the isolated `TMPDIR`, outside the repository and `node_modules`. It rejects linked/shared files, wrong names or versions, and source drift. It verifies all seven published file fingerprints before writing. A second pass reverses the patch only in memory for verification and preserves bytes and mtimes. The 0.6.1 helper and fixtures remain intact.

Five focused port tests pass, including cancellation during real Pi 0.99.2 credential synchronization with an offline fake native provider. All six established regressions pass in adapted RUN-only copies: patch reapplication, two-turn canonical context, summary failure/retry, branch/reset restoration, shutdown cancellation/fresh turn, and two-process persisted restart. The copies change only the package pin, the established host-version adaptation, helper output expectations, and isolated helper invocation. All behavior and security assertions remain active. Strict type checks pass for both production files in stock and patched packages. Target loading reports no errors, zero BTW tools, and unchanged commands/events.

Upstream 0.7.0 includes optional child-extension loading. No `btw.json` or extension sources were added. Both trusted and untrusted default source checks return `[]`; no BTW-owned child install exists. The conversation and summary tool allowlists remain covered by the existing fake-provider tests.

Isolated evidence and reproduction drivers remain outside this worktree under `/home/gc/worktrees/pi-0992-20261001T105108Z-57871/`: `btw-evidence.mjs`, `btw-port-driver.mjs`, `btw-runtime-update.mjs`, `btw-prepare-tests.mjs`, and `btw-smoke.mjs`. Offline commands, exact argv, exits, and logs are recorded in `reports/commands.jsonl` and `reports/btw-*.log`. No live reapply, deployment, interactive acceptance, or model inference was performed. Claude Bridge and SDK upgrades are deferred.

These notes track local changes made under `~/.pi/agent/npm/node_modules/pi-btw/`. Package upgrades or reinstalls can overwrite them. Re-check this file after every `pi-btw` update.

## 2026-09-26 — Pi 0.87.1 and `pi-btw@0.6.1`

Version 0.6.1 includes the child `ModelRuntime` adapter and canonical `SessionManager` seeding in its published source. The old migration patch is retired because upstream now copies native and legacy provider registrations and transient parent runtime credentials. The remaining local patch adds `{ signal: ctx.signal }` to `setRuntimeApiKey()` for cancellation. The helper rejects other package versions and is byte-idempotent. Six offline tests pass against Pi 0.87.1: stock-to-patch reapplication, two child turns seeded from context-edited parent history, summary failure and successful retry, in-memory branch/reset restoration, cancellation on real `new_session` shutdown followed by a fresh turn, and a separate two-process persisted-session restart. The restart fixture resumes its exact disposable session file and verifies one restored hidden exchange, canonical parent context, append-only history, and fresh synthetic runtime auth. Three independent reviews accepted each new test increment. The fresh delegated-path and interactive acceptance checks also pass.

Reapply the remaining patch after reinstalling this exact version:

```bash
node ~/.pi/agent/pi-btw/reapply-model-runtime-patch.mjs
node --test ~/.pi/agent/pi-btw/reapply-model-runtime-patch.test.mjs
node --test ~/.pi/agent/pi-btw/persisted-session-restart.test.mjs
```

## 2026-07-19 — Pi 0.80.8+ `ModelRuntime` child sessions (historical, retired in 0.6.1)

Why: `pi-btw@0.4.1` still passes `modelRegistry` to `createAgentSession()`. Pi 0.80.8 removed that SDK option in favor of `modelRuntime`. Pi silently ignores the obsolete property at runtime, so a BTW child session creates an independent runtime without extension provider registrations such as Cursor or Claude Bridge.

Behavior:

- Each BTW conversation or summarizer child session creates a current `ModelRuntime` using the normal Pi agent auth and model configuration.
- If the selected model belongs to a native extension provider, the complete provider object is copied into the child runtime.
- Otherwise, legacy public provider configuration is copied from the parent `ModelRegistry` into the child runtime.
- This includes native providers such as the configured `openai-codex-*` aliases.
- If the parent provider auth source is the transient `runtime` source used by `--api-key` or `ModelRuntime.setRuntimeApiKey()`, that resolved key is copied into the child runtime.
- The Pi command context `AbortSignal` cancels the child runtime credential sync on Pi 0.84.1+.
- Stored, environment, command-backed, OAuth, built-in, and `models.json` auth continue to resolve canonically instead of being converted into runtime keys.
- BTW tool names, commands, model selection, thinking behavior, and persistence are unchanged.

Patched file:

- `~/.pi/agent/npm/node_modules/pi-btw/extensions/btw.ts`

Reapply helper:

```bash
node ~/.pi/agent/pi-btw/reapply-model-runtime-patch.mjs
```

Quick verification:

```bash
rg --no-ignore "createBtwModelRuntime|getRegisteredNativeProvider|registerNativeProvider|parentAuthStatus|setRuntimeApiKey|modelRuntime," ~/.pi/agent/npm/node_modules/pi-btw/extensions/btw.ts
node --test ~/.pi/agent/pi-btw/reapply-model-runtime-patch.test.mjs
```

Expected result: one `createBtwModelRuntime()` helper, native and legacy provider propagation, cancellation-aware runtime-only auth propagation, both child-session constructors passing `modelRuntime` rather than `modelRegistry`, and the five current offline regression tests. The historical 0.4.1 suite also had five tests; the current tests are different.

After reapplying, restart Pi or run `/reload`.

## 2026-09-06 — Pi 0.85.1 review (historical)

`pi-btw@0.4.1` remains the latest published release and still passes the removed `modelRegistry` option in both child constructors. The patch remains required. All five local regressions pass against the published Pi 0.85.1 bundle, including native provider registration, runtime-only key propagation with cancellation, and an offline child request. No upstream-equivalent release exists to retire the helper.
