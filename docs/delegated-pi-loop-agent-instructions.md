# Delegated Pi Loop: Agent Instructions and Runtime Usage

The installed extension is named **`delegated-pi-loop`**. Its entry point is:

`agent/extensions/delegated-pi-loop/index.ts`

Every model-visible delegation instruction is centralized in one canonical TypeScript module:

`agent/extensions/delegated-pi-loop/instructions.ts`

It provides the `delegate_run` tool, the read-only `delegate_model_catalog` lookup tool, and two interactive commands. Four instruction layers affect delegation:

1. Parent-facing `delegate_run` tool metadata, parameter descriptions, and workflow guidelines. This layer is tool-scoped: Pi includes it only while `delegate_run` is active, so the parent receives the complete delegation workflow exactly once.
2. The generated child assignment prompt with its role-family contract, attempt budget, generic recursion prohibition, and terminal-result contract.
3. The fixed report-recovery prompt for RPC round 2.
4. The fixed continuation prompt after live reuse or private persisted-session replacement.

`agent/AGENTS.md` carries no delegation policy. The former detailed `## Delegated work` section was removed when instruction centralization landed, so the global context file no longer duplicates the tool-scoped workflow. This also saves child context: delegated children load `AGENTS.md` as a normal context file but no longer pay for parent orchestration policy they must not follow.

Runtime code separately enforces routing, concurrency, isolation, deadlines, report validation, and cleanup. Enforcement never lives in `instructions.ts`: routing validation and selection stay in `routing.ts`, concurrency in `manager.ts`, process lifecycle in `runner.ts`/`supervisor.ts`, RPC protocol state in `protocol.ts`, report parsing in `monitor.ts`, and resource isolation in `resources.ts`.

## Generated-section synchronization

Every section marked with `<!-- pi-delegated-instructions:begin:... -->` / `<!-- pi-delegated-instructions:end:... -->` comments below is rendered mechanically from the canonical exports in `instructions.ts`. Routing-derived role lists use documentation placeholders, so routing policy edits do not rewrite this document. Regenerate the sections after any instruction change:

```bash
cd ~/.pi/agent/extensions/delegated-pi-loop
npm run render:instructions-doc
```

`docsync.test.ts` fails when the checked-in content drifts from the canonical instruction exports. The surrounding runtime explanation is manually authored. This marker mechanism manages only these fixed, named sections; it is not a general-purpose Markdown template language.

## 1. Where the parent receives delegation instructions

Pi adds a custom tool's `promptSnippet` to **Available tools** and its `promptGuidelines` to **Guidelines** while the tool is active. See:

- For custom tool behavior, see `$(npm root -g)/@earendil-works/pi-coding-agent/docs/extensions.md` in the npm installation of Pi.
- Tool registration: `agent/extensions/delegated-pi-loop/index.ts` consumes `DELEGATE_RUN_TOOL` and `delegateRunPromptGuidelines` from `instructions.ts`

Because the policy is tool-scoped, tool-scoped prompt content is absent when `delegate_run` is inactive, and `delegate_model_catalog` receives only its own concise lookup guidance, never the delegation workflow. Delegated children register neither tool and receive none of the parent tool guidelines.

### Tool metadata

<!-- pi-delegated-instructions:begin:delegate-run-tool -->
- **Name:** `delegate_run`
- **Label:** Delegate Run
- **Description:** Run one fresh bounded isolated Pi delegate for one role. Routing and operational fallback are automatic. Returns completed and valid intentional BLOCKED/FAILED Markdown reports; operational failures remain sanitized tool errors. The parent remains sole orchestrator. Optional fastlane requests eligible child priority service and increases subscription usage.
- **Prompt snippet:** Run one fresh isolated delegated role
<!-- pi-delegated-instructions:end:delegate-run-tool -->

### Tool arguments

<!-- pi-delegated-instructions:begin:delegate-run-parameters -->
- **`role`:** Choose one configured role. Gate members and sequencing are listed in delegate_run guidelines.
- **`prompt`:** Self-contained neutral assignment: goal, governing documents, scope, success checks, prohibitions, and required report. Include useful evidence already known when relevant, with optional known paths, symbols, or line ranges as non-exhaustive starting points. Do not investigate merely to populate evidence or location fields. Unknown locations are acceptable; do not fabricate them.
- **`cwd`:** Delegate cwd; relative paths resolve from parent cwd.
- **`fastlane`:** Optional, default false. Request Fastlane for this invocation only; increases subscription usage. Ineligible routes continue normally. The fastlane marker confirms child configuration, not injection, server acceptance, or speed. Never inferred from parent Fastlane state.
- **`availableSkills`:** Approved skills visible to the child; full instructions load only if needed.
- **`routingOverride.provider`:** Restrict this run to one provider.
- **`routingOverride.model`:** Use this configured model for this run.
- **`routingOverride.thinking`:** Thinking level for the model; requires model.
- **`routingOverride.excludeProviders`:** Exclude these providers from this run.
- **`routingOverride.reason`:** Why this explicit one-run override is required.
<!-- pi-delegated-instructions:end:delegate-run-parameters -->

Available roles are no longer a compile-time list: they derive from the version-2 `assignments` object in `agent/extensions/delegated-pi-loop/routing.json`. The ordered `solution` and `review` arrays derive lettered role ids (`solution-a`..`solution-z`, `review-a`..`review-z`, zero-based slots, at most 26 per family); `implementation`, `remediation`, `verification`, and `oracle` are singleton assignments of exactly one profile each. The role enum and dynamic guidance are generated from the same validated snapshot at registration, and runtime validation resolves every role through the normalized registry, so resizing a gate is a `routing.json` edit alone.

