# Pi 1.10.0 sequential maintenance

`maintenance/pi-1.10.0-af802987` starts at fetched `origin/master` `628e5f6dc290a479ae75b25d64cfea7811aa624b`, identical to local master. The index was empty. Local settings already selected newer versions, GPT-6.3 Astra and a delegated-entry exclusion. The final settings commit records only the Astra selection. The delegation exclusion, Command Code credential removal and unrelated untracked files remain local.

The Bun 1.4.5 installation runs Pi's bundled CLI with Node 26.15.0 (minimum 22.19.0). The published agent, agent-core, ai and tui match installed 1.10.0 bytes. Verified official tags from 1.6.0 through 1.10.0 (`23b38e60`). Use the global 1.10.0 declarations and loader, not the npm cache's 1.5.2 peers. Execution tests use a private home, cleared environment and no network under bubblewrap.

## Unit ledger

| Unit | Result and checks | Activation | Commit |
| --- | --- | --- | --- |
| Blackhole 0.5.20 | Ported all three guards and transformations. Stock failed 3 percentage, 8 projection and 6 nullable type cases. Candidate passed 50 tests, strict production and 6 type cases. | Installed `6bd0e41b` loads `index.ts`. Stock `bf85d55e` retained for rollback. | `181b714` |
| Blackhole worker routing | Kept Terra for observation and reflection. Luna removed 39 of 42 safe candidates and no protected notes in 15 synthetic dropper runs. All 53 offline checks passed, including rate-limit fallback for each worker. Pi SDK and RPC startup passed offline. | Reload Pi. Workers try the paid OpenAI API, Codex, Google, then the session model. | `991aac3` |
| Blackhole Google fallback | In 15 synthetic dropper runs, Hydrogen removed 37 of 42 safe candidates and no protected notes. Flash Lite dropped a protected deadline twice. All 53 offline checks and Pi SDK and RPC startup passed. | Reload Pi. Google stays third with low, medium and low reasoning for the observer, reflector and dropper respectively. | `b7df5d2` |
| BTW 0.9.1 | Stock credential synchronization stayed pending after cancellation. Forwarded the abort signal. Seven tests and strict checks passed, including in-memory restore. | Installed `ec6d7faf` loads repaired `extensions/btw.ts`. Stock `3d13b389` retained for rollback. | `db54b00` |
| Harness 0.19.2 | Retained snapshot repair. Stock reproduced all three races. Guards 7/7, mocked suites 52/52 including origin parameters and zero actions on rejection. Both trees lack base/page tsconfigs and report the same strict `network.ts` and `tabs.ts` diagnostics on direct entry checks. | Installed `f6922a55`, `src/index.ts`, no cache change. | `15f1617` |
| Claude Bridge 0.13.3 | Stock. Ten lifecycle and contract tests passed with 21 fake handles closed. Temporary 0.12 fixture adaptation used the current inline transcript continuation, user-only summary sources and full prompt. | Installed `src/index.ts`, SDK/Linux 0.3.321, cc-session-io 0.4.1. | No change |
| Provider-only child entry | All 17 wrapper tests passed, including project refusal, rollback and tool isolation. | No registration or routing change. | No change |
| Delegated runtime | Explicit directory already reaches the CLI. Rebound projection and monitor tests; checked effective new, branch and fork paths. All 1,651 tests passed serially; 59 strict roots clean. One initial privacy failure did not recur with longer sandbox process IDs. | Test-only. Local exclusion remains. | `efc9030` |
| Codex aliases | Fake streams, normalized system/tool history, signatures, terminal events, auth and strict checks passed. Pi still keys WebSocket reuse by session and account. | No live socket or login. | No change |
| Web search | All 444 mocked routing, safety, retry, output and privacy tests passed. | Three tools, no live search. | No change |
| Footer | Renderer suite and strict check passed. Real SDK `appendUsage` plus one standalone record produced exactly twice one record's totals and no assistant hit rate. | No accounting or UI change. | No change |
| Fastlane | Added `gpt-6.3-astra` after verifying Codex catalog blob `4a770ec9`. Fastlane, footer, strict types and offline Pi startup passed. All six mocked manual and startup requests across the canonical provider and two aliases sent `priority`. | Reload Pi to use it. Default off. Existing tiers stay untouched. | `794d426` |
| Theme and launcher | Wrapper 9/9, Bun extension 16/16, strict check and real wrapped version passed. Node cannot run `bun:test`; used Bun. | Regular TUI, write-free theme selection, hyperlinks off. | No change |
| GitHub CI | Mocked subprocess tests 78/78 and strict check of 12 files passed. | No workflow queries. | No change |
| Settings | Recorded only existing user-upgraded versions and the existing Blackhole changelog record. | No write to live settings. | `df3b360` |

