import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  CodeSearchAttempt,
  GroundingAttempt,
  NormalizedCodeSearchResult,
  NormalizedGeminiGroundingResponse,
  NormalizedFirecrawlDeveloperSearch,
  RawHttpRequest,
  RawHttpResponse,
  StoredSearchResponse,
} from "../src/types.js";

const { buildStoredRecord, buildStoredCodeSearchRecord, detailsForSearch, detailsForCodeSearch } = await import("../src/tools.js");
const { expectNoSecretFragments } = await import("./helpers.js");

const EXA_EMPTY_QUERY_MESSAGE =
  'Exa AI API returned bad request error. Please check your request. {"requestId":"abc","error":"Invalid request body | Validation error: Too small: expected string to have >=1 characters at \\"query\\"","tag":"INVALID_REQUEST_BODY"}';

const cleanNormalized: NormalizedGeminiGroundingResponse = {
  answer: "Grounded answer.",
  finishReason: "STOP",
  cleanSuccess: true,
  sources: [
    { groundingId: 0, title: "Docs", url: "https://example.com/docs" },
    { groundingId: 1, title: "Blog", url: "https://example.com/blog" },
  ],
  supports: [{ text: "Grounded answer.", groundingChunkIndices: [0] }],
  webSearchQueries: ["parallel grounding", "gemini 3.5 flash"],
  googleResponseId: "google-response-1",
};

function rawRequest(label: string): RawHttpRequest {
  return {
    method: "POST",
    url: "https://example.invalid/generateContent",
    headers: { "x-goog-api-key": "test-only-google-key" },
    body: { attempt: label },
  };
}

function rawResponse(status: number, bodyJson?: unknown): RawHttpResponse {
  return { status, statusText: "", headers: {}, bodyText: JSON.stringify(bodyJson ?? {}), bodyJson };
}

function groundingAttempt(
  partner: "parallel" | "exa",
  response: RawHttpResponse,
  normalized?: NormalizedGeminiGroundingResponse,
): GroundingAttempt {
  return {
    provider: partner === "parallel" ? "gemini-parallel-grounding" : "gemini-exa-grounding",
    partner,
    model: "gemini-3.5-flash",
    requestStartedAt: "2026-07-30T00:00:00.000Z",
    elapsedMs: 1200,
    rawResponse: response,
    normalized,
  };
}

function emptyQueryAttempt(): GroundingAttempt {
  return groundingAttempt(
    "exa",
    rawResponse(400, { error: { code: 400, message: EXA_EMPTY_QUERY_MESSAGE, status: "INVALID_ARGUMENT" } }),
  );
}

function cleanParallelAttempt(): GroundingAttempt {
  return groundingAttempt("parallel", rawResponse(200, {}), cleanNormalized);
}

function cleanExaAttempt(): GroundingAttempt {
  return groundingAttempt("exa", rawResponse(200, {}), cleanNormalized);
}

function firecrawlAttempt(normalized: NormalizedFirecrawlDeveloperSearch): CodeSearchAttempt {
  return {
    provider: "firecrawl-developer",
    requestStartedAt: "2026-07-30T00:00:00.000Z",
    elapsedMs: 900,
    rawResponse: rawResponse(200, {}),
    normalized,
  };
}

function exaCodeAttempt(resultsCount?: number): CodeSearchAttempt {
  return {
    provider: "exa-code",
    requestStartedAt: "2026-07-30T00:00:01.000Z",
    elapsedMs: 800,
    rawResponse: rawResponse(200, {}),
    normalized: { response: "code context", resultsCount, requestId: "req-1" },
  };
}

const common = { responseId: "wse_test_0123456789abcdef", now: 1_000, ttlMs: 60_000, query: "q", secrets: [] };

