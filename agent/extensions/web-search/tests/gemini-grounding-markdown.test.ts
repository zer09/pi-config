import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatGeminiGroundingMarkdown } from "../src/gemini-grounding-markdown.js";
import type { NormalizedGeminiGroundingResponse } from "../src/types.js";

function normalizedResponse(overrides: Partial<NormalizedGeminiGroundingResponse>): NormalizedGeminiGroundingResponse {
  return {
    answer: "",
    cleanSuccess: true,
    finishReason: "STOP",
    sources: [],
    supports: [],
    webSearchQueries: [],
    ...overrides,
  };
}

describe("Gemini grounding Markdown renderer edge cases", () => {
  it("coalesces duplicate same-position citations into one sorted marker", () => {
    const answer = "Shared claim.";
    const output = formatGeminiGroundingMarkdown(
      normalizedResponse({
        answer,
        supports: [
          { text: "Shared claim.", endIndex: answer.length, groundingChunkIndices: [1] },
          { text: "Shared claim.", endIndex: answer.length, groundingChunkIndices: [0, 1] },
        ],
      }),
    );

    assert.equal(output, "Shared claim [0, 1].\n\n### Sources:\n\nNo sources returned.\n");
  });

  it("does not add leading whitespace for a citation inserted at index zero", () => {
    const output = formatGeminiGroundingMarkdown(
      normalizedResponse({
        answer: "Bounds.",
        supports: [{ text: "", endIndex: 0, groundingChunkIndices: [0] }],
      }),
    );

    assert.equal(output, "[0]Bounds.\n\n### Sources:\n\nNo sources returned.\n");
  });
});
