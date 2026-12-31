import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { packageRoot, piTestRoot } from "./npm-host.mts";
import { formatThinkingDot } from "../extensions/footer/thinking-format.ts";

test("native editor and footer share the seven thinking colors across Latte and Mocha", async t => {
  const root = piTestRoot();
  const dist = join(packageRoot(root, "@earendil-works/pi-coding-agent"), "dist");
  const { CustomEditor } = await import(join(dist, "modes/interactive/components/custom-editor.js"));
  const themes = join(dist, "modes/interactive/theme");
  const colors = await import(join(themes, "theme.js"));
  const { InteractiveThemeController } = await import(join(themes, "theme-controller.js"));
  const tui = await import(join(packageRoot(root, "@earendil-works/pi-tui"), "dist/index.js"));
  tui.setCapabilityOverrides({ trueColor: true });
  t.after(() => tui.setCapabilityOverrides({}));

  const agent = join(import.meta.dirname, "..");
  const settings = JSON.parse(readFileSync(join(agent, "settings.json"), "utf8"));
  const { validateThemeJson } = await import(join(themes, "theme-schema.js"));
  const pair = ["latte", "mocha"].map(name => {
    const path = join(agent, "themes", name + ".json");
    validateThemeJson(name, JSON.parse(readFileSync(path, "utf8")));
    return colors.loadThemeFromPath(path, "truecolor");
  });
  colors.setRegisteredThemes(pair);
  t.after(() => colors.setRegisteredThemes([]));

  // Send terminal color reports to Pi's own theme controller in one editor session.
  let background, report;
  const ui = {
    terminal: { rows: 24 },
    onTerminalColorSchemeChange(fn) { report = fn; },
    setTerminalColorSchemeNotifications() {},
    async queryTerminalColors() { return { background }; },
    invalidate() {},
    requestRender() {},
  };
  const controller = new InteractiveThemeController(ui, {
    getSettingsManager: () => ({ getThemeSetting: () => settings.theme }),
    showError: assert.fail,
    onChanged() {},
  });
  t.after(() => { controller.dispose(); colors.stopThemeWatcher(); });
  const editor = new CustomEditor(ui, colors.getEditorTheme(), {});

  for (const [i, mode] of ["light", "dark", "light"].entries()) {
    // Kitty Latte and Mocha backgrounds.
    background = mode === "light" ? { r: 249, g: 245, b: 215 } : { r: 29, g: 32, b: 33 };
    if (i === 0) controller.applyFromSettings();
    else report(mode);
    await controller.waitForTerminalColors();
    assert.equal(controller.getThemeSelection(), "latte/mocha");
    assert.equal(colors.theme.name, mode === "light" ? "latte" : "mocha");
    assert.equal(colors.theme.appearance, mode);
    const archive = new URL(`../../archive/themes/${mode}.json`, import.meta.url);
    const expected = JSON.parse(readFileSync(archive, "utf8")).colors;

    editor.setText("draft");
    const glyphs = { off: "○", minimal: "·", low: "◦", medium: "◇", high: "◆", xhigh: "●", max: "✦" };
    for (const [level, glyph] of Object.entries(glyphs)) {
      const token = "thinking" + level[0].toUpperCase() + level.slice(1);
      const original = colors.theme.getThinkingBorderColor(level);
      editor.borderColor = original;
      const lines = editor.render(40);
      const fg = tui.parseColor(expected[token]);
      const border = colors.theme.style("─".repeat(40), { fg });
      assert.equal(formatThinkingDot(level, colors.theme), colors.theme.style(glyph, { fg }));
      assert.equal(formatThinkingDot(level, colors.theme, 3), colors.theme.style(glyph.repeat(3), { fg }));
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
