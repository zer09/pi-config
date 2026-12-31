import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { packageRoot, piTestRoot } from "./npm-host.mts";

test("thinking borders follow the system theme without changing Bash or the prompt", async t => {
  const root = piTestRoot();
  const dist = join(packageRoot(root, "@earendil-works/pi-coding-agent"), "dist");
  const { loadExtensions } = await import(join(dist, "core/extensions/loader.js"));
  const themes = join(dist, "modes/interactive/theme");
  const colors = await import(join(themes, "theme.js"));
  const { InteractiveThemeController } = await import(join(themes, "theme-controller.js"));
  const tui = await import(join(packageRoot(root, "@earendil-works/pi-tui"), "dist/index.js"));
  tui.setCapabilityOverrides({ trueColor: true });
  t.after(() => tui.setCapabilityOverrides({}));

  const entry = join(import.meta.dirname, "../extensions/thinking-border/index.ts");
  const { extensions, errors, runtime } = await loadExtensions([entry], import.meta.dirname);
  assert.deepEqual(errors, []);
  const [start] = extensions[0].handlers.get("session_start");
  let level = "off";
  runtime.getThinkingLevel = () => level;

  // Send terminal color reports to Pi's own theme controller in one editor session.
  let background, report, factory;
  const ui = {
    terminal: { rows: 24 },
    onTerminalColorSchemeChange(fn) { report = fn; },
    setTerminalColorSchemeNotifications() {},
    async queryTerminalColors() { return { background }; },
    invalidate() {},
    requestRender() {},
    get theme() { return colors.theme; },
    getEditorComponent: () => factory,
    setEditorComponent(fn) { factory = fn; },
  };
  const controller = new InteractiveThemeController(ui, {
    getSettingsManager: () => ({ getThemeSetting: () => undefined }),
    showError: assert.fail,
    onChanged() {},
  });
  t.after(() => { controller.dispose(); colors.stopThemeWatcher(); });
  await start({ type: "session_start" }, { mode: "rpc", ui });
  assert.equal(factory, undefined);
  await start({ type: "session_start" }, { mode: "tui", ui });
  const editor = factory(ui, colors.getEditorTheme(), {});

  for (const [i, mode] of ["light", "dark", "light"].entries()) {
    // Kitty Latte and Mocha backgrounds.
    background = mode === "light" ? { r: 249, g: 245, b: 215 } : { r: 29, g: 32, b: 33 };
    if (i === 0) controller.applyFromSettings();
    else report(mode);
    await controller.waitForTerminalColors();
    assert.equal(controller.getThemeSelection(), "system");
    assert.equal(colors.theme.appearance, mode);
    const archive = new URL(`../../archive/themes/${mode}.json`, import.meta.url);
    const expected = JSON.parse(readFileSync(archive, "utf8")).colors;

    editor.setText("draft");
    for (level of ["off", "minimal", "low", "medium", "high", "xhigh", "max"]) {
      const token = "thinking" + level[0].toUpperCase() + level.slice(1);
      const original = colors.theme.getThinkingBorderColor(level);
      editor.borderColor = original;
      const lines = editor.render(40);
      const border = colors.theme.style("─".repeat(40), { fg: tui.parseColor(expected[token]) });
      assert.equal(lines[0], border);
      assert.equal(lines.at(-1), border);
      assert.ok(lines[1].includes("draft"));
      assert.equal(editor.borderColor, original);
    }
    editor.setText("  !pwd");
    editor.borderColor = colors.theme.getBashModeBorderColor();
    assert.equal(editor.render(40)[0], editor.borderColor("─".repeat(40)));
  }
});
