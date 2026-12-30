import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { callExaCodeSearch, isUsableExaCodeSearch, parseExaCodeResponse } from "../src/exa-code.js";
import { jsonResponse, mockFetch } from "./helpers.js";

let restore: (() => void) | undefined;
afterEach(() => {
  restore?.();
  restore = undefined;
});

function install(handler: Parameters<typeof mockFetch>[0]) {
  const mock = mockFetch(handler);
  restore = mock.restore;
  return mock.calls;
}

function callClient(signal?: AbortSignal) {
  return callExaCodeSearch({
    query: "Zod request body validation example",
    exaApiKey: "exa-key",
    tokensNum: "dynamic",
    signal,
  });
}

describe("Exa Code parsing", () => {
  it("prefers response over text and parses numeric metadata", () => {
    const parsed = parseExaCodeResponse({
      response: "From response",
      text: "From text",
      resultsCount: 15,
      requestId: "req-1",
      costDollars: { total: 0.01 },
      searchTime: 1.25,
      outputTokens: 1247,
    });

    assert.equal(parsed.response, "From response");
    assert.equal(parsed.resultsCount, 15);
    assert.equal(parsed.requestId, "req-1");
    assert.deepEqual(parsed.costDollars, { total: 0.01 });
    assert.equal(parsed.searchTime, 1.25);
    assert.equal(parsed.outputTokens, 1247);
  });

  it("falls back to text and leaves non-numeric resultsCount undefined", () => {
    assert.equal(parseExaCodeResponse({ text: "From text" }).response, "From text");
    assert.equal(parseExaCodeResponse({}).response, "");
    assert.equal(parseExaCodeResponse({ response: "a", resultsCount: "10" }).resultsCount, undefined);
  });

  it("sends the documented Context request shape", async () => {
    const calls = install([jsonResponse({ response: "Context answer", resultsCount: 10 })]);
    const attempt = await callClient();

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "https://api.exa.ai/context");
    assert.equal(calls[0]!.headers["x-api-key"], "exa-key");
    assert.deepEqual(calls[0]!.body, { query: "Zod request body validation example", tokensNum: "dynamic" });
    assert.equal(attempt.provider, "exa-code");
    assert.equal(attempt.normalized?.response, "Context answer");
    assert.equal(attempt.normalized?.resultsCount, 10);
  });

  it("treats only 2xx responses with non-empty text as usable", () => {
    const base = { requestStartedAt: "", elapsedMs: 0 };

    const usable = {
      ...base,
      provider: "exa-code" as const,
      rawResponse: { status: 200, statusText: "", headers: {}, bodyText: "" },
      normalized: parseExaCodeResponse({ response: "ok" }),
    };
    assert.equal(isUsableExaCodeSearch(usable), true);

    const empty = { ...usable, normalized: parseExaCodeResponse({ response: "  " }) };
    assert.equal(isUsableExaCodeSearch(empty), false);

    const failing = { ...usable, rawResponse: { status: 500, statusText: "", headers: {}, bodyText: "" } };
    assert.equal(isUsableExaCodeSearch(failing), false);
  });

  it("treats an explicit resultsCount of 0 as unusable even with non-empty text", () => {
    const base = { requestStartedAt: "", elapsedMs: 0 };
    const attempt = {
      ...base,
      provider: "exa-code" as const,
      rawResponse: { status: 200, statusText: "", headers: {}, bodyText: "" },
      normalized: parseExaCodeResponse({ response: "some non-empty context", resultsCount: 0 }),
    };

    assert.equal(isUsableExaCodeSearch(attempt), false);

    // Missing and non-numeric resultsCount stay compatible with non-empty text.
    assert.equal(isUsableExaCodeSearch({ ...attempt, normalized: parseExaCodeResponse({ response: "ok" }) }), true);
    assert.equal(isUsableExaCodeSearch({ ...attempt, normalized: parseExaCodeResponse({ response: "ok", resultsCount: "0" }) }), true);
  });
});