## Skills

In the initial pass, twelve local skill directories changed, 26 needed no runtime edits and Impeccable was excluded. No CLI upgrades or reclassifications during that pass. The separately authorized CLI updates are below. The bundled BTW 0.9.1 skill matches the package, including its registered copy and compact commands. Structural checks used cached PyYAML, excluding dependency trees and a pre-existing ignored validator bytecode file.

| Unit | Comparison and checks | Commit |
| --- | --- | --- |
| gh-cli | Homebrew 2.107.0 precedes openSUSE 2.106.0. Updated 13 manuals, logout and partial-review warnings. All 252 normalized pages match; 8 URL tests passed. | `b2f0eef` |
| crit-cli | Go v0.24.0 (`crit dev` banner). Module source and isolated help confirm JSON/session selection and separately gated `push --viewed`. | No change |
| crit | Same Go module. Plan input and explicit-only foreground boundary match. | No change |
| linear-cli | Updated issue grammar, JSON, GitHub and OAuth gates. Verified 18 families, 121 usage blocks, 12 tests and Deno checks. Later restored the missing 4.1.0 executable under Bun. Offline version and four help checks matched the native release. | `1abfc6d` |
| pp-klaviyo | Go 2026.11.7, module `d86680f` matches release. Help and both preflight tests passed with synthetic profiles. | No change |
| pp-posthog | Go 2026.10.1 `986b1df`. Corrected installer advice, implicit first-project selection and stale flag fields. Help and extracted Go selector passed offline. | `761996f` |
| notion | Bun ntn 0.23.38: matched all ten files, compared eleven help pages. Version only. | `f0dbdb5` |
| nlm-skill | uv 0.19.2: 147 files, 224 help schemas, 14 tests. Stop on unconfirmed import and reconcile sources. | `c7addbd` |
| playwright-cli | npm 0.1.26: stable raw snapshot keys, inline and file paths. Version, root and 39 help pages, 8 tests and Ruff passed. | `b5a80da` |
| convert-documents-to-markdown | npx AnyDoc 0.2.5 cache matches the exact archive. Wrapper and OCR safety tests 41/41. | No change |
| outpour-mcp | Updated the tested Node version. All 229 offline endpoint, authorization and helper tests passed on 26.15.0. | `9eadd9a` |
| uv | Cargo uv/uvx 0.13.14. Clarified environment pre-check after reproducing `.venv` creation with `--no-sync`. | `9eadd9a` |
| ruff | uv tool 0.17.7. Upstream guidance unchanged. Lint, format check, E501 and scoped fix flags verified. | No runtime change |
| ty | uv tool 1.4.0. All four rules and scoped flags passed. Installed uv meets the integration minimum. | No runtime change |
| pi-browser-harness | Package skill matches 0.19.2 and remains excluded. Reviewed local setup confirmation, profile, login and recipe gates. | No change |
| directus-browser | Local guide retains per-task browser consent, manual login and exact API write scope. Static checks only. | No change |
| figma | OpenAI `49f948fa` unchanged. Context and setup only. | No change |
| figma-implement-design | Same pin. Checked node evidence, screenshot and no canvas writes. | No change |
| figma-create-design-system-rules | Same pin. Checked project rules versus implementation routing. | No change |
| mysql | PlanetScale `f6ed002d` unchanged subtree. Local `mysql` is MariaDB 13.1.2, not evidence of server dialect. Reviewed execution and write gates offline. | No change |
| postgres | Same pin, unchanged subtree. psql 18.7, destructive-operation gates preserved. No connections. | No change |
| grill-with-docs | Matt Pocock `26fa27ad` unchanged subtree. One question at a time, no automatic documentation. | No change |
| improve-codebase-architecture | Same pin. Rejected automatic delegation, extra skill calls and implicit edits. Kept deletion test and read-only exploration. | No change |
| intent-layer | Documented path still absent at `f0fe474d`. Kept `24d77ce6`, not the similarly named alternative. Three scripts passed disposable directory checks. | Snapshot retained |
| session-handoff | Agent Toolkit `3027f20f` unchanged. Created and listed a synthetic handoff. Validator flagged the incomplete scaffold. | No change |
| skill-creator | OpenAI pin unchanged and Anthropic subtree unchanged at `c82f95bc`. All 14 offline tests passed. | No change |
| impeccable | Explicit policy exclusion. Structural check only. | Excluded |
| firebase-basics | npm 15.39.0. Refreshed grouped help and engine facts. Six help forms, version, seven tests and Ruff passed. | `786fb41` |
| firebase-auth-basics | App authentication and privileged-write boundaries unchanged. Four tests passed. | No change |
| firebase-firestore | Corrected 15.39.0 filter order. Creation still reads the original first entry. Synthetic selector checks and 18 contracts on each of 15.37.0 and 15.39.0 passed. | `dd006cc` |
| firebase-app-hosting-basics | Backend API gates match 15.39.0. Static list/get help passed. Rollout listing still returns root help. | No change |
| firebase-data-connect | Gated SQL diff and service listing. Four help forms and mocked enablement branches passed. | `0d9fd19` |
| firebase-hosting-basics | Gated service activation, scoped deployments and prevented implicit Auth domain sync. Static help and mocked helper passed. | `0c5e1bb` |
| firebase-data-connect follow-up | Deploy help exposed a full-service selector in a connector example. Installed parser passed four scoped examples and two negative controls. Removed floating emulator invocations. | `064f5a3` |
| firebase-data-connect final review | Clarified separate API approval for migrations, dry runs and deployments, including Vertex AI outside connector scope. All 12 mocked checks passed. | `fba4ac5` |
| firebase-hosting-basics final review | Gated silent API enablement for previews, deploys and both clone projects. Flagged pinned function deployments. All 14 mocked checks passed. | `fix(skill/firebase-hosting-basics): scope clone projects and implicit deploy actions` |
| firebase-ai-logic-basics | Firebase `2b37ae26`. Kept scoped client SDK references, project pins and no live calls rather than importing the new capability catalog. | No change |
| firebase-security-rules-auditor | Same pin. Read-only Firestore scope and evidence-based JSON report retained. | No change |
| developing-genkit-dart | Genkit `20ca3bed` versus `d12c988`: metadata only. Kept project SDK checks and the 1.0 migration hold. Flutter 3.44.1, Dart 3.12.1. | No change |
| developing-genkit-go | Metadata only. Go 1.26.12, project modules and existing provider gates. | No change |
| developing-genkit-js | Metadata only. Node 26.15.0, project package manager and resolved SDK take precedence. | No change |
| developing-genkit-python | Metadata only. Kept project environment and SDK checks. No global Genkit CLI or consumer SDK assumed for any language. | No change |