## 2. Complete parent-facing workflow instructions

These instructions are injected by `delegate_run` through `promptGuidelines`, generated by `delegateRunPromptGuidelines` in `instructions.ts`. Every flat Pi guideline names its tool. At runtime, the solution and review lines list the roles from the current routing snapshot. The reference section below uses placeholders so policy edits remain isolated to `routing.json`.

<!-- pi-delegated-instructions:begin:delegate-run-guidelines -->
1. delegate_run [Ownership]: Use implementation delegation for non-trivial repository implementation. The parent handles simple, mechanical, and low-risk tasks directly, including explicitly requested Git operations, small localized edits, typo fixes, and scalar configuration changes. Parent directly owns all planning and research deliverables, including repository artifacts classified by purpose. Pure planning or research runs no implementation, review, or remediation; later approval starts this workflow only when implementation is non-trivial.

2. delegate_run [Role scope]: Never use implementation or remediation for research or plans. Implementation executes one parent-finalized increment of the task contract for code, configuration, operational behavior, or accompanying docs. Each increment is the smallest practical, independently reviewable change, with its regression tests and acceptance checks; leave the tree in a working state. Split broad increments further. Remediation executes only verification-confirmed fixes.

3. delegate_run [Assignment policy]: State explicit execution and acceptance requirements compatible with the selected tools. Preserve explicit user and project requirements; never relax them silently. Do not invent irrevocable failure rules for harmless corrected procedural deviations.

4. delegate_run [Fast path]: For a simple task with an obvious established pattern, the parent finalizes the scope and executes the task directly without a delegate. For a non-trivial task with an accepted solution contract, skip solution and oracle and follow the incremental execution and review flow. Splitting a non-trivial task does not make its increments parent-direct work. Do not repeat solution or oracle gates merely because another increment starts.

5. delegate_run [Investigation]: If root cause, architecture, or approach needs investigation, run `<all configured solution roles>` concurrently with the same neutral assignment and wait for every role. They gather evidence and options; parent verifies, synthesizes, and solely authors the final deliverable and contract.

6. delegate_run [Gate failure]: Any required non-completed solution or review role leaves automatic gate advancement incomplete. Report the failed role(s), preserve completed evidence, and follow the user's next instruction. Never label failures completed or passed.

7. delegate_run [Partial evidence]: If the user directs continuation from a partial solution gate, require at least one completed report and synthesize only from completed reports plus parent-verified repository evidence. Findings from completed reviews remain binding unless the user explicitly directs otherwise.

8. delegate_run [Oracle]: After a required solution gate, parent verifies evidence and drafts the contract, then runs one fresh read-only oracle unless the parent model is in the configured Oracle model set. Give only the neutral problem, governing documents, verified evidence, draft contract, constraints, and unresolved uncertainties; exclude raw solution reports and parent synthesis rationale.

9. delegate_run [Oracle decision]: Oracle is advisory and returns VALID or REVISE; it never authors or saves the final plan. Parent verifies its claims, revises if warranted, finalizes the contract, and never loops automatically. A non-completed oracle stops automatic advancement; report it and follow the user's next instruction.

10. delegate_run [Execution]: Split a large finalized contract for delegated implementation into ordered increments. Before each run, inspect the current tree and assign only the current increment, relevant overall invariants, parent-verified prior evidence, and explicit exclusions for later work. Run exactly one fresh implementation delegate per increment. Run only one implementation, remediation, or oracle at a time, and do not edit the working tree while it runs. After a non-completed implementation, inspect the current tree before any user-directed continuation.

11. delegate_run [Review]: Inspect each increment's diff and check evidence, then run `<all configured review roles>` concurrently with the same neutral scope; wait for every role before automatic advancement. Review the current increment, integration with accepted prior work, and overall invariants; future increments are deferred scope, not defects. Complete review and any required verification and remediation with no unresolved blocking findings before assigning the next increment. On the final increment, review the accumulated diff against the whole task contract and run overall acceptance checks.

12. delegate_run [Findings]: Consolidate exact duplicate blocking findings. Give each fresh verification exactly one finding and no sibling reports. Run independent verifications in batches of at most four, dependent findings sequentially, and overlap only verification with verification. Wait for the full batch; a non-completed verification leaves that finding unresolved without erasing completed siblings.

13. delegate_run [Remediation]: Send only verification-confirmed findings to one focused remediation, then repeat the full review gate until no blocking findings remain.

14. delegate_run [Routing]: Routing and operational fallback are automatic. Use delegate_model_catalog and routingOverride only for an explicit user or project one-run operational route request, subject to the assigned profile's overridePolicy, including oracle. Never change permissions or concurrency.

15. delegate_run [Failure and authority]: Treat every non-completed state as a failed tool-error delegation and report it. Any non-completed required role stops automatic advancement to the next increment. Do not retry automatically beyond bounded fallback. Follow the user's ordinary next instruction; continue, resume, or retry requires no special syntax. Delegate completion never authorizes staging, committing, pushing, deploying, or hosted-service mutation; each requires separate explicit authorization.

16. delegate_run [Skills]: Pass only task-relevant pre-approved availableSkills. Selection exposes skills but never forces full loading.

17. delegate_run [Evidence handoff]: When relevant, include useful evidence already learned: paths, symbols, line ranges, observed behavior, findings, or hypotheses. Distinguish verified observations from hypotheses when it matters. Evidence handoff is optional; do not investigate merely to populate evidence or location fields. Unknown locations are acceptable; do not fabricate them. Supplied locations are non-exhaustive starting points, not restrictions on delegate investigation.
<!-- pi-delegated-instructions:end:delegate-run-guidelines -->

