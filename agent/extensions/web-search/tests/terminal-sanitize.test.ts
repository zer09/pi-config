import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { stripTerminalControlSequences } from "../src/terminal-sanitize.js";

describe("terminal output sanitization", () => {
  it("removes terminal control sequences while preserving readable text", () => {
    const unsafe = [
      "before",
      "\x1b[2J\x1b[Hcleared",
      "\x1b]52;c;SGVsbG8=\x07clipboard",
      "\x1bPmalicious\npayload\x1b\\dcs",
      "\x07bell",
      "\x7f\x80c1",
      "safe\rspoof",
      "crlf\r\nnext",
      "after",
    ].join("\n");

    const sanitized = stripTerminalControlSequences(unsafe);

    assert.equal(sanitized, ["before", "cleared", "clipboard", "dcs", "bell", "c1", "safespoof", "crlf\nnext", "after"].join("\n"));
  });
});