## CLI follow-up and rollback

The Linear restoration notes are in `04d2c0b`. The following Go builds were staged privately, tested offline and installed one at a time in `~/.local/bin`. Backups are in `~/.local/state/pi-1.10.0-af802987/rollback/`. Git does not restore executables.

- Crit: replaced v0.24.0 with v0.25.1. All 12 help pages matched the official binary. The CLI skill (`4f99057`) accounts for repository names sent with shares, plan locations and pinned review targets. The foreground skill (`25f4bd5`) uses the same publication gate. Both retained explicit action boundaries and passed routing and link checks. No review or publication ran.
- PostHog Printing Press: replaced 2026.10.1 with 2026.12.1. All 22 help checks matched. The 250-row regression passed. A second synthetic test confirmed that local lists ignore project and page filters. The skill now prevents automatic fallback for scoped reads. The same 186 upstream store tests failed on both versions. No live account or user cache was accessed.

Final PostHog review (`d5c7dc2`): the earlier project lookup saved the full identity response and accepted `null` as an ID. The local skill now filters in memory and stops on invalid output or a failed command. All 17 synthetic checks passed without account access.

After the CLI updates, all 39 skills and 806 local links passed validation in a disposable copy. Rechecked the installed packages with the updated skill files. Both parent configurations, catalog, runtime, unbundled CLI and all nine retirement checks passed offline. Local delegation remains disabled.

