---
name: review-handoff
description: "Write or refresh a code review prompt for a fresh agent. Not for performing or delegating a review or saving a session handoff."
---

Write a concise, self-contained prompt for a fresh agent in the same checkout. Return only the prompt in one fenced text block. Stay read-only. Do not perform or delegate the review.

On each request, verify the scope against the conversation and current checkout. If you cannot tell which changes to include, ask one focused question instead of guessing.

Assume the reviewer cannot see this conversation. Include the original goal, expected behavior, constraints, requested focus, relevant tests and known verification gaps. Identify the relevant commits or comparison base and any staged, unstaged or untracked changes in scope. Exclude unrelated edits, even within a changed file. Omit sensitive data. Do not defend the design or suggest a verdict.

Ask the reviewer to independently inspect the actual changes, affected callers and tests in two read-only passes:

1. **Correctness.** Compare behavior with the requirements. Look for regressions and missed edge cases. For each test gap, name a concrete failure the existing tests could miss.
2. **Simplification.** Even if the code is correct, ask what can be deleted, simplified, reused or made more efficient. Look for redundant work, duplicate logic, unnecessary state, thin wrappers and abstractions for hypothetical needs. Explain what each proposal saves and why it preserves required behavior. Prefer clarity over fewer lines. Skip style nits and speculative optimizations.

Request a brief verdict, then separate defects in severity order from optional simplifications. For each finding, cite `path:line`, explain the impact and recommend the smallest change. Ask the reviewer to state what they could not verify and say when either pass finds nothing actionable.

## Maintenance

Follow the [custom skill update process](../../../docs/skills/custom-local-skills-update-process.md).
