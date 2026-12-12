# Pi 1.10.0 sequential maintenance

`maintenance/pi-1.10.0-af802987` starts at fetched `origin/master` `628e5f6dc290a479ae75b25d64cfea7811aa624b`, identical to local master. The index was empty. Local settings already selected newer versions, a different model and a delegated-entry exclusion. The last two changes and unrelated untracked material stay outside the commits.

The Bun 1.4.5 installation runs Pi's bundled CLI with Node 26.15.0 (minimum 22.19.0). The published agent, agent-core, ai and tui match installed 1.10.0 bytes. Verified official tags from 1.6.0 through 1.10.0 (`23b38e60`). Use the global 1.10.0 declarations and loader, not the npm cache's 1.5.2 peers. Execution tests use a private home, cleared environment and no network under bubblewrap.

## Unit ledger

| Unit | Result and checks | Activation | Commit |
| --- | --- | --- | --- |
| Blackhole 0.5.20 | Ported all three guards and transformations. Stock failed 3 percentage, 8 projection and 6 nullable type cases. Candidate passed 50 tests, strict production and 6 type cases. | Stock `bf85d55e` loads dist. Prepared `6bd0e41b` loads source. | `181b714` |
| BTW 0.9.1 | Ported signal propagation. Stock remained pending. Seven tests and strict checks passed, including in-memory restore. Bundled skill remains upstream. | Stock `3d13b389` loads `extensions/btw.ts`. Prepared `ec6d7faf27f913e78fc2d5f6912ec43c5421e1dbfcdacdfcf22afca65b99efc9`. | `db54b00` |
| Harness 0.19.2 | Retained snapshot repair. Stock reproduced all three races. Guards 7/7, mocked suites 52/52 including origin parameters and zero actions on rejection. Both trees lack base/page tsconfigs and report the same strict `network.ts` and `tabs.ts` diagnostics on direct entry checks. | Installed `f6922a55`, `src/index.ts`, no cache change. | This change |

## Pending package cutover

Pi processes are active. No live cache write or rollback copy yet. Candidates are in `~/.local/state/pi-1.10.0-af802987/`. After all Pi processes and owned workers exit, recheck canonical unlinked paths and identities, then copy each original package with `cp -a` to a new private `rollback/<package>` there. Replace only that package using `rsync -a --delete` from the matching candidate directory with trailing slash to `agent/npm/node_modules/<package>/`. Verify the full digest and rerun offline loader checks before a fresh session. To restore, stop Pi and workers again and repeat from `rollback/<package>/`, verifying the original identity. Git does not restore the cache.