### Removed `AGENTS.md` duplication

The parent previously also received a condensed copy of this workflow through the `## Delegated work` section of `agent/AGENTS.md`. That section is gone: the parent receives delegation-specific workflow rules exactly once through the active tool's guidelines. `agent/AGENTS.md` retains only the general user-controlled instruction-precedence mechanism; delegated workflows never request or require its syntax. It does not restate delegation triggers, gate sizes, oracle behavior, review behavior, verification batching, routing policy, skills, or authorization boundaries.

## 3. Decision flow for the parent

### Read-only research or planning

Do not use an implementation delegate or run implementation reviews.

The parent may:

- Research directly.
- Run all configured solution roles if independent investigation is necessary.
- Verify the evidence itself.
- Write and revise the final plan or research artifact itself.

### Simple, mechanical, low-risk tasks

The parent finalizes the scope and executes these tasks directly. Splitting a non-trivial task does not make its increments parent-direct work.

### Non-trivial implementation with an accepted solution

1. Divide a large finalized task contract into ordered implementation increments. A narrow contract can use one increment.
2. Scope each increment as the smallest practical, independently reviewable change, including its regression tests and acceptance checks. Each increment must leave the tree in a working state. Divide broad increments further.
3. Inspect the current tree before each run.
4. Assign only the current increment to one fresh `implementation` delegate. Include relevant overall invariants, concise parent-verified prior evidence, and explicit exclusions for later increments.
5. Inspect the resulting diff and check evidence.
6. Run all configured review roles concurrently against the current increment, its integration with accepted prior work, and overall invariants. Future increments are deferred scope, not defects.
7. Verify blocking findings. Run focused remediation only for confirmed findings, then repeat the full review gate until no blocking findings remain.
8. Assign the next increment only after the current increment's checks and review gate pass. Any required non-completed role stops automatic advancement; report it and follow the user's next instruction.
9. On the final increment, review the accumulated diff against the entire task contract and run overall acceptance checks.

Do not repeat solution or oracle gates merely because another increment starts. New architectural uncertainty still follows the investigation flow below.

### Implementation that needs investigation

1. Run all configured solution roles concurrently with the same neutral assignment.
2. Wait for every configured solution role before automatic advancement. If a role fails, report it and follow the user's ordinary next instruction without requesting special syntax.
3. Verify the cited evidence from completed roles.
4. Synthesize a draft solution contract.
5. Run one oracle unless the parent model is an oracle-profile model.
6. Verify the oracle's claims.
7. Finalize the contract.
8. Follow the incremental implementation and review flow above. Independent finding verifications retain the existing limit of four concurrent runs.

### Small steps within an increment

The child inspects the current tree and verifies the supplied prior-work summary. It uses small coherent edit-and-check steps, running the narrowest relevant check before continuing. It follows existing patterns and avoids speculative abstractions and unrelated cleanup.

The child stops when the assigned increment's acceptance checks pass. `COMPLETED` means only that increment is finished, with no known unresolved in-scope regression. Later increments remain excluded. An assignment that is too broad or requires out-of-scope changes is reported as `BLOCKED` with `assignment_conflict`, rather than silently expanded.

For example, first assign input validation and its regression tests, excluding API integration. Review that increment before assigning API integration and its tests. Do not defer all regression tests to the final increment.

These are model instructions, not programmatic size limits. Each increment adds a fresh implementation run and review gate, which increases latency and cost. No file-count, line-count, or tool-call cap defines an increment. See [ADR 0019](adr/0019-delegated-incremental-implementation.md).

## 4. Exact generated child prompt

The extension converts the parent's `prompt` argument into a private `prompt.md`:

- Composed by `buildDelegatePrompt` and `composeDelegatePrompt` in `instructions.ts`
- Written in `agent/extensions/delegated-pi-loop/runner.ts` (`runDelegate`)
- Sent as RPC prompt round 1 in `agent/extensions/delegated-pi-loop/supervisor.ts` (`supervisePi`)

The common template (generated below) carries the one short generic recursion prohibition and never names or explains `delegate_run`; parent orchestration policy stays out of child context.

