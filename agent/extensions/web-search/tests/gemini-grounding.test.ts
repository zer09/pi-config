import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { callGeminiExaGroundingAttempts, callGeminiParallelGrounding } from "../src/gemini-grounding.js";
import { configFromRaw } from "../src/config.js";
import {
  cleanGroundingBody,
  EXA_EMPTY_QUERY_MESSAGE,
  googleErrorBody,
  jsonResponse,
  mockFetch,
  testConfig,
} from "./helpers.js";
import type { ExaGroundingBudget } from "../src/types.js";

const config = testConfig();
const STANDARD_BUDGET = config.webSearch.exa.standard;
const DEEP_BUDGET = config.webSearch.exa.deep;

const GEMINI_URL = "https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-helium:generateContent";

function groundingTool(body: any): Record<string, any> {
  return body.tools[0];
}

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

function callParallel(mode: "basic" | "advanced", parallelApiKey?: string, signal?: AbortSignal) {
  return callGeminiParallelGrounding({
    query: "Does gemini-helium support Parallel grounding?",
    googleCloudApiKey: "google-key",
    parallelApiKey,
    mode,
    model: config.model,
    signal,
  });
}

function callExaAttempts(budget: ExaGroundingBudget, signal?: AbortSignal) {
  return callGeminiExaGroundingAttempts({
    query: "Does gemini-helium support Exa grounding?",
    googleCloudApiKey: "google-key",
    exaApiKey: "exa-key",
    budget,
    model: config.model,
    signal,
  });
}

describe("Gemini + Parallel grounding request shape", () => {
  it("builds parallelAiSearch with mode basic for standard depth", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    await callParallel("basic", "parallel-key");

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, GEMINI_URL);
    assert.equal(calls[0]!.headers["x-goog-api-key"], "google-key");
    assert.ok(!("generationConfig" in calls[0]!.body));
    assert.ok(!("thinkingConfig" in calls[0]!.body));
    assert.deepEqual(groundingTool(calls[0]!.body).parallelAiSearch, {
      api_key: "parallel-key",
      customConfigs: { mode: "basic" },
    });
  });

  it("builds parallelAiSearch with mode advanced for deep depth", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    await callParallel("advanced", "parallel-key");

    assert.equal(calls[0]!.url, GEMINI_URL);
    assert.ok(!("generationConfig" in calls[0]!.body));
    assert.ok(!("thinkingConfig" in calls[0]!.body));
    assert.deepEqual(groundingTool(calls[0]!.body).parallelAiSearch.customConfigs, { mode: "advanced" });
  });

  it("omits the Parallel api_key when no partner key is configured", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    await callParallel("basic", undefined);

    const parallelAiSearch = groundingTool(calls[0]!.body).parallelAiSearch;
    assert.deepEqual(parallelAiSearch, { customConfigs: { mode: "basic" } });
    assert.equal("api_key" in parallelAiSearch, false);
    assert.ok(!JSON.stringify(calls[0]!.body).includes("api_key"));
  });
});