describe("stored web_search record construction", () => {
  it("omits attempt history for an ordinary single attempt and mirrors legacy fields", () => {
    const parallel = cleanParallelAttempt();
    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [parallel],
      exaAttempts: [],
      selected: parallel,
    });

    assert.equal(built.schemaVersion, 3);
    assert.equal(built.tool, "web_search");
    assert.equal(built.depth, "standard");
    assert.equal(built.selectedProvider, "gemini-parallel-grounding");
    assert.equal(built.selectedResult.provider, "gemini-parallel-grounding");
    assert.equal(built.attempts.length, 1);
    assert.equal(built.primaryAttempts, undefined);
    assert.ok(!("primaryAttempts" in JSON.parse(JSON.stringify(built))));
    assert.equal(built.provider, "gemini-parallel-grounding");
    assert.equal(built.normalized?.cleanSuccess, true);
    assert.equal(built.googleResponseId, "google-response-1");
    assert.equal(detailsForSearch(built).attemptCount, 1);
  });

  it("stores Parallel and Exa attempts chronologically", () => {
    const parallel = { ...cleanParallelAttempt(), normalized: undefined, rawResponse: rawResponse(503, { error: { message: "upstream" } }) };
    const first = { ...emptyQueryAttempt(), rawRequest: rawRequest("first") };
    const final = { ...cleanExaAttempt(), rawRequest: rawRequest("final") };
    const built = buildStoredRecord({
      ...common,
      depth: "deep",
      parallelAttempts: [parallel],
      exaAttempts: [first, final],
      selected: final,
    });

    assert.deepEqual(built.attempts.map((attempt) => attempt.provider), [
      "gemini-parallel-grounding",
      "gemini-exa-grounding",
      "gemini-exa-grounding",
    ]);
    // Storage normalization applies to every stored attempt: the duplicate
    // parsed bodyJson copy is dropped and the request body is stored as a
    // bounded serialized string.
    assert.deepEqual(built.attempts.map((attempt) => attempt.rawResponse?.bodyJson), [undefined, undefined, undefined]);
    assert.deepEqual(built.attempts.map((attempt) => attempt.rawRequest?.body), [
      undefined,
      JSON.stringify({ attempt: "first" }),
      JSON.stringify({ attempt: "final" }),
    ]);
    // Legacy mirrors all derive from the same bounded attempts.
    assert.equal(built.fallback, built.attempts[2]);
    assert.equal(built.request, built.attempts[2]!.rawRequest);
    assert.equal(built.response, built.attempts[2]!.rawResponse);
    assert.equal(built.response?.status, 200);
    // The top-level normalized references the bounded selected attempt's
    // normalized copy, never an unbounded duplicate of the raw value.
    assert.equal(built.normalized, built.attempts[2]!.normalized);
    assert.notEqual(built.normalized, final.normalized);
    assert.equal(built.normalized?.sourcesTotal, 2);
    assert.equal(detailsForSearch(built).attemptCount, 3);
  });
});