<!-- pi-delegated-instructions:begin:child-prompt-template -->
```text
# Task: <role>

Fresh delegated CLI agent working directly in "<cwd>".

Do this role yourself. Do not start or orchestrate another agent process or subagent.
Follow applicable project instructions; more specific wins.
Preserve user changes; never reset, clean, stash, overwrite, or revert.
Do not stage, commit, push, deploy, or write hosted services unless this assignment explicitly authorizes that action.
Never expose credentials, tokens, cookies, or private keys.
Supplied paths, symbols, line ranges, findings, and hypotheses are non-exhaustive starting points, not limits on investigation.
Verify supplied evidence against the current tree.
Follow relevant callers, tests, dependencies, or other discovered evidence beyond supplied locations without expanding the assigned scope.

## Role

<role-specific contract>

## Assignment

<parent-supplied prompt>

## Attempt limits

For each required proof or gate, make at most two materially equivalent attempts. An equivalent retry repeats the same proof or gate without a relevant material change to source, configuration, environment, or evidence. A rerun after a targeted material change justified by new evidence is not an equivalent retry and remains allowed, even for the same command.
Parent-supplied verified evidence satisfies a check unless the assignment explicitly requires independent reproduction. Report an unavailable optional independent check as a limit; it does not justify BLOCKED. If explicitly required evidence or access remains unavailable and you cannot finish the assigned role, stop unrelated work and report BLOCKED.
Implementation and remediation delegates: do not report BLOCKED for an ordinary compile/test failure you can still investigate and repair within scope. Such failures are not inaccessible evidence.
Reserve BLOCKED for inability to proceed, such as unavailable required evidence or access, an external dependency, a policy or assignment conflict, or a required user decision.
If assigned work is otherwise complete but required verification still fails after bounded evidence-driven repair, use DELEGATE_REASON: verification_failure with DELEGATE_RESULT: FAILED, not BLOCKED or budget_exhausted.
Use budget_exhausted only when a real fixed external, assignment, or tool-enforced attempt quota prevents a required result. Your own count of changed test runs is not such a quota.

## Final protocol

End with exactly one form and no text after it:

DELEGATE_RESULT: COMPLETED

or

DELEGATE_REASON: <blocked-code>
DELEGATE_RESULT: BLOCKED

or

DELEGATE_REASON: <failed-code>
DELEGATE_RESULT: FAILED

BLOCKED codes: evidence_inaccessible, user_decision_required, assignment_conflict, policy_restriction, budget_exhausted, external_dependency, finding_reported.
FAILED codes: execution_failure, verification_failure, internal_inconsistency, policy_violation.

Use policy_violation for an actual unauthorized action, secret exposure, or another material policy breach, or when a project or assignment rule explicitly makes a procedural deviation terminal. Failed commands, launchers rejected before execution, unknown runner environments, and harmless diagnostics alone do not prove a material breach.
Disclose corrected or rejected procedural deviations in the report. COMPLETED is permitted only when assigned work and required checks finish, no material breach occurred, and no applicable rule makes the deviation terminal.
Use verification_failure when required verification remains failed or invalid. If a policy prevents work before any breach, use BLOCKED with policy_restriction. Passing checks must not erase material breaches, relax explicit acceptance rules, or relabel historical failures.

For BLOCKED or FAILED, write a complete self-contained handoff report before the terminal pair. Do not return only the terminal pair. Include: work completed; changed paths, or state that no paths changed; the exact blocker or failed requirement; supporting evidence and exact checks and results; current repository or task state; remaining work; and the specific action needed to unblock or safely continue. Never include secrets.

Use one matching code with no prose, path, or details. DELEGATE_RESULT appears once as the final nonblank line; DELEGATE_REASON appears once directly above it. COMPLETED has no reason. COMPLETED means this role finished; reviews with findings use COMPLETED. A review that finishes its analysis returns COMPLETED with or without findings and with optional-check limits. After BLOCKED or FAILED, stop.

```
<!-- pi-delegated-instructions:end:child-prompt-template -->

The attempt policy is semantic guidance. Runtime code does not count test-command retries or infer command equivalence.

## 5. Role-specific child contracts

Generated from `roleFamilyContract` in `instructions.ts`, typed over the routing-owned `RoleFamily` union; an unknown runtime family fails closed at that boundary.

<!-- pi-delegated-instructions:begin:role-family-contracts -->
### solution

```text
Independent read-only solution investigation. Do not edit files or change Git or hosted state.
Report: problem interpretation; root cause and execution flow; recommended solution; alternatives and tradeoffs; validation plan; uncertainties and limits.
Support each material claim with exact path:line evidence. Separate facts from assumptions.
```

### review

```text
Independent neutral read-only implementation review. Do not edit files or change Git or hosted state; do not infer expected findings.
Report: verdict; structured findings; gate evidence; deferred scope and limits.
Each finding: severity; location; evidence; reproduction or interleaving; impact; required contract; suggested validation.
```

### implementation

```text
Implement only the assigned increment; preserve user-owned changes and stated invariants.
Inspect the current tree before editing; verify the supplied prior-work summary.
Work in small coherent edit-and-check steps; run the narrowest relevant check after each step before continuing.
Use the simplest repository-compatible change and existing patterns; avoid speculative abstractions.
Do not implement later increments or silently widen scope. If the assignment is too broad or needs out-of-scope changes, stop and report BLOCKED with assignment_conflict.
Stop when the increment's acceptance checks pass. COMPLETED means only this increment is finished, with no known unresolved in-scope regression; it does not mean the whole task is complete.
Do not independently approve, perform unrelated cleanup, make Git or hosted transitions, or delegate.
Report: changed paths; implementation summary; exact checks and results; deferred scope; remaining risks.
```

### remediation

```text
Implement only the focused remediation contract. Add the failing regression before or with the smallest correct fix.
Do not broaden review, perform unrelated cleanup, make Git or hosted transitions, or delegate.
Report: changed paths; implementation summary; exact checks and results; remaining risks.
```

### verification

```text
Read-only verification of one supplied finding. Do not edit, fix, broaden review, or change Git or hosted state.
Classify: REPRODUCED, PARTIALLY REPRODUCED, NOT REPRODUCED, ALREADY FIXED, DUPLICATE, or ARCHITECTURE AMBIGUITY. Report evidence for the classification and limits.
For REPRODUCED or PARTIALLY REPRODUCED, report the root cause and impact, then propose the smallest repository-compatible remediation contract: target paths and symbols; required behavior and invariants; implementation approach; regression tests; acceptance criteria; risks and assumptions. Scope a PARTIALLY REPRODUCED proposal only to confirmed behavior.
For every other classification, explain why no remediation is proposed.
```

### oracle

```text
Read-only advisory solution oracle. Do not edit, implement, delegate, or change Git or hosted state.
Review the draft contract against the neutral problem, governing documents, and verified evidence.
Report exactly one verdict, VALID or REVISE, plus correctness analysis, missing invariants and risks, material alternatives, exact path:line evidence, validation changes, and limits. Parent verifies claims and owns the final contract.
```
<!-- pi-delegated-instructions:end:role-family-contracts -->