describe("Gemini + Exa grounding request shape", () => {
  it("uses type fast with the standard budget by default", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, GEMINI_URL);
    assert.ok(!("generationConfig" in calls[0]!.body));
    assert.ok(!("thinkingConfig" in calls[0]!.body));
    assert.deepEqual(groundingTool(calls[0]!.body).exaAiSearch, {
      api_key: "exa-key",
      customConfigs: {
        type: "fast",
        numResults: 5,
        contents: { highlights: { maxCharacters: 2000 } },
      },
    });
  });

  it("uses the larger deep budget for deep depth", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    await callExaAttempts(DEEP_BUDGET);

    assert.equal(calls[0]!.url, GEMINI_URL);
    assert.ok(!("generationConfig" in calls[0]!.body));
    assert.ok(!("thinkingConfig" in calls[0]!.body));
    const customConfigs = groundingTool(calls[0]!.body).exaAiSearch.customConfigs;
    assert.equal(customConfigs.type, "fast");
    assert.equal(customConfigs.numResults, 10);
    assert.equal(customConfigs.contents.highlights.maxCharacters, 4000);
  });

  for (const type of ["auto", "fast"]) {
    it(`sends only fast for configured type ${JSON.stringify(type)} at both depths`, async () => {
      const configured = configFromRaw({
        webSearch: {
          exaGrounding: {
            standard: { type, numResults: 3, maxHighlightCharacters: 900 },
            deep: { type, numResults: 20, maxHighlightCharacters: 8000 },
          },
        },
      });
      const calls = install([jsonResponse(cleanGroundingBody()), jsonResponse(cleanGroundingBody())]);
      await callExaAttempts(configured.webSearch.exa.standard);
      await callExaAttempts(configured.webSearch.exa.deep);

      assert.equal(calls.length, 2);
      for (const call of calls) {
        assert.equal(call.url, GEMINI_URL);
        assert.ok(!("generationConfig" in call.body));
        assert.ok(!("thinkingConfig" in call.body));
      }
      assert.deepEqual(groundingTool(calls[0]!.body).exaAiSearch.customConfigs, {
        type: "fast",
        numResults: 3,
        contents: { highlights: { maxCharacters: 900 } },
      });
      assert.deepEqual(groundingTool(calls[1]!.body).exaAiSearch.customConfigs, {
        type: "fast",
        numResults: 20,
        contents: { highlights: { maxCharacters: 8000 } },
      });
    });
  }
});

describe("Exa empty-query retry orchestration", () => {
  it("makes one call when the first attempt succeeds", async () => {
    const calls = install([jsonResponse(cleanGroundingBody())]);
    const attempts = await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0]!.normalized?.cleanSuccess, true);
    assert.equal(attempts[0]!.normalized?.modelVersion, "gemini-3.5-flash");
    assert.equal(attempts[0]!.provider, "gemini-exa-grounding");
    assert.equal(attempts[0]!.partner, "exa");
  });

  it("retries once after the empty-query failure and keeps both attempts", async () => {
    const calls = install([
      jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400),
      jsonResponse(cleanGroundingBody()),
    ]);
    const attempts = await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 2);
    assert.equal(attempts.length, 2);
    assert.equal(attempts[0]!.rawResponse?.status, 400);
    assert.equal(attempts[1]!.rawResponse?.status, 200);
    assert.equal(attempts[1]!.normalized?.cleanSuccess, true);
  });

  it("stops after two attempts when both fail with the empty-query error", async () => {
    const calls = install([
      jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400),
      jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400),
    ]);
    const attempts = await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 2);
    assert.equal(attempts.length, 2);
    assert.equal(attempts[1]!.rawResponse?.status, 400);
  });

  it("does not retry an unrelated HTTP 400", async () => {
    const calls = install([jsonResponse(googleErrorBody("Invalid JSON payload received."), 400)]);
    const attempts = await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 1);
  });

  it("does not retry HTTP 429", async () => {
    const calls = install([jsonResponse(googleErrorBody("Quota exceeded for query requests.", 429, "RESOURCE_EXHAUSTED"), 429)]);
    const attempts = await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 1);
  });

  it("does not retry when the signal is aborted during the first attempt", async () => {
    const controller = new AbortController();
    const calls = install([jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400)]);
    const promise = callExaAttempts(STANDARD_BUDGET, controller.signal);
    controller.abort();
    const attempts = await promise;

    assert.equal(calls.length, 1);
    assert.equal(attempts.length, 1);
  });

  it("retries with the same URL and request body", async () => {
    const calls = install([
      jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400),
      jsonResponse(cleanGroundingBody()),
    ]);
    await callExaAttempts(STANDARD_BUDGET);

    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, calls[0]!.url);
    assert.deepEqual(calls[1]!.body, calls[0]!.body);
    assert.equal(calls[0]!.url, GEMINI_URL);
  });
});