describe("web_search details contract", () => {
  it("reports the Parallel provider for a clean primary", () => {
    const parallel = cleanParallelAttempt();
    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [parallel],
      exaAttempts: [],
      selected: parallel,
    });
    const details = detailsForSearch(built);

    assert.equal(details.answerProvider, "gemini-parallel-grounding");
    assert.equal(details.depth, "standard");
    assert.equal(details.attemptCount, 1);
    assert.equal(details.sourceCount, 2);
    assert.equal(details.supportCount, 1);
    assert.equal(details.queryCount, 2);
    assert.equal(details.primaryFirstFailureCode, null);
    assert.equal(details.primaryFinalFailureCode, null);
    assert.equal(details.primaryStatus, 200);
    assert.equal(details.fallbackUsed, false);
    assert.equal(details.fallbackFrom, null);
  });

  it("reports the Exa fallback answer with its own grounding counts", () => {
    const parallel = groundingAttempt("parallel", rawResponse(429, { error: { message: "quota" } }));
    const exa = cleanExaAttempt();
    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [parallel],
      exaAttempts: [exa],
      selected: exa,
    });
    const details = detailsForSearch(built);

    assert.equal(details.answerProvider, "gemini-exa-grounding");
    assert.equal(details.fallbackUsed, true);
    assert.equal(details.fallbackFrom, "parallel");
    assert.ok(details.fallbackReason.includes("Gemini+Parallel returned HTTP 429"));
    assert.equal(details.sourceCount, 2);
    assert.deepEqual(details.attemptProviders, ["gemini-parallel-grounding", "gemini-exa-grounding"]);
  });

  it("suppresses grounding counts and provider labels when both partners fail", () => {
    const parallel = groundingAttempt("parallel", rawResponse(500, { error: { message: "boom" } }));
    const built = buildStoredRecord({
      ...common,
      depth: "deep",
      parallelAttempts: [parallel],
      exaAttempts: [emptyQueryAttempt()],
      selected: undefined,
    });
    const details = detailsForSearch(built);

    assert.equal(details.answerProvider, null);
    assert.equal(details.selectedProvider, "none");
    assert.equal(details.sourceCount, null);
    assert.equal(details.supportCount, null);
    assert.equal(details.queryCount, null);
    assert.equal(details.primaryStatus, 500);
    assert.equal(details.primaryFirstFailureCode, null);
    assert.equal(details.primaryFinalFailureCode, null);
  });

  it("tolerates legacy records without schema, attempts, or depth fields", () => {
    const legacy = {
      responseId: "wse_legacy_0123456789abcdef",
      createdAt: 0,
      expiresAt: Number.MAX_SAFE_INTEGER,
      provider: "gemini-exa-grounding",
      model: "gemini-3.5-flash",
      query: "legacy query",
      primary: cleanExaAttempt(),
      normalized: cleanNormalized,
      fallback: null,
      googleResponseId: "google-response-1",
    } as unknown as StoredSearchResponse;

    const details = detailsForSearch(legacy);

    assert.equal(details.attemptCount, 1);
    assert.equal(details.depth, "standard");
    assert.equal(details.answerProvider, "gemini-exa-grounding");
    assert.equal(details.sourceCount, 2);
  });
});

describe("web_code_search stored record and details", () => {
  const codeCommon = { ...common, focus: "developer_sources" as const };

  it("records the schema version, focus, selected provider, and attempts", () => {
    const primary = firecrawlAttempt({ success: true, artifacts: [], resultCount: 0 });
    const fallback = exaCodeAttempt(15);
    const built = buildStoredCodeSearchRecord({
      ...codeCommon,
      attempts: [primary, fallback],
      selected: fallback,
      degraded: true,
    });

    assert.equal(built.schemaVersion, 2);
    assert.equal(built.tool, "web_code_search");
    assert.equal(built.focus, "developer_sources");
    assert.equal(built.selectedProvider, "exa-code");
    assert.equal(built.degraded, true);

    const details = detailsForCodeSearch(built);
    assert.equal(details.answerProvider, "exa-code");
    assert.equal(details.fallbackUsed, true);
    assert.equal(details.fallbackFrom, "firecrawl-developer");
    assert.equal(details.degraded, true);
    assert.equal(details.resultCount, 15);
    assert.equal(details.requestId, "req-1");
  });

  it("reports coverage and reranked for a selected Firecrawl result", () => {
    const primary = firecrawlAttempt({
      success: true,
      artifacts: [{ id: "doc:a", type: "doc", url: "https://a", passages: ["p"] }],
      coverage: { doc: "ok" },
      reranked: true,
      resultCount: 1,
    });
    const built = buildStoredCodeSearchRecord({
      ...codeCommon,
      attempts: [primary],
      selected: primary,
      degraded: false,
    });

    const details = detailsForCodeSearch(built);
    assert.equal(details.fallbackUsed, false);
    assert.equal(details.resultCount, 1);
    assert.deepEqual(details.coverage, { doc: "ok" });
    assert.equal(details.reranked, true);
  });

  it("reports a null provider and zero fallback when nothing succeeded", () => {
    const built = buildStoredCodeSearchRecord({
      ...codeCommon,
      attempts: [firecrawlAttempt({ success: false, artifacts: [], resultCount: 0 })],
      selected: undefined,
      degraded: false,
    });

    const details = detailsForCodeSearch(built);
    assert.equal(details.answerProvider, null);
    assert.equal(details.fallbackUsed, false);
    assert.equal(details.resultCount, null);
  });
});