To restore Crit, stop if Crit is running or either hash differs. Check the installed SHA-256 in [Crit maintenance](../skills/crit-update-process.md) and verify backup `crit-0.24.0` against `2f854fbdd793a28577d58e71292dfe9f1007e5be1b6ed6900e3e1877abb7510f`. Run `rsync -pc "$HOME/.local/state/pi-1.10.0-af802987/rollback/crit-0.24.0" "$HOME/.local/bin/crit"` and confirm the backup hash and module v0.24.0 with `go version -m`.

To restore PostHog, stop if `posthog-pp-cli` is running or either hash differs. Check the installed SHA-256 in [PostHog maintenance](../skills/pp-posthog-update-process.md) and verify backup `posthog-pp-cli-2026.10.1` against `854e190b4e64ab4a6ad91e2dc13005626d60241564aa5261503057ec12658b8b`. Run `rsync -pc "$HOME/.local/state/pi-1.10.0-af802987/rollback/posthog-pp-cli-2026.10.1" "$HOME/.local/bin/posthog-pp-cli"` and confirm the backup hash and `posthog-pp-cli --version`.

## Discovery follow-up

Commit `464b270` removed the two obsolete installation telemetry settings from the current discovery fixture and asserted that linked `AGENTS.md` files load once. All nine retirement, session and routing tests passed with the committed settings. The exact seven-extension assertion intentionally does not match the extra exclusion in the local settings. The local inventory is checked separately. Historical version fixtures remain unchanged.

## Combined offline checks

Before installation, the Pi 1.10.0 SDK, wrapped CLI and RPC passed with stock Blackhole and BTW and with the repairs mounted read-only over their package paths. After installation, both repaired configurations passed again using the actual cache without overlays. The unbundled CLI also passed with the full branch configuration.

| Settings and packages | Extensions | Active tools | Skills | RPC commands |
| --- | ---: | ---: | ---: | ---: |
| Local settings, stock Blackhole and BTW | 10 | 52 | 40 | 68 |
| Local settings, installed repairs | 10 | 52 | 40 | 68 |
| Committed settings, installed repairs | 11 | 54 | 40 | 70 |

Verified the actual entrypoints, four package sources, nine Codex aliases, Bridge provider, 43 parent browser tools, three prompts, symlink deduplication and no duplicate registrations or retired resources. The catalog loaded only the two provider entries and four built-in tools. The five-entry runtime added only the three search tools. Tested empty and explicitly selected skill sets. RPC `new_session` changed session IDs without extension errors or command drift. Shutdown left no session files. Settings bytes, mode and modification time were unchanged. All 39 local skills passed structural validation, including 804 local links.

The empty authentication and model fixture produced three configured-model warnings. It does not prove live account or model availability. No paid calls, live delegation, browser automation, visual TUI checks, sign-in, remote writes, independent model review or real-session migrations ran. Harness's direct typecheck errors also occur in the stock package. Await an upstream fix. Nine superseded helper/test names were replaced in the Blackhole and BTW commits, not copied forward alongside the new versions. Their prior contents remain at `628e5f6`.

### Final branch review

