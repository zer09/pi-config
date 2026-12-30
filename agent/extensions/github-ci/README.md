# GitHub CI Wait

`index.ts` registers the read-only `github_ci_wait` tool, labelled **GitHub CI Wait**. Pi discovers this entry when the directory is installed under its global extensions directory. This change does not activate the extension.

## Input

- `repo`: `OWNER/REPO`, not a URL or hostname-qualified repository.
- `runs`: 1-10 unique, positive safe-integer database IDs, each with an optional `label`.
- `label`: 1-80 printable characters on one line. Blank labels and control characters are rejected.
- `intervalSeconds`: finite number, minimum 5, default 15.
- `timeoutSeconds`: finite number, greater than 0 and at most 86400, default 1800.
- `failFast`: boolean, default `true`.

Unknown arguments and duplicate IDs are rejected before execution. Labels are shortened in results.

## Behavior

The first poll starts immediately. Each cycle queries all active runs concurrently, then settles before the next cycle. Queries do not pin an attempt, so active runs track the latest reported attempt. Completed runs are not polled again.

Only `completed` with conclusion `success` passes. Every other completed conclusion fails, including cancelled, skipped, neutral, and missing conclusions. All non-completed statuses keep waiting. With `failFast: true`, the first observed unsuccessful completion aborts other queries in that cycle. Their last known states remain in the result.

Each run tolerates two consecutive query failures. The third consecutive failure throws a concise watcher operation error. A successful query resets that run's counter. Failed queries never replace the last known state.

Each invocation uses `pi.exec("gh", args, { signal, timeout: 30000 })`. Only `gh run view ID --repo OWNER/REPO --json ...` is allowed. Polls request exactly `status,conclusion,attempt,headSha,event,url`. There are no shell commands, workflow mutations, log requests, or progress updates.

The monotonic deadline and the tool's cancellation signal propagate to every query. Fail-fast also aborts sibling queries. The watcher awaits every invocation before returning; subprocess termination latency belongs to Pi's `exec` implementation. The watcher clears its own timers and sleep listeners on every exit.

## Results

Normal results start with `PASS`, `FAIL`, `TIMEOUT`, or `CANCELLED`. Each run line includes its label/ID, latest attempt, and latest status or conclusion. `pollCount` counts cycles, not subprocesses. Details contain only the outcome, elapsed time, poll count, latest run states, and bounded failure summaries.

For unsuccessful completed runs, one optional `--json jobs` query runs if the deadline and cancellation permit it. Each summary retains at most two failed jobs and three failed step names per job. Successful, neutral, and skipped jobs/steps are omitted. Counts identify omitted failure details. Job URLs omit query strings and fragments; credential-bearing URLs are discarded. Jobs responses over 2,000,000 captured characters are not parsed.

Optional summary errors do not throw or erase an observed `FAIL`, including an expired summary deadline. Explicit cancellation still returns `CANCELLED`. A timed-out or cancelled watcher starts no summary queries.

Text output is below 25 lines and 4,000 UTF-8 bytes. Names are sanitized and shortened. Extra failure lines are omitted with a truncation notice. Run lines take priority. Raw command output, JSON responses, logs, environment values, and polling history are never returned or written to disk.

## Local checks

Run from this directory with the installed Node runtime:

```sh
node --import ./test-host.ts --test *.test.ts
node typecheck.mjs
```

The test loader finds TypeBox under the installed npm Pi package or at the top level of the selected package directory. Tests use `node:test`, fake monotonic time, fake sleeps, and mocked `pi.exec`. They make no GitHub calls and do not wait for real timers. The type check covers production code and tests.

The default host is `npm root -g`. Set `PI_GITHUB_CI_HOST_NODE_MODULES` to an absolute directory containing Pi and TypeBox to check an isolated SDK. The compiler defaults to the same package directory. If TypeScript and `@types/node` are prepared separately, set `PI_GITHUB_CI_COMPILER_NODE_MODULES` to their absolute `node_modules` directory. These checks install nothing. Invalid explicit directories fail the check.

For a private preparation directory identified by `RUN`, use the existing isolated host and compiler inputs:

```sh
PI_GITHUB_CI_HOST_NODE_MODULES="$RUN/graph-baseline/agent/npm/node_modules" \
  node --import ./test-host.ts --test *.test.ts
PI_GITHUB_CI_HOST_NODE_MODULES="$RUN/graph-baseline/agent/npm/node_modules" \
PI_GITHUB_CI_COMPILER_NODE_MODULES="$RUN/graph-baseline/test-tools/node_modules" \
  node typecheck.mjs
```

These bindings are verified with exact Pi 1.5.2, TypeBox 1.3.27, TypeScript 6.0.3, and `@types/node` 24.13.2. Maintenance acceptance runs the checks in an OS-network-denied sandbox with a synthetic HOME.

Use `npm test` and `npm run typecheck` for the same checks from this directory. Neither check activates the extension or contacts GitHub.