describe("stored-record storage normalization bounds", () => {
  const secret = "wse-builder-secret-" + "k".repeat(40);
  const secrets = [{ label: "WSE_TEST_GOOGLE_KEY", value: secret }];
  const redacted = "[REDACTED_WSE_TEST_GOOGLE_KEY]";
  const codeCommon = { ...common, focus: "developer_sources" as const };

  function boundaryGroundingAttempt(): GroundingAttempt {
    return {
      provider: "gemini-parallel-grounding",
      partner: "parallel",
      model: "gemini-3.5-flash",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      normalized: cleanNormalized,
      rawRequest: {
        method: "POST",
        url: "https://example.invalid/generateContent",
        headers: { "x-goog-api-key": secret, "x-long": "h".repeat(470) + secret },
        body: { tools: [{ parallelAiSearch: { api_key: secret, padding: "p".repeat(25_000) } }] },
      },
      rawResponse: {
        status: 503,
        statusText: "s".repeat(470) + secret,
        headers: { "x-long": "h".repeat(470) + secret },
        bodyText: "b".repeat(19_900) + secret,
        bodyJson: { nested: secret },
      },
      error: "e".repeat(470) + secret,
    };
  }

  function boundaryCodeSearchAttempt(): CodeSearchAttempt {
    return {
      provider: "firecrawl-developer",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      rawRequest: {
        method: "POST",
        url: "https://api.firecrawl.dev/v2/search/developer",
        headers: { Authorization: `Bearer ${secret}` },
        body: { query: "q", k: 10, passages: 2 },
      },
      rawResponse: {
        status: 500,
        statusText: "s".repeat(470) + secret,
        headers: { "x-long": "h".repeat(470) + secret },
        bodyText: "b".repeat(19_900) + secret,
        bodyJson: { nested: secret },
      },
      error: "e".repeat(470) + secret,
    };
  }

  it("bounds web_search attempts and every legacy mirror with redaction before truncation", () => {
    const attempt = boundaryGroundingAttempt();
    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
      secrets,
    });

    const stored = built.attempts[0]!;
    assert.ok(stored.error!.length <= 500);
    assert.ok(stored.error.includes(redacted));
    assert.ok(stored.rawResponse!.statusText.length <= 500);
    assert.ok(stored.rawResponse!.statusText.includes(redacted));
    assert.ok(stored.rawResponse!.headers["x-long"]!.length <= 500);
    assert.ok(stored.rawResponse!.headers["x-long"].includes(redacted));
    assert.ok(stored.rawResponse!.bodyText!.length <= 20_000);
    assert.ok(stored.rawResponse!.bodyText.includes(redacted));
    assert.equal(stored.rawResponse!.bodyJson, undefined);
    assert.equal(stored.rawRequest!.headers["x-goog-api-key"], redacted);
    assert.ok(stored.rawRequest!.headers["x-long"]!.length <= 500);
    // The serialized request body is capped at 20 000 characters with the
    // deterministic marker; the nested secret was replaced before bounding so
    // even the truncated copy carries only the redaction label.
    assert.equal(typeof stored.rawRequest!.body, "string");
    assert.equal(stored.rawRequest!.body!.length, 20_000);
    assert.equal(stored.rawRequest!.body!.endsWith("[truncated at 20000 characters]"), true);
    assert.ok(stored.rawRequest!.body.includes(redacted));
    assert.ok(!JSON.stringify(built).includes(secret));
    expectNoSecretFragments(JSON.stringify(built), secret);
    // Every legacy mirror derives from the same bounded attempt.
    assert.equal(built.primary, stored);
    assert.equal(built.request, stored.rawRequest);
    assert.equal(built.response, stored.rawResponse);
    assert.equal(built.selectedProvider, "gemini-parallel-grounding");
  });

  it("bounds web_code_search attempts with redaction before truncation", () => {
    const attempt = boundaryCodeSearchAttempt();
    const built = buildStoredCodeSearchRecord({
      ...codeCommon,
      attempts: [attempt],
      selected: attempt,
      degraded: false,
      secrets,
    });

    const stored = built.attempts[0]!;
    assert.ok(stored.error!.length <= 500);
    assert.ok(stored.error.includes(redacted));
    assert.ok(stored.rawResponse!.statusText.length <= 500);
    assert.ok(stored.rawResponse!.statusText.includes(redacted));
    assert.ok(stored.rawResponse!.headers["x-long"]!.length <= 500);
    assert.ok(stored.rawResponse!.headers["x-long"].includes(redacted));
    assert.ok(stored.rawResponse!.bodyText!.length <= 20_000);
    assert.ok(stored.rawResponse!.bodyText.includes(redacted));
    assert.equal(stored.rawResponse!.bodyJson, undefined);
    assert.equal(stored.rawRequest!.headers.Authorization, `Bearer ${redacted}`);
    assert.equal(typeof stored.rawRequest!.body, "string");
    assert.deepEqual(JSON.parse(stored.rawRequest!.body as string), { query: "q", k: 10, passages: 2 });
    assert.ok(!JSON.stringify(built).includes(secret));
    expectNoSecretFragments(JSON.stringify(built), secret);
    assert.equal(built.selectedProvider, "firecrawl-developer");
  });
});

