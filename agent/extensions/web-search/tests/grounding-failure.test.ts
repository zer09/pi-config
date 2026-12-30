import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyPrimaryFailure,
  fallbackReasonFromGrounding,
  isGroundingFallbackAllowed,
  isUsableGroundingAttempt,
} from "../src/grounding-failure.js";
import { EXA_EMPTY_QUERY_MESSAGE } from "./helpers.js";
import type { GroundingAttempt, NormalizedGeminiGroundingResponse, RawHttpResponse } from "../src/types.js";

function googleErrorBody(message: string, status = "INVALID_ARGUMENT", code = 400): unknown {
  return { error: { code, message, status } };
}

/** Reproduces Google's wire encoding, which escapes `>` as a \u003e sequence. */
function googleErrorBodyText(message: string, status = "INVALID_ARGUMENT", code = 400): string {
  return `${JSON.stringify(googleErrorBody(message, status, code), null, 2).replace(/>/g, "\\u003e")}\n`;
}

function makeAttempt(partner: "parallel" | "exa", response: Partial<RawHttpResponse>, normalized?: NormalizedGeminiGroundingResponse): GroundingAttempt {
  return {
    provider: partner === "parallel" ? "gemini-parallel-grounding" : "gemini-exa-grounding",
    partner,
    model: "gemini-3.5-flash",
    requestStartedAt: "2026-07-30T00:00:00.000Z",
    elapsedMs: 12700,
    rawResponse: {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      bodyText: "",
      ...response,
    },
    normalized,
  };
}

function cleanNormalized(overrides: Partial<NormalizedGeminiGroundingResponse> = {}): NormalizedGeminiGroundingResponse {
  return {
    answer: "Grounded answer.",
    finishReason: "STOP",
    cleanSuccess: true,
    sources: [{ groundingId: 0, title: "Docs", url: "https://example.com/docs" }],
    supports: [],
    webSearchQueries: [],
    ...overrides,
  };
}

describe("grounding failure classification", () => {
  it("classifies the nested Exa empty-query error from body JSON", () => {
    const attempt = makeAttempt("exa", {
      bodyText: googleErrorBodyText(EXA_EMPTY_QUERY_MESSAGE),
      bodyJson: googleErrorBody(EXA_EMPTY_QUERY_MESSAGE),
    });
    assert.equal(classifyPrimaryFailure(attempt), "EXA_EMPTY_QUERY");
  });

  it("classifies from body text when parsed JSON is unavailable", () => {
    const bodyText = googleErrorBodyText(EXA_EMPTY_QUERY_MESSAGE);
    assert.ok(bodyText.includes("\\u003e=1 characters"));
    assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyText })), "EXA_EMPTY_QUERY");
  });

  it("tolerates whitespace and escaped-quote differences", () => {
    const message =
      'Exa AI API returned  bad request error.\n Please check your request. {"error":"Invalid request body | Validation error: Too small: expected string to have >= 1 characters at \\\\\\"query\\\\\\""}';
    assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyJson: googleErrorBody(message) })), "EXA_EMPTY_QUERY");
  });

  it("does not classify a different field whose name starts with query", () => {
    for (const field of ["queryType", "queryParams", "query_rewrites"]) {
      const message = `Exa AI API returned bad request error. Please check your request. {"error":"Invalid request body | Validation error: Too small: expected string to have >=1 characters at \\"${field}\\""}`;
      assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyJson: googleErrorBody(message) })), undefined);
      assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyText: googleErrorBodyText(message) })), undefined);
    }
  });

  it("classifies an unquoted query field location", () => {
    const message =
      "Exa AI API returned bad request error. Please check your request. Validation error: Too small: expected string to have >=1 characters at query";
    assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyJson: googleErrorBody(message) })), "EXA_EMPTY_QUERY");
  });

  it("does not classify an unrelated HTTP 400", () => {
    const message = "Invalid JSON payload received. Unknown name \"exaAiSearch\" at 'tools[0]'.";
    assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyJson: googleErrorBody(message) })), undefined);
  });

  it("does not classify an HTTP 429 that mentions query", () => {
    const message = "Quota exceeded for query requests per minute.";
    const attempt = makeAttempt("exa", {
      status: 429,
      statusText: "Too Many Requests",
      bodyJson: googleErrorBody(message, "RESOURCE_EXHAUSTED", 429),
    });
    assert.equal(classifyPrimaryFailure(attempt), undefined);
  });

  it("does not classify an Exa authentication or quota error", () => {
    const message =
      'Exa AI API returned bad request error. Please check your request. {"error":"Invalid API key","tag":"UNAUTHORIZED"}';
    assert.equal(classifyPrimaryFailure(makeAttempt("exa", { bodyJson: googleErrorBody(message) })), undefined);
  });
});

describe("grounding usability and fallback eligibility", () => {
  it("accepts a 2xx clean STOP answer with sources", () => {
    const attempt = makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized());
    assert.equal(isUsableGroundingAttempt(attempt), true);
  });

  it("rejects a non-empty answer with no usable source as grounded success", () => {
    const attempt = makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized({ sources: [] }));
    assert.equal(isUsableGroundingAttempt(attempt), false);
  });

  it("rejects non-2xx, unparsed, empty-answer, and safety-blocked attempts", () => {
    assert.equal(isUsableGroundingAttempt(makeAttempt("parallel", { status: 500, bodyJson: {} }, cleanNormalized())), false);
    assert.equal(isUsableGroundingAttempt(makeAttempt("parallel", { status: 200, bodyJson: undefined })), false);
    assert.equal(isUsableGroundingAttempt(makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized({ answer: "", cleanSuccess: false }))), false);
    assert.equal(isUsableGroundingAttempt(makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized({ promptBlockReason: "SAFETY" }))), false);
  });

  it("prevents fallback after abort or a prompt safety block", () => {
    const blocked = makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized({ promptBlockReason: "SAFETY" }));
    assert.equal(isGroundingFallbackAllowed(blocked), false);

    const controller = new AbortController();
    controller.abort();
    assert.equal(isGroundingFallbackAllowed(makeAttempt("parallel", { status: 500, bodyJson: {} }), controller.signal), false);
    assert.equal(isGroundingFallbackAllowed(makeAttempt("parallel", { status: 500, bodyJson: {} })), true);
  });
});

describe("fallback reason strings", () => {
  it("reports the empty-query failure explicitly", () => {
    const attempt = makeAttempt("exa", { bodyJson: googleErrorBody(EXA_EMPTY_QUERY_MESSAGE) });
    assert.equal(fallbackReasonFromGrounding(attempt), "Gemini native Exa grounding sent Exa an empty search query.");
  });

  it("labels the Parallel partner in generic status handling", () => {
    const attempt = makeAttempt("parallel", { status: 429, statusText: "Too Many Requests", bodyText: "{}" });
    assert.equal(fallbackReasonFromGrounding(attempt), "Gemini+Parallel returned HTTP 429; quota or rate limiting prevented a clean primary answer.");
  });

  it("reports a missing-sources rejection for a 2xx STOP answer", () => {
    const attempt = makeAttempt("parallel", { status: 200, bodyJson: {} }, cleanNormalized({ sources: [] }));
    assert.equal(fallbackReasonFromGrounding(attempt), "Gemini+Parallel returned no usable grounding sources.");
  });
});
