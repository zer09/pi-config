# footer

Custom Pi footer extension for a compact local status line.

## Requirements

- Pi coding agent with extension support.
- Node.js runtime used by Pi.
- A Nerd Font configured in your terminal. Timer, queue, MCP status, agentmemory status, and experimental-feature indicators use Nerd Font glyphs.
  - Timer glyphs use `\uf017` while running and `\uf00c` after completion, with `4.1s` under a minute and `m:ss` after.
  - Pending work uses `\uf46c queued`.
  - Experimental Pi features use a red `\uf00d` marker when `PI_EXPERIMENTAL=1`.
  - Thinking uses Unicode-only shapes for every level: `○` off, `·` minimal, `◦` low, `◇` medium, `◆` high, `●` xhigh, and `✦` max.
  - The icon and input border use Pi’s native thinking colors from the active [Latte or Mocha theme](../../themes/). In Bash mode the border uses Pi’s Bash color and the icon still shows the thinking level.
  - When the local `fastlane` extension reports active state, the thinking glyph is repeated three times, for example `●●●`. No `fast` text indicator is shown.
- No extra npm packages are required. The extension uses Pi-provided packages and Node built-ins.

## Behavior

The footer is intentionally code-configured instead of file-configured. To change what it shows, edit the extension code.

Enabled segments are fixed in code:

- git branch plus async dirty/ahead/behind state
- cwd
- extension statuses
- notification-only `? waiting` state for blocking extension UI prompts
- prompt timer
- pending-work indicator
- token totals and latest cache-hit rate
- context-window usage
- model name
- thinking glyph
- experimental marker when `PI_EXPERIMENTAL=1`

Narrow terminals use compact layouts before falling back to truncation: cwd basename, percent-only context, and shortened model names. Compact layout hides token totals and the pending-work indicator first. Minimal layout keeps model, context usage, and thinking level while hiding waiting state, prompt timer, the pending-work indicator, and token totals.

Canonical Codex labels remain `codex/Sol` in full or compact layouts and `Sol` in minimal layouts.
Valid Codex aliases retain account identity in every layout.
For example, Personal uses `codex-personal/Sol` and `personal/Sol`.
Business uses `codex-business/Sol` and `business/Sol`.
The same rule formats generic GPT model IDs, such as `codex-personal/gpt-5.5`.
Malformed alias IDs use generic provider formatting.

## Fastlane glyph integration

`footer` listens for `fastlane:state` events from the local `agent/extensions/fastlane` extension.

When Fastlane is active, the footer keeps the normal thinking segment but repeats the active thinking glyph three times:

```text
●   -> ●●●
◆   -> ◆◆◆
✦   -> ✦✦✦
```

The footer intentionally does not render the word `fast`; repeated thinking glyphs are the indicator.

## Extension-status formatters

The middle footer segment is backed by formatter plugins in `extension-status/`.
Formatter files in that directory are loaded in filename order when the extension loads. Each file should export a formatter object as either a named `formatter` export or a default export.

Built-in formatters:

- `extension-status/agentmemory.ts` handles `🧠 agentmemory` statuses.
- `extension-status/browser.ts` handles pi-browser-harness `⚪`/`🔴`/`🟢` browser statuses.
- `extension-status/mcp.ts` handles `MCP: n/m servers` statuses.

After adding or editing formatter files, run `/reload` in Pi.

## Behavior notes

- Git branches stay compact but add useful state when available: `(main*)`, `(main +2)`, `(main -1)`, or `(main +2/-1*)`.
- Git status is cached and refreshed asynchronously with a short TTL, so footer rendering does not run `git status` directly or block on slow repositories.
- One wall-clock timer runs from the initial user start through Pi's session-level `agent_settled`, including retries, compactions, and queued work. Interactive submission and prompt expansion time are included. Low-level `agent_end` events do not stop it.
- The full layout shows `\uf46c queued` only when Pi's public `ctx.hasPendingMessages()` reports pending work. The indicator does not claim an exact count. Input awaiting admission is not yet queued. Dequeue and delivery hide the indicator when Pi has no pending work, without restarting the timer.
- Custom starts do not consume pending user timing. A custom-only run has no user timer, and queued deliveries during custom work do not start one. Custom work preserves the last completed user duration.
- Settlement preserves the last duration. A bare SDK abort that retains pending work also retains the queue indicator. The footer stores no local queue count or provisional queue records.
- Pi 0.84.4+ `ui_prompt_start` / `ui_prompt_end` events set and clear `? waiting`. The state stores no prompt title or text, does not pause the wall-clock timer, does not imply `agent_settled`, and clears on session shutdown.
- When Pi experimental features are enabled with `PI_EXPERIMENTAL=1`, footer shows a red Nerd Font `\uf00d` marker at the end of the footer.

## Testing

```sh
node agent/extensions/footer/test.cjs
node --test agent/tests/native-theme-switching.test.mjs
```

The second check switches from Latte to Mocha and back in one editor session. It compares the input border, single glyph and three Fastlane glyphs with the archived colors for all seven levels.