describe("arbitrary diagnostic metadata hardening", () => {
  const omission = { diagnosticPreview: "[unserializable diagnostic value omitted]", diagnosticPreviewTruncated: false };

  it("replaces a deeply nested JSON-parsed usage value with the exact omission marker", () => {
    // JSON.parse builds nesting far deeper than any recursive walker can
    // survive, proving a provider response body can carry this shape.
    const deep = JSON.parse('{"a":'.repeat(50_000) + "1" + "}".repeat(50_000));
    const normalized = { ...cleanNormalized, usage: deep };
    const attempt = groundingAttempt("parallel", rawResponse(200, {}), normalized);

    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
      secrets: [],
    });

    assert.deepEqual(built.attempts[0]!.normalized!.usage, omission);
    // The usable outcome survives; only the pathological metadata is omitted.
    assert.equal(built.attempts[0]!.normalized!.answer, "Grounded answer.");
    assert.equal(built.normalized!.answer, "Grounded answer.");
  });

  it("replaces a cyclic injected usage value with the exact omission marker without throwing", () => {
    const cyclic: Record<string, unknown> = { promptTokenCount: 1 };
    cyclic.self = cyclic;
    const normalized = { ...cleanNormalized, usage: cyclic };
    const attempt = groundingAttempt("parallel", rawResponse(200, {}), normalized);

    const built = buildStoredRecord({
      ...common,
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
      secrets: [],
    });

    assert.deepEqual(built.attempts[0]!.normalized!.usage, omission);
    assert.equal(built.attempts[0]!.normalized!.answer, "Grounded answer.");
    // Ordinary small metadata keeps its shape on the same record.
    assert.equal(built.attempts[0]!.normalized!.googleResponseId, "google-response-1");
  });

  it("keeps code-search coverage hardening so a pathological value cannot mask a usable outcome", () => {
    const cyclic: Record<string, unknown> = { blocked: true };
    cyclic.cycle = cyclic;
    const normalized: NormalizedFirecrawlDeveloperSearch = {
      success: true,
      artifacts: [{ id: "a1", type: "doc", url: "https://example.com/a", title: "Usable", passages: ["passage"] }],
      coverage: cyclic,
      resultCount: 1,
    };
    const attempt = firecrawlAttempt(normalized);

    const built = buildStoredCodeSearchRecord({
      ...common,
      focus: "developer_sources",
      attempts: [attempt],
      selected: attempt,
      degraded: false,
      secrets: [],
    });

    assert.deepEqual(built.attempts[0]!.normalized!.coverage, omission);
    const stored = built.attempts[0]!.normalized as NormalizedFirecrawlDeveloperSearch;
    assert.equal(stored.artifacts[0]!.title, "Usable");
    assert.deepEqual(stored.artifacts[0]!.passages, ["passage"]);
    assert.equal(built.selectedProvider, "firecrawl-developer");
  });
});

