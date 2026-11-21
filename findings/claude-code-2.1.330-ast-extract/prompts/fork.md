# Built-in Agent: `fork`

Source: `chunk-qy3296yg.js` (`H9`, `Tli`, `uks`, `fks`, `pks`, `Rli()`, `xli()`), `chunk-prgccxyq.js` (`Sr()`, `sn()`).

## Definition Metadata
* **`agentType`**: `"fork"`
* **`whenToUse`**: `'Fork — inherits full conversation context. Selected explicitly via subagent_type: "fork" when the fork gate is on; never the default.'`
* **`tools`**: `["*"]` (spawned with `useExactTools: true` — exact same tool definitions as parent to keep prompt cache intact)
* **`maxTurns`**: `200` (`40` in `Tli` variant)
* **`model`**: `"inherit"` (always forced to parent's model; tool `model` param is ignored)
* **`permissionMode`**: `"bubble"` (permission prompts surface to parent)
* **`getSystemPrompt`**: `() => ""` — inherits the parent's exact `renderedSystemPrompt` and conversation prefix so Anthropic's prompt cache hits on the shared prefix.
* **`source`**: `"built-in"`

---

## Verbatim Synthetic Fork Messages (`uks`, `fks`, `pks`)

When a fork launches (`Rli()`), the harness copies the parent's conversation up to the assistant message containing the `Agent({ subagent_type: "fork" })` `tool_use` block, synthesizes `tool_result` blocks for every `tool_use` in that assistant message, and appends the fork directive:

* **For the `Agent` / `Task` call that spawned this fork (`uks`)**:
  ```text
  Fork started — that fork is you.
  ```
* **For a non-Agent tool call that spawned a fork (`fks`)**:
  ```text
  This call started a fork, and that fork is you. The call's other work and its result belong to the parent.
  ```
* **For sibling `tool_use` calls made in the same parent turn (`pks`)**:
  ```text
  This is the parent's call, not yours. It may not have run yet, and its result goes to the parent.
  ```

---

## Verbatim Worktree Fork Notice (`xli()`)

Appended as a user message when a fork runs with `isolation: "worktree"`:

```text
You've inherited the conversation context above from a parent agent working in <parentDir>. You are operating in an isolated git worktree at <worktreePath> — same repository, same relative file structure, separate working copy. Paths in the inherited context refer to the parent's working directory; translate them to your worktree root. Re-read files before editing if the parent may have modified them since they appear in the context. Your changes stay in this worktree and will not affect the parent's files.
```