The enabled model list now selects GPT-6.3 Astra instead of GPT-6.2 Astra. GPT-6.2 Sol remains the default at `xhigh`. No delegated routes changed. Both settings profiles passed offline startup. Rechecked the final settings with the bundled and unbundled CLI, parent, catalog and runtime profiles, including empty and selected runtime skills. Fastlane, footer, nine retirement checks, 53 Blackhole checks and seven BTW checks passed. All 39 skills and 807 local links passed. All 252 GitHub CLI manuals and 121 Linear usage blocks matched installed help. Installed packages and rollback copies matched the recorded hashes. The final review made no paid calls.

## Package cutover and rollback

The first pass deferred installation because Pi was using both packages. On 2026-12-12 the only Pi process was a maintenance session with package extensions and skills disabled. No relevant workers were active. The private directory `~/.local/state/pi-1.10.0-af802987/` retains both verified repairs and their original stock copies under `rollback/`. Git cannot restore the cache.

Blackhole (`f3c5a70`): copied ten changed files, verified all 149 files and confirmed the loader selected `index.ts`. All 50 checks passed in separate sandboxes. The worker fixture had rejected a shared test directory as nonempty. Fresh SDK and RPC checks passed against the installed cache.

BTW: all seven checks passed. Copied only `extensions/btw.ts` and verified all eight files. Fresh processes loaded both repairs. The parent and child checks above passed, as did all nine discovery, session and routing tests with committed settings. Rechecked both backups and the unchanged Harness and Bridge packages. The maintenance session did not reload either repair. Start Pi normally to use them.

| Package | Stock rollback identity | Repaired identity |
| --- | --- | --- |
| pi-blackhole | `bf85d55ec9d78f1ca93c94cacb50aaf60e912cd2dfa4eab3ec71ef9533160b16` | `6bd0e41b250cfac9b9b575ae42aeaa58ed1e932fecce484af0dcaf9424813024` |
| pi-btw | `3d13b38945e6debc4336a44994c0e6769a51dae833a2581631593cb1565c90c0` | `ec6d7faf27f913e78fc2d5f6912ec43c5421e1dbfcdacdfcf22afca65b99efc9` |

Identities are SHA-256 of compact JSON containing `[relativePath, fileSHA256]` pairs sorted by relative path using JavaScript string order. Use lowercase hexadecimal file hashes. Installed Harness remains `f6922a55860d243be1888d4d94c799042180a95159973a074ef2c19cc69fa41f`; stock Bridge remains `4d57f2aa8519bad816cfee4cb7f3eed73f66126ee4862bdf5ecc65ec2b3f9b7e`.

To repeat the installation from verified stock or restore a package:

1. Stop Pi sessions and workers that load these packages. Verify quiescence from a normal-user shell. A restart alone does not apply a repair.
2. From the checkout, set `state="$HOME/.local/state/pi-1.10.0-af802987"`. Set `p=pi-blackhole` first, then `p=pi-btw` only after verifying the first package. Check canonical owner-controlled paths, no symlinks or multiply linked files, identical path lists and all three identities. Before installation, `diff -qr --no-dereference "$state/rollback/$p" "agent/npm/node_modules/$p"` must be clean. Stop on drift.
3. Preview `rsync -rcni "$state/$p/" "agent/npm/node_modules/$p/"`. Expect ten changed Blackhole files or only `extensions/btw.ts` for BTW. Run `rsync -rc "$state/$p/" "agent/npm/node_modules/$p/"` for that package only. This leaves unchanged files' timestamps alone. Verify the full candidate identity and matching bytes. Keep the backups.
4. Rerun the offline loader and RPC checks in fresh processes. Confirm Blackhole loads `index.ts`, not `dist/index.js`, and BTW loads the repaired `extensions/btw.ts`. Start a fresh interactive session only after verification.
5. To roll back a component, stop Pi and workers again, verify the same paths and identities, set `p` to that package and run `rsync -ac "$state/rollback/$p/" "agent/npm/node_modules/$p/"`. Verify the stock digest, compare against the backup and repeat the offline checks. Do not replace the whole npm cache.