describe("stored normalized grounding bounds", () => {
  const secret = "wse-normalized-secret-" + "n".repeat(40);
  const secrets = [{ label: "WSE_TEST_GOOGLE_KEY", value: secret }];
  const common = { responseId: "wse_norm_0123456789abcdef", now: 1_000, ttlMs: 60_000, secrets };

  function oversizedGroundingAttempt(): GroundingAttempt {
    return {
      provider: "gemini-parallel-grounding",
      partner: "parallel",
      model: "gemini-3.5-flash",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      rawRequest: {
        method: "POST",
        // Oversized provider request URL: stored through the URL bound.
        url: "https://example.invalid/" + "u".repeat(700),
        headers: {},
        body: { query: "q" },
      },
      rawResponse: rawResponse(200, {}),
      normalized: {
        answer: "a".repeat(30_000) + secret,
        finishReason: "STOP",
        cleanSuccess: true,
        sources: Array.from({ length: 40 }, (_, i) => ({
          groundingId: i,
          title: "t".repeat(600),
          url: `https://example.com/s/${i}/` + "p".repeat(600),
          domain: "d".repeat(600),
        })),
        supports: Array.from({ length: 40 }, (_, i) => ({
          text: "x".repeat(600),
          groundingChunkIndices: Array.from({ length: 40 }, (_, j) => i + j),
        })),
        webSearchQueries: Array.from({ length: 40 }, () => "w".repeat(600)),
        usage: { promptTokenCount: 5, nested: { blob: "z".repeat(30_000) + secret } },
        googleResponseId: "g".repeat(600),
        modelVersion: "m".repeat(600),
        promptBlockReason: undefined,
      },
    };
  }

  it("bounds every normalized grounding field with caps and total/omitted counters", () => {
    const attempt = oversizedGroundingAttempt();
    const built = buildStoredRecord({
      ...common,
      query: "q",
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
    });

    const stored = built.attempts[0]!.normalized!;
    assert.equal(stored.answer.length, 20_000);
    assert.equal(stored.answer.endsWith("[truncated at 20000 characters]"), true);
    assert.equal(stored.sources.length, 25);
    assert.equal(stored.sourcesTotal, 40);
    assert.equal(stored.sourcesOmitted, 15);
    assert.ok(stored.sources[0]!.title!.length <= 500);
    assert.ok(stored.sources[0]!.url!.length <= 500);
    assert.match(stored.sources[0]!.url, /\[\+sha256:[0-9a-f]{12}\]$/);
    assert.ok(stored.sources[0]!.domain!.length <= 500);
    assert.equal(stored.supports.length, 25);
    assert.equal(stored.supportsTotal, 40);
    assert.equal(stored.supportsOmitted, 15);
    assert.equal(stored.supports[0]!.groundingChunkIndices.length, 25);
    assert.equal(stored.supports[0]!.chunkIndicesTotal, 40);
    assert.equal(stored.supports[0]!.chunkIndicesOmitted, 15);
    assert.ok(stored.supports[0]!.text.length <= 500);
    assert.equal(stored.webSearchQueries.length, 25);
    assert.equal(stored.webSearchQueriesTotal, 40);
    assert.equal(stored.webSearchQueriesOmitted, 15);
    assert.ok(stored.webSearchQueries[0]!.length <= 500);
    assert.ok(stored.googleResponseId!.length <= 500);
    assert.ok(stored.modelVersion!.length <= 500);
    // Oversized arbitrary usage becomes the explicit bounded preview wrapper.
    const usage = stored.usage as Record<string, unknown>;
    assert.equal(typeof usage.diagnosticPreview, "string");
    assert.equal((usage.diagnosticPreview as string).length, 20_000);
    assert.equal(usage.diagnosticPreviewTruncated, true);
    // The bounded request URL keeps the digest suffix.
    assert.equal(built.attempts[0]!.rawRequest!.url.length, 500);
    assert.match(built.attempts[0]!.rawRequest!.url, /\[\+sha256:[0-9a-f]{12}\]$/);
    // The raw oversized values never survive anywhere in the record.
    const serialized = JSON.stringify(built);
    assert.ok(!serialized.includes(secret));
    assert.ok(!serialized.includes("a".repeat(21_000)));
  });

  it("keeps ordinary small usage and small collections in their normal shape", () => {
    const attempt: GroundingAttempt = {
      ...oversizedGroundingAttempt(),
      normalized: {
        answer: "short answer",
        finishReason: "STOP",
        cleanSuccess: true,
        sources: [{ groundingId: 0, title: "Docs", url: "https://example.com/docs" }],
        supports: [{ text: "support", groundingChunkIndices: [0] }],
        webSearchQueries: ["q"],
        usage: { promptTokenCount: 3, candidatesTokenCount: 4, totalTokenCount: 7 },
        googleResponseId: "resp-1",
        modelVersion: "gemini-3.5-flash",
      },
    };
    const built = buildStoredRecord({
      ...common,
      query: "q",
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
    });

    const stored = built.attempts[0]!.normalized!;
    assert.deepEqual(stored.usage, { promptTokenCount: 3, candidatesTokenCount: 4, totalTokenCount: 7 });
    assert.deepEqual(stored.sources, [{ groundingId: 0, title: "Docs", url: "https://example.com/docs", domain: undefined }]);
    assert.equal(stored.answer, "short answer");
  });

  it("bounds the stored main-record query at 2000 characters with redaction before truncation", () => {
    const attempt = oversizedGroundingAttempt();
    // The secret crosses the 2000-character cutoff of the stored query.
    const query = "a".repeat(1_900) + secret + "b".repeat(600);
    const built = buildStoredRecord({
      ...common,
      query,
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [],
      selected: attempt,
    });

    assert.equal(built.query.length, 2_000);
    assert.equal(built.query.endsWith("[truncated at 2000 characters]"), true);
    assert.ok(built.query.includes("[REDACTED_WSE_TEST_GOOGLE_KEY]"));
    assert.ok(!built.query.includes(secret));
    expectNoSecretFragments(JSON.stringify(built), secret);
  });

  it("derives a bounded fallbackReason in details from the bounded stored attempt", () => {
    const attempt: GroundingAttempt = {
      provider: "gemini-parallel-grounding",
      partner: "parallel",
      model: "gemini-3.5-flash",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      // Transport error text is provider-controlled and oversized.
      error: "e".repeat(5_000) + secret,
    };
    const fallback: GroundingAttempt = {
      provider: "gemini-exa-grounding",
      partner: "exa",
      model: "gemini-3.5-flash",
      requestStartedAt: "2026-07-30T00:00:01.000Z",
      elapsedMs: 10,
      rawResponse: rawResponse(200, {}),
      normalized: cleanNormalized,
    };
    const built = buildStoredRecord({
      ...common,
      query: "q",
      depth: "standard",
      parallelAttempts: [attempt],
      exaAttempts: [fallback],
      selected: fallback,
    });

    const details = detailsForSearch(built);
    assert.equal(details.fallbackUsed, true);
    assert.equal(typeof details.fallbackReason, "string");
    // The embedded error comes from the bounded stored attempt: bounded and
    // redacted, while raw provider errors stay absent from details.
    assert.ok((details.fallbackReason as string).length <= 800);
    assert.ok(!details.fallbackReason.includes(secret));
    expectNoSecretFragments(details.fallbackReason as string, secret);
  });
});