A review that discovers problems still reports:

`DELEGATE_RESULT: COMPLETED`

The result means that the review completed, not that the implementation passed. Each verification invocation should receive exactly one finding.

## 6. Restart-after-work instruction

The following note serves the only production context-free replay fail-safe. After positive cleanup, an acknowledged fresh replacement uses it only when valid persisted active history lacks the complete assignment (generated from `RESTART_AFTER_WORK_NOTE` in `instructions.ts`):

<!-- pi-delegated-instructions:begin:restart-note -->
```text
Restart: a prior route attempt may have changed the tree. Inspect current work first; treat it as authoritative, continue from it, and do not repeat irreversible actions.
```
<!-- pi-delegated-instructions:end:restart-note -->

The fail-safe rebuilds the original assignment plus this canonical note on the same selected route, so the note cannot stack. It clears acknowledgement for that fresh process, increments `restartAfterWorkCount` once, and marks the prior acknowledged supervised attempt `restartAfterWork: true`. Later rejected or catalog-only attempts receive no attribution. Every later unaccepted live or fresh fallback resends the same selected restart prompt with exactly one note, without another count increment. Invalid, unsafe, unreadable, or oversized history fails closed before spawn, never into replay. For implementation, fallback retains the same assigned increment; it does not advance to the next increment.

### Live continuation prompt

Accepted in-memory context continues with this exact prompt after live reuse. Fresh replacement additionally requires positive durable active-history verification after cleanup. The check builds the root-to-leaf active path and applies only its latest compaction. Pi 0.99.2 uses `firstKeptEntryId` to retain earlier active-path entries from that boundary through the compaction's parent. A boundary equal to the compaction's own ID retains no pre-compaction entries. A present nonexistent, forward, or off-branch boundary fails closed, even with legacy `retainedTail`. Legacy `retainedTail` is validated but context-inert: it neither replaces retained ancestry nor proves assignment visibility. Post-compaction messages remain eligible. A user string or array containing only text blocks must concatenate exactly to the immutable original built assignment or canonical restart-note form. Images, non-user summaries, and compacted-away assignments do not prove availability. Valid history without that assignment uses the fail-safe above instead. If acknowledgement is false, live and fresh fallback resend the selected complete assignment prompt, either the base assignment or its canonical restart-note form, without another increment or attribution. A later rejection does not erase earlier acknowledgement unless deliberate degradation cleared it. Prompt preparation and history I/O finish before the final synchronous resource-then-session guards immediately before spawn; retained reuse runs no spawn guards.

<!-- pi-delegated-instructions:begin:live-continuation-prompt -->
```text
Continue the existing delegated assignment from this session's current context and workspace. A prior route failed. Treat completed messages, completed tool results, and current files as authoritative. Continue from the next unfinished step. Do not repeat completed or irreversible actions. Do not rely on partial or failed assistant output. Finish with the required final report and terminal protocol.
```
<!-- pi-delegated-instructions:end:live-continuation-prompt -->

## 7. Report-recovery prompt

If round 1 of a route cycle settles without a report or has an invalid terminal marker, the extension sends one recovery prompt (generated from `REPORT_RECOVERY_PROMPT` in `instructions.ts`) in the same child session.

<!-- pi-delegated-instructions:begin:report-recovery-prompt -->
```text
The previous response lacked a valid final report.

Do not repeat work or call tools. Using only existing session evidence, return one complete self-contained report.

Follow the original Final protocol. Include exactly one DELEGATE_RESULT line as the final nonblank line; for BLOCKED or FAILED, put one valid DELEGATE_REASON line directly above it; COMPLETED has none. Do not quote or discuss either marker.
```
<!-- pi-delegated-instructions:end:report-recovery-prompt -->

It is sent only when:

- Round 1 is `missing_report` or `invalid_result`.
- No recovery has already occurred on this route.
- The child is still running.
- The run is not cancelled.
- The cumulative output stays under the 50 MiB cap.
- No liveness termination has begun.

Round 2 starts a distinct bounded reporting phase: the RPC and accepted-activity clocks restart, while output bytes, retry counters, duplicate-checkpoint counters, and tool counts stay cumulative. A silent recovery round stops after its fixed five-minute idle lease with the `report_recovery_idle` stall cause.

See `evaluateRound` in `agent/extensions/delegated-pi-loop/supervisor.ts`.

## 8. What the child loads

The runtime child starts with broad discovery disabled:

- `--no-extensions`
- `--no-skills`
- `--no-prompt-templates`
- `--no-themes`

Context files remain enabled. Applicable global and project `AGENTS.md` or `CLAUDE.md` instructions are therefore still loaded, but since the delegation-policy removal they no longer include any parent orchestration policy.

The child receives exactly these extensions, in order:

1. `delegated-pi-loop/index.ts`
2. `openai-codex-aliases/index.ts`
3. `web-search/index.ts`
4. `fastlane/index.ts`
5. `claude-bridge-provider/delegate-entry.ts`

Only `web-search` adds model-visible child tools: 3 web tools plus 4 core tools = 7. CodeGraph and Context Mode sources remain retained but retired; do not re-enable them, load them explicitly with `-e`, change child profiles to restore them, or bypass retirement with their CLIs. Use targeted native file reads and bounded shell searches/history/diagnostics, preserving authenticated `gh` and full unfiltered native Linear reads. These loading exclusions are not an OS security boundary.

