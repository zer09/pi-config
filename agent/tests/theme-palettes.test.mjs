import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const levels = ["Off", "Minimal", "Low", "Medium", "High", "Xhigh", "Max"];

test("the native theme pair follows terminal appearance and keeps all seven thinking colors", () => {
  assert.equal(read("../settings.json").theme, "latte/mocha");
  for (const [name, appearance] of [["latte", "light"], ["mocha", "dark"]]) {
    const theme = read(`../themes/${name}.json`);
    const archived = read(`../../archive/themes/${appearance}.json`);
    assert.equal(theme.name, name);
    assert.equal(theme.appearance, appearance);
    for (const level of levels) {
      const token = "thinking" + level;
      assert.match(theme.colors[token], /^#[0-9a-f]{6}$/i, `${name} ${token}`);
      assert.equal(theme.colors[token], archived.colors[token], `${name} ${token}`);
    }
  }
});