describe("stored normalized code-search bounds", () => {
  const secret = "wse-code-norm-secret-" + "c".repeat(40);
  const secrets = [{ label: "WSE_TEST_FIRECRAWL_KEY", value: secret }];
  const common = { responseId: "wse_code_norm_01234567", now: 1_000, ttlMs: 60_000, query: "q", focus: "developer_sources" as const, secrets };

  it("caps Firecrawl artifacts and passages with counters and bounds every field", () => {
    const attempt: CodeSearchAttempt = {
      provider: "firecrawl-developer",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      rawResponse: rawResponse(200, {}),
      normalized: {
        success: true,
        artifacts: Array.from({ length: 40 }, (_, i) => ({
          id: "i".repeat(600),
          type: "doc",
          url: `https://example.com/a/${i}/` + "u".repeat(600),
          title: "t".repeat(600),
          passages: Array.from({ length: 40 }, () => "p".repeat(600) + secret),
        })),
        coverage: { doc: "ok", note: "n".repeat(30) },
        reranked: true,
        resultCount: 40,
      },
    };
    const built = buildStoredCodeSearchRecord({
      ...common,
      attempts: [attempt],
      selected: attempt,
      degraded: false,
    });

    const stored = built.attempts[0]!.normalized! as NormalizedFirecrawlDeveloperSearch;
    assert.equal(stored.artifacts.length, 25);
    assert.equal(stored.artifactsTotal, 40);
    assert.equal(stored.artifactsOmitted, 15);
    const artifact = stored.artifacts[0]!;
    assert.equal(artifact.passages.length, 25);
    assert.equal(artifact.passagesTotal, 40);
    assert.equal(artifact.passagesOmitted, 15);
    assert.ok(artifact.passages[0]!.length <= 500);
    assert.ok(artifact.id!.length <= 500);
    assert.ok(artifact.title!.length <= 500);
    assert.ok(artifact.url!.length <= 500);
    assert.match(artifact.url, /\[\+sha256:[0-9a-f]{12}\]$/);
    // Ordinary small coverage keeps its normal shape.
    assert.deepEqual(stored.coverage, { doc: "ok", note: "n".repeat(30) });
    assert.equal(stored.reranked, true);
    const serialized = JSON.stringify(built);
    assert.ok(!serialized.includes(secret));
    expectNoSecretFragments(serialized, secret);
  });

  it("wraps oversized coverage in an explicit bounded preview and keeps small cost fields", () => {
    const oversizedCoverage = { blob: "x".repeat(2_000) };
    const firecrawl: CodeSearchAttempt = {
      provider: "firecrawl-developer",
      requestStartedAt: "2026-07-30T00:00:00.000Z",
      elapsedMs: 10,
      rawResponse: rawResponse(200, {}),
      normalized: {
        success: true,
        artifacts: [],
        coverage: oversizedCoverage,
        resultCount: 0,
      },
    };
    const exa: CodeSearchAttempt = {
      provider: "exa-code",
      requestStartedAt: "2026-07-30T00:00:01.000Z",
      elapsedMs: 10,
      rawResponse: rawResponse(200, {}),
      normalized: {
        response: "r".repeat(30_000),
        resultsCount: 12,
        requestId: "q".repeat(600),
        costDollars: 0.0123,
        searchTime: 0.5,
        outputTokens: 4_000,
      },
    };
    const built = buildStoredCodeSearchRecord({
      ...common,
      attempts: [firecrawl, exa],
      selected: exa,
      degraded: true,
    });

    const firecrawlStored = built.attempts[0]!.normalized! as NormalizedFirecrawlDeveloperSearch;
    const coverage = firecrawlStored.coverage as Record<string, unknown>;
    assert.equal(typeof coverage.diagnosticPreview, "string");
    assert.ok((coverage.diagnosticPreview as string).length <= 500);
    assert.equal(coverage.diagnosticPreviewTruncated, true);

    const exaStored = built.attempts[1]!.normalized as Extract<NormalizedCodeSearchResult, { response: string }>;
    assert.equal(exaStored.response.length, 20_000);
    assert.equal(exaStored.response.endsWith("[truncated at 20000 characters]"), true);
    assert.ok(exaStored.requestId!.length <= 500);
    // Ordinary numeric cost fields keep their shape.
    assert.equal(exaStored.costDollars, 0.0123);
    assert.equal(exaStored.searchTime, 0.5);
    assert.equal(exaStored.outputTokens, 4_000);
  });
});