This profile is prepared in an isolated worktree, not deployed. Once the user deploys it, finish active children and restart fresh parent, child, and side sessions. Do not reload or deploy during preparation. Historical tool/token measurements remain historical; no remeasurement is implied.

The last entry loads the installed `pi-claude-bridge` package so `claude-bridge/*` routes work in children. Only provider and hook registration reach Pi, so the AskClaude tool never reaches a child. The entry skips the bridge when the working directory has a project `.pi/claude-bridge.json`, and any bridge failure only makes `claude-bridge/*` routes unavailable. The entry does not sandbox Claude Code, which still loads project `.claude/` settings and hooks, so `claude-bridge/*` delegate routes are for trusted repositories only (ADR 0010). Catalog preflight loads only `openai-codex-aliases/index.ts` and this entry.

Source:

- `agent/extensions/delegated-pi-loop/resources.ts`
- `agent/extensions/delegated-pi-loop/resources.json`

The loop extension detects `PI_DELEGATED_CHILD=1`, returns before any routing or resource loading, and registers neither `delegate_run` nor `delegate_model_catalog` in the child. This prevents recursive delegation and keeps every parent tool guideline out of child context. The child branch only installs a parent-process watchdog. See the child branch at the top of `agent/extensions/delegated-pi-loop/index.ts`.

### Optional delegated Fastlane

Set `delegate_run.fastlane: true` to request eligible child priority service for this invocation. The default is false, independent of parent Fastlane state. Requesting Fastlane increases subscription usage. Every fresh runtime fallback or replacement receives the flag; catalog preflight never does. Ineligible routes keep normal service and routing.

The per-delegate `fastlane` marker appears only after the child confirms enabled configuration. A request alone never adds the marker. Confirmation clears at catalog transitions and new attempts. Parked and administrative switch status is discarded; same-model fallback needs fresh provider-request confirmation. Missing, cleared, or malformed status removes confirmation. Status renews only RPC health, not accepted activity or structural progress.

Call, progress, final, and `/delegate:list` rendering keep each delegate's status separate. Restored details accept only strict requested booleans and bounded states. Final rendering describes the final attempt's last confirmed configuration. It does not claim that the child is still running. Child status never changes the parent footer. Enabled configuration does not guarantee payload injection, server acceptance, or speed, and existing protected payload tiers remain unchanged.

### Approved optional skills

Current approved skills are:

- `figma`
- `figma-create-design-system-rules`
- `figma-implement-design`
- `firebase-ai-logic-basics`
- `firebase-app-hosting-basics`
- `firebase-auth-basics`
- `firebase-basics`
- `firebase-data-connect`
- `firebase-firestore`
- `firebase-hosting-basics`
- `firebase-security-rules-auditor`
- `gh-cli`
- `linear-cli`
- `mysql`
- `notion`
- `postgres`
- `pp-posthog`
- `ruff`
- `ty`
- `uv`

Excluded skills are listed in `agent/extensions/delegated-pi-loop/resources.json`. Unknown or excluded names fail closed before a child starts.

## 9. Routing configuration

Routing comes exclusively from:

`agent/extensions/delegated-pi-loop/routing.json`

It does not use the parent's enabled-model settings. A missing or invalid routing file fails closed, and a version-1 document is rejected with one migration error. See `agent/extensions/delegated-pi-loop/routing.ts`.

The file is schema version 2: profiles of ordered model tiers plus an `assignments` object mapping the six role families. Solution and review assignments are ordered profile arrays that derive lettered role ids. Implementation, remediation, verification, and oracle each use one profile string. The oracle self-review model set derives from every tier of the assigned oracle profile; there is no separately duplicated model list.

Validate and inspect the current policy without running the full test suite:

```bash
cd ~/.pi/agent/extensions/delegated-pi-loop
npm run check:routing
```

For multi-provider pools, the extension randomly selects one primary provider. It then appends the remaining providers in stable configuration order. See `selectRoutes` in `agent/extensions/delegated-pi-loop/routing.ts`.

Every role, including oracle, follows its assigned profile's `overridePolicy`: `allowed` or `rejected`, with omission defaulting to `allowed`. The shipped Oracle profile remains `rejected`. The runner first skips an oracle whose configured profile includes the parent model. After exactly one route selection, it also skips if any selected model, including an override or fallback route, matches the parent. Both guards precede resource selection, artifacts, and child processes.

### Model catalog lookup

Before an explicitly requested one-run routing substitution, the parent can call the read-only `delegate_model_catalog` tool. Its metadata, parameter descriptions, and concise guidelines are generated below from `DELEGATE_MODEL_CATALOG_TOOL`, `modelCatalogToolDescription`, and `MODEL_CATALOG_PROMPT_GUIDELINES` in `instructions.ts`.

<!-- pi-delegated-instructions:begin:model-catalog-tool -->
- **Name:** `delegate_model_catalog`
- **Label:** Delegate Model Catalog
- **Description:** Search configured delegate routes for an explicitly requested one-run override. Returns compatible model, provider, and thinking combinations; read-only, maximum 20, and never runs a delegate.
- **Prompt snippet:** Resolve one exceptional delegate route
- **`query`:** Case-insensitive configured model-id substring.
- **`provider`:** Exact provider-id filter.
- **`thinking`:** Thinking-level filter.
- **`limit`:** Maximum matches: default 10, maximum 20.

Guidelines:

1. delegate_model_catalog: Use only to resolve a partial or unknown model in an explicit user or project request for a one-run operational override; choose only a returned compatible combination.

2. delegate_model_catalog: Lookup changes nothing. Automatic routing remains default; routingOverride stays exceptional and follows the assigned profile's overridePolicy, including oracle.
<!-- pi-delegated-instructions:end:model-catalog-tool -->

