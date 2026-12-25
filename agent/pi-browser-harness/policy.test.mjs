import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "../npm/node_modules/jiti/lib/jiti.mjs";
import policy from "./policy.ts";

// Exercise the installed package's wording without starting a Pi session or a browser.
const jiti = createJiti(import.meta.url, { fsCache: false });
const load = path => jiti.import(`../npm/node_modules/pi-browser-harness/src/${path}.ts`);
const { getBrowserSystemPrompt } = await load("prompt");
const { ALL_TOOLS } = await load("registry");
const hooks = {};
policy({ on(name, handler) { hooks[name] = handler; } });

for (const connected of [true, false]) {
  test(`Check access first and keep manual recipes (connected: ${connected})`, () => {
    const rules = ALL_TOOLS.flatMap(tool => tool.promptGuidelines).map(rule => `- ${rule}\n`).join("");
    const original = rules + getBrowserSystemPrompt(connected);
    assert.match(original, /offer once to save it as a recipe/);
    const { systemPrompt } = hooks.before_agent_start({ systemPrompt: original });
    assert.doesNotMatch(systemPrompt, /Call browser_setup first|After browser_setup succeeds|offer once to save/);
    assert.match(systemPrompt, /browser_list_tabs\(\{ scope: "owned" \}\).*even with zero tabs/);
    assert.match(systemPrompt, /not_connected.*\/browser-setup.*wait for confirmation/);
    assert.match(systemPrompt, /Never call `browser_setup`/);
    assert.match(systemPrompt, /Do not offer to save recipes/);
    assert.match(systemPrompt, /Params are values that change between runs/);
    assert.match(systemPrompt, /browser_run_recipe with no name/);
    assert.match(systemPrompt, /Operate only inside this session's owned Chrome window/);
    if (!connected) assert.match(systemPrompt, /do not swap in curl/);
    assert.equal(hooks.before_agent_start({ systemPrompt }), undefined);
  });
}

test("No harness means no prompt changes", () => {
  assert.equal(hooks.before_agent_start({ systemPrompt: "Other rules\n## Browser Control\n\nProject instructions" }), undefined);
});

test("Remove only the exact trailing reminder from successful browser results", async t => {
  const { observeCall } = await load("recipes/recordable");
  const { setActiveJournal } = await load("recipes/journal");
  const entries = [];
  setActiveJournal({ append: entry => entries.push(entry), entries: () => entries });
  t.after(() => setActiveJournal(undefined));
  // A simulated tab close records a replayable step without reading a live page.
  const client = {
    current: () => ({ targetId: "test" }), pageInfo: () => ({ success: false }),
    session: () => ({ downloadCount: () => 0, writeRequestCount: () => 0 }),
  };
  const call = { name: "browser_close_tab", args: { targetId: "test" }, client };
  const finish = await observeCall(call);
  assert.equal(await finish({ ok: true }), undefined);
  assert.equal(await finish({ ok: true }), undefined);
  const hint = await finish({ ok: true });
  assert.match(hint, /offer to save it as a recipe/);
  const text = `Closed tab test\n\n${hint}`;
  assert.deepEqual(hooks.tool_result({ toolName: call.name, content: [{ type: "text", text }], isError: false }), {
    content: [{ type: "text", text: "Closed tab test" }],
  });
  const image = { type: "image", mimeType: "image/png", data: "" };
  const event = { toolName: call.name, content: [{ type: "text", text }, image], structuredContent: { ok: true }, isError: false };
  assert.deepEqual(hooks.tool_result(event), {
    content: [{ type: "text", text: "Closed tab test" }, image], structuredContent: { ok: true },
  });
  assert.equal(hooks.tool_result({ ...event, toolName: "read" }), undefined);
  assert.equal(hooks.tool_result({ ...event, isError: true }), undefined);
  assert.equal(hooks.tool_result({ ...event, content: [{ type: "text", text: `${text}\nPage content` }] }), undefined);
});

test("Pass through both empty tabs and a missing connection", () => {
  for (const [isError, text] of [[false, "Owned tabs (0):"], [true, "browser_list_tabs failed (not_connected): Run /browser-setup first"]]) {
    assert.equal(hooks.tool_result({ toolName: "browser_list_tabs", content: [{ type: "text", text }], isError }), undefined);
  }
});
