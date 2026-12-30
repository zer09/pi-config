import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  callFirecrawlDeveloperSearch,
  isUsableFirecrawlDeveloperSearch,
  parseFirecrawlDeveloperResponse,
} from "../src/firecrawl-developer.js";
import { formatCodeSearchResult } from "../src/format.js";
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

const fullResponse = {
  success: true,
  results: [
    {
      id: "issue:owner/repo#123",
      type: "issue",
      url: "https://github.com/owner/repo/issues/123",
      title: "Optional title",
      passages: [{ text: "Matched Markdown passage." }, { text: "  " }, { text: "Second passage." }],
    },
    {
      id: "readme:owner/repo",
      type: "readme",
      url: "https://github.com/owner/repo#readme",
      passages: [],
    },
  ],
  coverage: { doc: "ok", issue: "ok", pull_request: "ok", readme: "ok" },
  reranked: true,
};

describe("Firecrawl Developer Index parsing", () => {
  it("normalizes result fields, passages, coverage, and reranking", () => {
    const normalized = parseFirecrawlDeveloperResponse(fullResponse);

    assert.equal(normalized.success, true);
    assert.equal(normalized.resultCount, 2);
    assert.deepEqual(normalized.coverage, fullResponse.coverage);
    assert.equal(normalized.reranked, true);
    assert.deepEqual(normalized.artifacts[0], {
      id: "issue:owner/repo#123",
      type: "issue",
      url: "https://github.com/owner/repo/issues/123",
      title: "Optional title",
      passages: ["Matched Markdown passage.", "Second passage."],
    });
  });

  it("tolerates absent titles and drops unusable passages", () => {
    const normalized = parseFirecrawlDeveloperResponse(fullResponse);

    assert.deepEqual(normalized.artifacts[1], {
      id: "readme:owner/repo",
      type: "readme",
      url: "https://github.com/owner/repo#readme",
      title: undefined,
      passages: [],
    });
  });

  it("drops artifacts without a usable URL and recomputes resultCount", () => {
    const normalized = parseFirecrawlDeveloperResponse({
      success: true,
      results: [
        fullResponse.results[0],
        { id: "title-only", type: "issue", title: "No URL artifact", passages: [] },
        { id: "passages-only", type: "doc", passages: [{ text: "Passage without a URL." }] },
        { id: "blank-url", type: "doc", url: "   ", passages: [{ text: "Blank URL artifact." }] },
      ],
    });

    assert.equal(normalized.artifacts.length, 1);
    assert.equal(normalized.artifacts[0].id, "issue:owner/repo#123");
    assert.equal(normalized.resultCount, 1);
  });

  it("reports zero usable results when every artifact lacks a URL", () => {
    const normalized = parseFirecrawlDeveloperResponse({
      success: true,
      results: [{ id: "title-only", type: "issue", title: "No URL artifact", passages: [{ text: "Orphan passage." }] }],
    });

    assert.equal(normalized.resultCount, 0);
    assert.equal(isUsableFirecrawlDeveloperSearch({
      provider: "firecrawl-developer",
      requestStartedAt: "",
      elapsedMs: 0,
      rawResponse: { status: 200, statusText: "", headers: {}, bodyText: "" },
      normalized,
    }), false);
  });

  it("treats success !== true and zero usable results as unusable", () => {
    const failing = parseFirecrawlDeveloperResponse({ success: false, results: fullResponse.results });
    assert.equal(failing.success, false);
    assert.equal(isUsableFirecrawlDeveloperSearch({
      provider: "firecrawl-developer",
      requestStartedAt: "",
      elapsedMs: 0,
      rawResponse: { status: 200, statusText: "", headers: {}, bodyText: "" },
      normalized: failing,
    }), false);

    const empty = parseFirecrawlDeveloperResponse({ success: true, results: [] });
    assert.equal(empty.resultCount, 0);
    assert.equal(isUsableFirecrawlDeveloperSearch({
      provider: "firecrawl-developer",
      requestStartedAt: "",
      elapsedMs: 0,
      rawResponse: { status: 200, statusText: "", headers: {}, bodyText: "" },
      normalized: empty,
    }), false);
  });

  it("sends the documented request shape and optional bearer auth", async () => {
    const calls = install([jsonResponse(fullResponse)]);
    const attempt = await callFirecrawlDeveloperSearch({
      query: "how do I configure retries",
      k: 10,
      passages: 2,
      firecrawlApiKey: "firecrawl-key",
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "https://api.firecrawl.dev/v2/search/developer");
    assert.equal(calls[0]!.headers.Authorization, "Bearer firecrawl-key");
    assert.deepEqual(calls[0]!.body, { query: "how do I configure retries", k: 10, passages: 2 });
    assert.equal("types" in calls[0]!.body, false);
    assert.equal(attempt.provider, "firecrawl-developer");
    assert.equal(attempt.normalized?.resultCount, 2);
  });

  it("omits the Authorization header when no key is configured", async () => {
    const calls = install([jsonResponse(fullResponse)]);
    await callFirecrawlDeveloperSearch({ query: "q", k: 10, passages: 2 });

    assert.equal(calls[0]!.headers.Authorization, undefined);
    assert.equal("Authorization" in calls[0]!.headers, false);
  });

  it("includes the types filter only when requested", async () => {
    const calls = install([jsonResponse(fullResponse)]);
    await callFirecrawlDeveloperSearch({ query: "q", k: 10, passages: 2, types: ["doc", "readme"] });

    assert.deepEqual(calls[0]!.body.types, ["doc", "readme"]);
  });
});

describe("Firecrawl Developer output formatting", () => {
  it("renders ranked artifacts with type, title or URL fallback, URL, and passages", () => {
    const normalized = parseFirecrawlDeveloperResponse(fullResponse);
    const output = formatCodeSearchResult("how do I configure retries", normalized);

    assert.ok(output.includes("Developer sources for: how do I configure retries"));
    assert.ok(output.includes("1. [issue] Optional title"));
    assert.ok(output.includes("   URL: https://github.com/owner/repo/issues/123"));
    assert.ok(output.includes("   - Matched Markdown passage."));
    assert.ok(output.includes("2. [readme] https://github.com/owner/repo#readme"));
  });

  it("never renders URL-less artifacts in model-visible output", () => {
    const normalized = parseFirecrawlDeveloperResponse({
      success: true,
      results: [
        fullResponse.results[0],
        { id: "title-only", type: "issue", title: "No URL artifact", passages: [{ text: "Orphan passage text." }] },
      ],
    });
    const output = formatCodeSearchResult("how do I configure retries", normalized);

    assert.ok(output.includes("URL: https://github.com/owner/repo/issues/123"));
    assert.ok(!output.includes("No URL artifact"));
    assert.ok(!output.includes("Orphan passage text."));
  });
});