Each returned match carries the model and only its compatible configured routes (provider, supported thinking levels, default thinking); filters that remove every route omit the model, disabled providers never appear, and a zero-match result never dumps the catalog. Truncation is flagged when `totalMatches` exceeds the returned matches. The tool never invokes `pi --list-models`, never runs a delegate, and never enumerates combinations in the `delegate_run` schema; routing overrides stay exceptional and follow the assigned profile's policy, including for oracle.

## 10. Machine-enforced concurrency

The instructions tell the parent what to do, but `DelegateManager` also enforces these boundaries:

- `implementation`, `remediation`, and `oracle` are exclusive.
- They cannot overlap any active delegate.
- Verification may overlap only other verification delegates.
- At most four verification delegates may overlap.
- Solution and review delegates may overlap each other.
- Solution and review delegates cannot overlap an exclusive or verification delegate.

Source: `agent/extensions/delegated-pi-loop/manager.ts`.

Important distinction:

- Concurrency, recursion suppression, routing, resource isolation, deadlines, and report parsing are machine-enforced.
- Role read-only requirements, incremental implementation, simplicity, per-increment review, and the parent's "do not edit while implementation runs" requirement are model instructions. The extension does not disable write tools by role or enforce implementation size, acceptance checks, or increment advancement.

## 11. Child process and report lifecycle

Each fresh execution child starts Pi approximately as:

`pi [resource flags] --mode rpc --session-dir <private-dir> --session <private-file> --approve --provider <provider> --model <model> --thinking <level>`

Source: `agent/extensions/delegated-pi-loop/supervisor.ts`.

Key limits:

| Limit | Value |
|---|---:|
| Activity warning (no accepted task activity) | 5 minutes |
| Activity-idle termination | 10 minutes |
| Structural-progress warning (no novel checkpoint) | 15 minutes |
| Renewable structural-progress lease | 45 minutes between novel checkpoints |
| Report-recovery idle lease | 5 minutes |
| Output limit | 50 MiB per route attempt |
| Catalog preflight cap | 15 seconds, independent per route |
| Live route-switch cap | 5 seconds for all four controls |
| Graceful termination | 5 seconds |
| Cleanup allowance | 10 seconds |

Source: the limit constants at the top of `agent/extensions/delegated-pi-loop/supervisor.ts`.

There is deliberately no total runtime ceiling: total elapsed time never terminates a delegate. The supervisor's 100 ms ticker evaluates a pure reducer (`evaluateLiveness` in `liveness.ts`) over three independent monotonic clocks from the monitor:

1. **Valid RPC health**: renewed by every protocol record that passed framing and correlation; proves communication only.
2. **Accepted activity**: renewed by valid lifecycle transitions, nonempty deltas, novel tool updates, and retry or compaction transitions; empty deltas, unchanged queue state, and identical accumulated tool updates never renew it.
3. **Novel structural progress**: renewed only by completed checkpoints not seen before in the attempt (authoritative `message_end`, `turn_end`, `tool_execution_end`, final `agent_end`, `agent_settled`, prompt acceptance); streaming deltas and generic tool output never renew it.

Checkpoint novelty is compared through per-attempt in-memory HMAC digests over a bounded 64-entry index; keys and digests are never persisted, rendered, or returned. When the renewable 45-minute progress lease expires, the fixed `stallCause` distinguishes `repeated_cycle` (exact duplicate checkpoints were observed) from `progress_stagnation`. The complete fixed stall-cause enum is `rpc_silent`, `activity_idle`, `active_tool_idle`, `progress_stagnation`, `repeated_cycle`, and `report_recovery_idle`.

Operational states eligible for automatic fallback are:

- `provider_failed`
- `stalled`
- `output_limit`
- `prompt_rejected`
- `invalid_result`
- `invalid_stream`
- `missing_report`
- `child_failed`
- `spawn_failed`

Source: `OPERATIONAL_FAILURE_STATES` in `agent/extensions/delegated-pi-loop/runner.ts`.

Fallback has no remaining-work-time predicate. One logical assignment spans the route chain; a route switch never advances to another assignment or implementation increment.

A settled `provider_failed`, final `missing_report`, final `invalid_result`, or `prompt_rejected` can retain a healthy idle child. Missing/invalid round-1 reports still get their one report-recovery prompt before route fallback. Provider failure during recovery is eligible after settlement.

Retention requires a nonfailed RPC protocol, a running execution leader, `agent_settled` or a rejected prompt, zero monitored active tools, and no cancellation or cleanup start. After the next route's on-demand catalog preflight, four correlated controls run sequentially: `get_state`, `set_model`, `set_thinking_level`, `get_state`. Both state checks require exact provider/model/thinking identity and no streaming, compaction, or queued messages. Leader probes verify liveness between controls and before continuation; an acknowledgement alone is insufficient.

Successful reuse sends the canonical continuation prompt above when acknowledgement remains true. If acknowledgement is false, it resends the selected complete assignment prompt: the base assignment before degradation, or the same canonical restart prompt afterward. Process-local route ordinals produce `route-N:prompt-1` and `route-N:prompt-2`; skipped catalog routes consume no ordinal. Each route resets monitor state, liveness, report selection, output limits, and its one-recovery allowance. The conversation and process-wide protocol guards remain in memory.

`RetainedPiSession` owns the idle process during catalog skips/timeouts. Only the isolated catalog child can coexist with it. Cancellation, callback/resource exceptions, catalog cleanup failure, or route exhaustion terminate the retained group. A failed switch can resume a replacement on the same currently selected route only after positive group cleanup; cleanup uncertainty is terminal `cleanup_failed`. This creates no synthetic attempt and consumes no extra route.

Stalled/active output, `invalid_stream`, `output_limit`, child exit/failure, and spawn failure use persisted replacement after positive cleanup. Interruption and cleanup uncertainty never reuse a child or fall back. Persisted replacement sends the same canonical continuation only after positive durable active-history verification. That continuation does not mark `restartAfterWork`, increment `restartAfterWorkCount`, or append the restart note; only the proven-unavailable fail-safe above does. Its process-local protocol IDs start again at `prompt-1`; per-route recovery and accounting reset normally.

The private attempt `status.json` includes only a `liveReused` boolean for continuity inspection. It is true when the reused child accepted that route's initial prompt. Public schemas and schema-9 diagnostics are unchanged. Deliberate replay uses the existing per-attempt restart flag and restart count. Idle/control output is bounded and charged to the next live attempt; administrative stderr is counted but discarded.

Live reuse remains primary. Before the first execution, `runDelegate` creates one empty regular 0600 session file under its existing 0700 artifact directory. Pi 0.85.1 initializes and flushes the header before any assistant response, but emits RPC prompt success before the user message append. Acknowledgement alone therefore proves no durable assignment context. Every execution receives the same official `--session-dir` and exact `--session` path. Catalog children receive no session flags. No session-ID lookup or global storage inspection occurs.

For acknowledged fresh replacements, prompt preparation privately checks history after positive prior group cleanup. Prompt preparation and history I/O finish before the final synchronous runtime-resource and session-metadata checks, in that order, immediately before every fresh execution spawn. Metadata validation checks the original private directory identity, exact basename, regular non-symlink single-link file, and 0700/0600 modes. Retained reuse runs no spawn guards. The read-only readiness method skips blank/malformed JSONL records, requires the first parsed record to be a valid version-3 session header, pins that identity, validates tree entries, and applies only the latest compaction on the root-to-leaf active path as described in section 6. A malformed tail does not invalidate earlier valid active history. Headers, custom/non-user messages, off-branch assignments, partial JSON, and continuation-only history do not prove assignment availability. Fixed bounds are 64 MiB per session, 4 MiB per physical line, and 100,000 physical records, including blank/malformed records. Only a closed enum leaves the method. Invalid/unsafe/oversized history fails closed before spawn with the exact error text `Delegated session history validation failed`. The runner throws a typed `HistoryValidationError` with only a closed category, then completes retained-child cleanup and deletes private artifacts before propagation; cleanup failure takes precedence. Only that typed error becomes a failed ToolResult with the same exact content and `details.state: "delegate_failed"`; the existing `tool_result` hook sets `isError: true`. The separate operator-only `details.historyFailureCategory` is runtime-allowlisted for rendering: `file_integrity`, `size_limit`, `read_changed`, `record_shape`, `context_target`, `ancestry`, or `unclassified`. The category never enters model-visible content; unrelated exceptions remain thrown. Session JSONL is sensitive: it is never read into reports, diagnostics, status, progress, or ToolResult data; neither its path nor ID is exposed. Finalization deletes this ephemeral run-scoped session with the artifact directory.

Cross-provider transfer of the same logical conversation is intentional. Interrupted side effects have no exactly-once guarantee. Only proven unavailable assignment context in otherwise valid history permits the deliberate replay fail-safe. A later acknowledged and persisted replay can establish usable history for another replacement. Direct context-free supervisor tests remain the only persistence-omission seam; production replay still uses the same private session file.

These outcomes are terminal and do not trigger route fallback:

- Completed
- Intentional BLOCKED
- Intentional FAILED
- Cancellation
- Cleanup proof failure
- Route-chain exhaustion, reported as `routes_unavailable`

The only remaining `timed_out` outcome is the fixed 15-second catalog preflight cap (`deadlineCause: "catalog_preflight"`), which is itself fallback-eligible.

## 12. Terminal report validation

The extension accepts a report only when:

- Exactly one `DELEGATE_RESULT` marker exists.
- It is the final non-whitespace line.
- Its value is `COMPLETED`, `BLOCKED`, or `FAILED`.
- `COMPLETED` has no `DELEGATE_REASON`.
- `BLOCKED` or `FAILED` has exactly one allowed reason directly above the result.
- A reason cannot be duplicated, misplaced, unknown, path-like, overlong, or malformed.

Source: `parseDelegateTerminal` in `agent/extensions/delegated-pi-loop/monitor.ts`.

The extension extracts the final assistant `message_end` text from the RPC stream. It classifies the run only after the child's agent lifecycle settles.

`DELEGATE_REASON` codes are child self-reports, not runtime incident detection. The parser validates terminal structure and the reason enum; it does not verify whether a material breach occurred. Intentional `FAILED` stays terminal without fallback. The attributed policy summary does not relabel historical outcomes or change report recovery. Offline tests check instruction content and reporting, not live model compliance.

Completed reports and valid intentional `BLOCKED`/`FAILED` report bodies are returned to the parent with bounded output. Intentional reports remain Pi tool errors, with fixed terminal metadata replacing protocol lines. Operational failures return sanitized tool errors without report bodies. The child's raw stderr and private supervision artifacts are not sent to the model.

## 13. Interactive commands

The extension registers:

| Command | Purpose |
|---|---|
| `/delegate:list` | Display active delegates and prefill a targeted stop command. |
| `/delegate:stop <id>` | Stop one active delegate by numeric ID. |

Source: `agent/extensions/delegated-pi-loop/index.ts`.

All active delegates are aborted during session shutdown.
