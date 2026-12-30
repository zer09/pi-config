/**
 * Deterministic tests for the fetch_contents diagnostic-record system and the
 * shared preflight diagnostic records. All HTTP calls are stubbed, caches use
 * temporary directories, and environment variables use test-only names.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ToolResult } from "../src/types.js";

const {
  executeFetchContents,
  executeWebSearch,
  executeWebCodeSearch,
  createToolRegistrations,
} = await import("../src/tools.js");
const { readStoredToolRecord, readStoredResponse, responsePath } = await import("../src/storage.js");
const {
  boundUrlForStorage,
  buildStoredFetchContentsRecord,
  DIAGNOSTIC_MAX_ATTEMPT_URLS,
  DIAGNOSTIC_MAX_BODY_CHARS,
  DIAGNOSTIC_MAX_FETCH_ATTEMPTS,
  DIAGNOSTIC_MAX_FETCH_RESULTS,
  DIAGNOSTIC_MAX_PER_URL_ENTRIES,
  DIAGNOSTIC_MAX_STRING_CHARS,
  DIAGNOSTIC_MAX_URL_CHARS,
  preflightSettingsFrom,
  writePreflightDiagnostic,
} = await import("../src/diagnostics.js");
const { DEFAULT_CONFIG, ONE_MONTH_MS, setConfigLoaderForTests } = await import("../src/config.js");
const { normalizeUrl } = await import("../src/url.js");
const { createWebSearchResultRenderer } = await import("../src/render.js");
const {
  clearTestEnv,
  cleanGroundingBody,
  expectNoSecretFragments,
  jsonResponse,
  mockFetch,
  setTestEnv,
  TEST_ENV_NAMES,
  TEST_KEYS,
  testConfig,
} = await import("./helpers.js");

const FIRECRAWL_SCRAPE_URL = "https://api.firecrawl.dev/v2/scrape";
const EXA_CONTENTS_URL = "https://api.exa.ai/contents";
const TEST_TTL_MS = 60_000;

function scrapeSuccess(markdown = "# Title\n\nBody text.", url = "https://example.com/a"): unknown {
  return {
    success: true,
    data: { markdown, metadata: { title: "Page Title", sourceURL: url, statusCode: 200 } },
  };
}

function exaContentsSuccess(urls: string[]): unknown {
  return {
    results: urls.map((url) => ({ url, title: "Exa Title", text: "Exa markdown body." })),
    statuses: urls.map((url) => ({ id: url, status: "success" })),
  };
}

let cacheDir: string;
let restore: (() => void) | undefined;

beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), "wse-fetch-diag-"));
  setTestEnv({
    [TEST_ENV_NAMES.googleCloudApiKeyEnv]: TEST_KEYS.google,
    [TEST_ENV_NAMES.parallelApiKeyEnv]: TEST_KEYS.parallel,
    [TEST_ENV_NAMES.exaApiKeyEnv]: TEST_KEYS.exa,
    [TEST_ENV_NAMES.firecrawlApiKeyEnv]: TEST_KEYS.firecrawl,
  });
});

afterEach(async () => {
  restore?.();
  restore = undefined;
  clearTestEnv();
  await rm(cacheDir, { recursive: true, force: true });
});

function install(handler: Parameters<typeof mockFetch>[0]) {
  const mock = mockFetch(handler);
  restore = mock.restore;
  return mock.calls;
}

const config = () => testConfig({ cacheDir, rawResponseTtlMs: TEST_TTL_MS });

async function readRecord(responseId: string) {
  return readStoredToolRecord(cacheDir, responseId) as Record<string, any>;
}

async function readRecordFile(responseId: string): Promise<string> {
  return readFile(responsePath(cacheDir, responseId), "utf8");
}

function renderDetailsLine(toolName: "web_search" | "web_code_search" | "fetch_contents", result: ToolResult): string {
  const renderer = createWebSearchResultRenderer(toolName);
  const lines = renderer(result, { expanded: true, isPartial: false }, {}, {}).render(400) as string[];
  const line = lines.find((entry) => entry.startsWith("Details: "));
  if (!line) throw new Error(`no details line rendered in: ${JSON.stringify(lines)}`);
  return line.slice("Details: ".length);
}

function responseIdFromError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const match = message.match(/Diagnostic responseId=([A-Za-z0-9._-]+)$/);
  if (!match) throw new Error(`missing diagnostic suffix on error: ${message}`);
  return match[1]!;
}

describe("fetch_contents diagnostic records", () => {
  it("stores a success record with request metadata, results, and one chronological attempt", async () => {
    install([jsonResponse(scrapeSuccess())]);
    const result = await executeFetchContents({ uris: ["https://example.com/a"] }, undefined, { config: config() });

    const record = await readRecord(result.details!.responseId as string);
    assert.equal(record.tool, "fetch_contents");
    assert.equal(record.schemaVersion, 2);
    assert.deepEqual(record.request, { urlCount: 1, uniqueUrlCount: 1, maxCharacters: 12000, maxAgeHours: 24 });
    assert.equal(record.expiresAt - record.createdAt, TEST_TTL_MS);
    assert.equal(record.attempts.length, 1);
    assert.equal(record.attempts[0].provider, "firecrawl_scrape");
    assert.deepEqual(record.attempts[0].urls, ["https://example.com/a"]);
    assert.equal(record.attempts[0].status, "success");
    assert.deepEqual(record.attempts[0].normalized, { success: true, statusCode: 200, markdownCharacters: "# Title\n\nBody text.".length });
    // The request body is stored as a bounded serialized string like the other tools.
    assert.equal(typeof record.attempts[0].rawRequest.body, "string");
    assert.equal(JSON.parse(record.attempts[0].rawRequest.body).url, "https://example.com/a");
    assert.equal(record.attemptsTotal, 1);
    assert.equal(record.attemptsOmitted, 0);
    assert.equal(record.resultsTotal, 1);
    assert.equal(record.resultsOmitted, 0);
    assert.deepEqual(record.results, [
      { normalizedUrl: "https://example.com/a", provider: "firecrawl_scrape", fromCache: false, status: null },
    ]);
  });

  it("stores mixed fallback attempts chronologically with the Exa batch last", async () => {
    install([
      jsonResponse(scrapeSuccess("# A", "https://example.com/a")),
      jsonResponse({ success: false, error: "paywall" }, 402),
      jsonResponse(exaContentsSuccess(["https://example.com/b"])),
    ]);
    const result = await executeFetchContents(
      { uris: ["https://example.com/a", "https://example.com/b"] },
      undefined,
      { config: config() },
    );

    const record = await readRecord(result.details!.responseId as string);
    assert.equal(record.attempts.length, 3);
    assert.equal(record.attempts[2].provider, "exa_contents");
    assert.deepEqual(record.attempts[2].urls, ["https://example.com/b"]);
    assert.equal(record.attempts[2].status, "success");
    assert.deepEqual(record.attempts[2].normalized.perUrl, [
      { url: "https://example.com/b", ok: true, textCharacters: "Exa markdown body.".length },
    ]);
    const startedAt = record.attempts.map((attempt: any) => attempt.requestStartedAt);
    assert.deepEqual([...startedAt].sort(), startedAt);
    assert.deepEqual(record.results.map((entry: any) => entry.provider), ["firecrawl_scrape", "exa_contents"]);
    assert.equal(record.request.uniqueUrlCount, 2);
  });

  it("retains raw Firecrawl and Exa failure context in the record but never in model-visible output", async () => {
    const sentinel = "WSE-FETCH-FAIL-SENTINEL-91c2";
    const calls = install([
      jsonResponse({ success: false, error: `scrape rejected ${sentinel}` }, 402),
      jsonResponse({ error: `exa down ${sentinel}` }, 503),
    ]);
    void calls;
    const result = await executeFetchContents({ uris: ["https://example.com/bad"] }, undefined, { config: config() });

    const text = result.content[0].text;
    assert.ok(text.includes("Status: fetch failed"));
    assert.ok(!text.includes(sentinel));
    assert.ok(!text.includes("scrape rejected"));
    const detailsJson = JSON.stringify(result.details);
    assert.ok(!detailsJson.includes(sentinel));
    const tui = renderDetailsLine("fetch_contents", result);
    assert.ok(!tui.includes(sentinel));

    const record = await readRecord(result.details!.responseId as string);
    const recordJson = JSON.stringify(record);
    assert.ok(recordJson.includes(sentinel));
    assert.equal(record.attempts[0].status, "http_error");
    assert.equal(record.attempts[0].rawResponse.status, 402);
    assert.equal(record.attempts[1].provider, "exa_contents");
    assert.equal(record.attempts[1].status, "http_error");
    assert.equal(record.attempts[1].rawResponse.status, 503);
    assert.ok(record.attempts[1].rawResponse.bodyText.includes(sentinel));
    assert.equal(record.results[0].status, "fetch failed");
  });

  it("records aborted Firecrawl attempts and the skipped Exa fallback", async () => {
    const controller = new AbortController();
    controller.abort();
    install(async (call) => {
      if (call.url === FIRECRAWL_SCRAPE_URL) throw new Error("The operation was aborted");
      throw new Error(`unexpected fetch call ${call.url}`);
    });

    const result = await executeFetchContents({ uris: ["https://example.com/a"] }, controller.signal, {
      config: config(),
    });

    assert.ok(result.content[0].text.includes("fetch failed"));
    const record = await readRecord(result.details!.responseId as string);
    assert.equal(record.attempts.length, 2);
    assert.equal(record.attempts[0].provider, "firecrawl_scrape");
    assert.equal(record.attempts[0].status, "aborted");
    assert.ok(record.attempts[0].error.includes("aborted"));
    assert.equal(record.attempts[1].provider, "exa_contents");
    assert.equal(record.attempts[1].status, "skipped");
    assert.ok(record.attempts[1].skippedReason.includes("aborted"));
  });

  it("stores a cache-only record with no provider attempts", async () => {
    const now = Date.now();
    const url = "https://example.com/a";
    await mkdir(join(cacheDir, "contents"), { recursive: true });
    const { contentPath } = await import("../src/storage.js");
    const { cacheKeyForUrl } = await import("../src/url.js");
    await writeFile(
      contentPath(cacheDir, cacheKeyForUrl(url)),
      JSON.stringify({
        url,
        normalizedUrl: url,
        fetchedAt: now - 1000,
        expiresAt: now + 100_000,
        requestedMaxCharacters: 12000,
        providerMaxAgeHours: 1,
        title: "Cached",
        text: "cached body",
        provider: "exa_contents",
      }),
      "utf8",
    );
    install([]);

    const result = await executeFetchContents({ uris: [url] }, undefined, { config: config() });

    const record = await readRecord(result.details!.responseId as string);
    assert.deepEqual(record.attempts, []);
    assert.deepEqual(record.results[0], { normalizedUrl: url, provider: "exa_contents", fromCache: true, status: null });
    assert.equal(result.details!.attemptCount, 0);
  });

  it("fetches duplicate URLs once and records per-unique-URL attempts", async () => {
    install([
      jsonResponse(scrapeSuccess("# A", "https://example.com/a")),
      jsonResponse(scrapeSuccess("# B", "https://example.com/b")),
    ]);
    const result = await executeFetchContents(
      { uris: ["https://example.com/a", "https://example.com/b", "https://example.com/a"] },
      undefined,
      { config: config() },
    );

    const record = await readRecord(result.details!.responseId as string);
    assert.equal(record.request.urlCount, 3);
    assert.equal(record.request.uniqueUrlCount, 2);
    assert.equal(record.attempts.length, 2);
    assert.deepEqual(new Set(record.attempts.map((attempt: any) => attempt.urls[0])), new Set(["https://example.com/a", "https://example.com/b"]));
    assert.equal(record.results.length, 3);
  });

  it("records maxAgeHours 0 in the request metadata while bypassing the cache", async () => {
    install([jsonResponse(scrapeSuccess())]);
    const result = await executeFetchContents(
      { uris: ["https://example.com/a"], maxAgeHours: 0 },
      undefined,
      { config: config() },
    );

    const record = await readRecord(result.details!.responseId as string);
    assert.equal(record.request.maxAgeHours, 0);
    assert.equal(record.results[0].fromCache, false);
  });
});

describe("fetch record redaction and bounds", () => {
  it("deep-redacts all four credentials from headers and nested bodies", async () => {
    install([
      jsonResponse({
        success: false,
        error: `rejected google=${TEST_KEYS.google} parallel=${TEST_KEYS.parallel} exa=${TEST_KEYS.exa} firecrawl=${TEST_KEYS.firecrawl}`,
        nested: { keys: [TEST_KEYS.google, TEST_KEYS.exa] },
      }, 402),
      jsonResponse({ error: `exa saw ${TEST_KEYS.exa} and ${TEST_KEYS.google}` }, 500),
    ]);

    const result = await executeFetchContents({ uris: ["https://example.com/bad"] }, undefined, { config: config() });

    const serialized = await readRecordFile(result.details!.responseId as string);
    assert.ok(!serialized.includes(TEST_KEYS.google));
    assert.ok(!serialized.includes(TEST_KEYS.parallel));
    assert.ok(!serialized.includes(TEST_KEYS.exa));
    assert.ok(!serialized.includes(TEST_KEYS.firecrawl));
    const record = JSON.parse(serialized);
    assert.equal(record.attempts[0].rawRequest.headers.Authorization, `Bearer [REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`);
    assert.equal(record.attempts[1].rawRequest.headers["x-api-key"], `[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`);
    assert.ok(record.attempts[0].rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.googleCloudApiKeyEnv}]`));
    assert.ok(record.attempts[0].rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.parallelApiKeyEnv}]`));
  });

  it("bounds stored provider bodies and error strings with deterministic markers", async () => {
    const bigMarkdown = "x".repeat(DIAGNOSTIC_MAX_BODY_CHARS + 10_000);
    const longTransportError = "e".repeat(DIAGNOSTIC_MAX_STRING_CHARS + 500);
    install(async (call) => {
      if (call.url === FIRECRAWL_SCRAPE_URL && call.body.url === "https://example.com/a") {
        return jsonResponse(scrapeSuccess(bigMarkdown));
      }
      if (call.url === FIRECRAWL_SCRAPE_URL) return jsonResponse({ success: false, error: "no" }, 500);
      if (call.url === EXA_CONTENTS_URL) throw new Error(longTransportError);
      throw new Error(`unexpected fetch call ${call.url}`);
    });

    const result = await executeFetchContents(
      { uris: ["https://example.com/a", "https://example.com/b"] },
      undefined,
      { config: config() },
    );

    const record = await readRecord(result.details!.responseId as string);
    const firecrawl = record.attempts.find((attempt: any) => attempt.provider === "firecrawl_scrape" && attempt.status === "success");
    assert.equal(firecrawl.rawResponse.bodyText.length, DIAGNOSTIC_MAX_BODY_CHARS);
    assert.equal(firecrawl.rawResponse.bodyText.endsWith(`[truncated at ${DIAGNOSTIC_MAX_BODY_CHARS} characters]`), true);
    // The parsed copy is dropped so the Markdown page is not stored twice.
    assert.equal(firecrawl.rawResponse.bodyJson, undefined);
    const exa = record.attempts.find((attempt: any) => attempt.provider === "exa_contents");
    assert.equal(exa.status, "transport_error");
    assert.equal(exa.error.length, DIAGNOSTIC_MAX_STRING_CHARS);
    assert.equal(exa.error.endsWith(`[truncated at ${DIAGNOSTIC_MAX_STRING_CHARS} characters]`), true);
  });

  it("replaces complete secrets in headers, status text, and bodies before bounding", async () => {
    const firecrawlSecret = "wse-fc-complete-boundary-" + "f".repeat(27);
    const exaSecret = "wse-exa-complete-boundary-" + "a".repeat(27);
    setTestEnv({
      [TEST_ENV_NAMES.firecrawlApiKeyEnv]: firecrawlSecret,
      [TEST_ENV_NAMES.exaApiKeyEnv]: exaSecret,
    });
    install([
      new Response(
        JSON.stringify({ success: false, error: `rejected with ${firecrawlSecret}` }),
        { status: 402, statusText: `denied ${firecrawlSecret}`, headers: { "x-note": `hint ${firecrawlSecret}` } },
      ),
      jsonResponse(exaContentsSuccess(["https://example.com/bad"])),
    ]);

    const result = await executeFetchContents({ uris: ["https://example.com/bad"] }, undefined, { config: config() });

    const serialized = await readRecordFile(result.details!.responseId as string);
    assert.ok(!serialized.includes(firecrawlSecret));
    assert.ok(!serialized.includes(exaSecret));
    expectNoSecretFragments(serialized, firecrawlSecret);
    expectNoSecretFragments(serialized, exaSecret);
    const record = JSON.parse(serialized);
    assert.ok(record.attempts[0].rawResponse.statusText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.ok(record.attempts[0].rawResponse.headers["x-note"].includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.ok(record.attempts[0].rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.equal(record.attempts[0].rawRequest.headers.Authorization, `Bearer [REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`);
    assert.equal(record.attempts[1].rawRequest.headers["x-api-key"], `[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`);
  });

  it("replaces secrets that cross each cutoff before truncating, leaving no partial fragment", async () => {
    // 200-char secrets with short padding: the raw value crosses its cutoff,
    // while the redacted replacement still fits inside the bound.
    const firecrawlSecret = "wse-fc-cross-boundary-" + "f".repeat(180);
    const exaSecret = "wse-exa-cross-boundary-" + "a".repeat(180);
    setTestEnv({
      [TEST_ENV_NAMES.firecrawlApiKeyEnv]: firecrawlSecret,
      [TEST_ENV_NAMES.exaApiKeyEnv]: exaSecret,
    });
    install(async (call) => {
      if (call.url === FIRECRAWL_SCRAPE_URL) {
        return new Response("b".repeat(19_900) + firecrawlSecret, {
          status: 500,
          statusText: "s".repeat(460) + firecrawlSecret,
          headers: { "x-note": "h".repeat(460) + firecrawlSecret },
        });
      }
      if (call.url === EXA_CONTENTS_URL) throw new Error("e".repeat(460) + exaSecret);
      throw new Error(`unexpected fetch call ${call.url}`);
    });

    const result = await executeFetchContents({ uris: ["https://example.com/bad"] }, undefined, { config: config() });

    const serialized = await readRecordFile(result.details!.responseId as string);
    assert.ok(!serialized.includes(firecrawlSecret));
    assert.ok(!serialized.includes(exaSecret));
    expectNoSecretFragments(serialized, firecrawlSecret);
    expectNoSecretFragments(serialized, exaSecret);
    const record = JSON.parse(serialized);
    const firecrawl = record.attempts[0];
    assert.ok(firecrawl.rawResponse.statusText.length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(firecrawl.rawResponse.statusText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.ok(firecrawl.rawResponse.headers["x-note"].length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(firecrawl.rawResponse.headers["x-note"].includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.ok(firecrawl.rawResponse.bodyText.length <= DIAGNOSTIC_MAX_BODY_CHARS);
    assert.ok(firecrawl.rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    const exa = record.attempts[1];
    assert.equal(exa.status, "transport_error");
    assert.ok(exa.error.length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(exa.error.includes(`[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`));
  });
});

describe("fetch record URL and collection bounds", () => {
  it("bounds every persisted long-URL copy while short URLs stay readable", async () => {
    const longUrl = "https://example.com/long/" + "q".repeat(DIAGNOSTIC_MAX_URL_CHARS + 800);
    const longNormalized = normalizeUrl(longUrl);
    install([
      jsonResponse(scrapeSuccess("# A", "https://example.com/a")),
      jsonResponse({ success: false, error: "paywall" }, 402),
      jsonResponse(exaContentsSuccess([longNormalized])),
    ]);
    const result = await executeFetchContents(
      { uris: ["https://example.com/a", longUrl] },
      undefined,
      { config: config() },
    );

    const record = await readRecord(result.details!.responseId as string);
    const firecrawl = record.attempts[0];
    // Short normal URLs stay readable verbatim in every stored copy.
    assert.deepEqual(firecrawl.urls, ["https://example.com/a"]);
    assert.equal(firecrawl.urlsTotal, 1);
    assert.equal(firecrawl.urlsOmitted, 0);
    assert.equal(firecrawl.rawRequest.url, "https://api.firecrawl.dev/v2/scrape");
    const exa = record.attempts[2];
    const storedLongUrl = exa.urls[0];
    assert.equal(storedLongUrl.length, DIAGNOSTIC_MAX_URL_CHARS);
    assert.match(storedLongUrl, /\[\+sha256:[0-9a-f]{12}\]$/);
    assert.equal(exa.urlsTotal, 1);
    assert.equal(exa.normalized.perUrl[0].url, storedLongUrl);
    assert.equal(exa.normalized.perUrlTotal, 1);
    assert.equal(exa.normalized.perUrlOmitted, 0);
    assert.deepEqual(record.results.map((entry: any) => entry.normalizedUrl), ["https://example.com/a", storedLongUrl]);
    assert.equal(record.attemptsTotal, 3);
    assert.equal(record.attemptsOmitted, 0);
    assert.equal(record.resultsTotal, 2);
    assert.equal(record.resultsOmitted, 0);
    // The raw URL survives only inside the bounded serialized request body.
    assert.equal(typeof exa.rawRequest.body, "string");
    assert.ok(exa.rawRequest.body.length <= DIAGNOSTIC_MAX_BODY_CHARS);
    // Model-visible output reuses the stored bounded URL copies; the full
    // normalized URL appears only in the provider request captured above.
    const visible = (result.details!.results as Array<{ url: string; normalizedUrl: string }>)[1]!;
    assert.equal(visible.url, storedLongUrl);
    assert.equal(visible.normalizedUrl, storedLongUrl);
    assert.ok(result.content[0].text.includes("Exa markdown body."));
    assert.ok(result.content[0].text.includes(storedLongUrl));
    assert.ok(!result.content[0].text.includes(longNormalized));
  });

  it("replaces a secret crossing the URL cutoff before truncation and digests the redacted URL", () => {
    const secret = "wse-url-cross-boundary-" + "z".repeat(180);
    const secrets = [{ label: TEST_ENV_NAMES.exaApiKeyEnv, value: secret }];
    // Both URLs place the secret across the 500-character cutoff; the second
    // keeps enough tail padding that the redaction label survives truncation.
    const crossing = "https://example.com/p/" + "x".repeat(490 - "https://example.com/p/".length) + "?k=" + secret;
    const labeled =
      "https://example.com/p/" + "x".repeat(430 - "https://example.com/p/".length) + "?k=" + secret + "&" + "t".repeat(120);

    const record = buildStoredFetchContentsRecord({
      responseId: "wse_url_bounds_0123456789ab",
      now: 1_000,
      ttlMs: 60_000,
      request: { urlCount: 2, uniqueUrlCount: 2, maxCharacters: 12_000, maxAgeHours: 24 },
      results: [
        { normalizedUrl: crossing, provider: null, fromCache: false, status: null },
        { normalizedUrl: labeled, provider: null, fromCache: false, status: null },
      ],
      attempts: [
        {
          provider: "exa_contents",
          urls: [crossing, labeled],
          requestStartedAt: "2026-08-27T00:00:00.000Z",
          elapsedMs: 1,
          status: "skipped",
          skippedReason: "test",
          dispatchOrdinal: 0,
        },
      ],
      secrets,
    });

    const serialized = JSON.stringify(record);
    assert.ok(!serialized.includes(secret));
    expectNoSecretFragments(serialized, secret);
    const storedCrossing = record.results[0].normalizedUrl;
    assert.equal(storedCrossing.length, DIAGNOSTIC_MAX_URL_CHARS);
    assert.match(storedCrossing, /\[\+sha256:[0-9a-f]{12}\]$/);
    assert.equal(boundUrlForStorage(crossing, secrets), storedCrossing);
    assert.equal(record.attempts[0].urls[0], storedCrossing);
    const storedLabeled = record.results[1].normalizedUrl;
    assert.equal(storedLabeled.length, DIAGNOSTIC_MAX_URL_CHARS);
    assert.ok(storedLabeled.includes(`[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`));
    expectNoSecretFragments(storedLabeled, secret);
  });

  it("keeps distinct long URLs distinguishable through deterministic digests", () => {
    const shared = "https://example.com/shared/" + "p".repeat(DIAGNOSTIC_MAX_URL_CHARS + 300);
    const first = boundUrlForStorage(`${shared}/a`, []);
    const second = boundUrlForStorage(`${shared}/b`, []);
    const digestOf = (value: string) => value.match(/\[\+sha256:([0-9a-f]{12})\]$/)![1];

    assert.equal(first.length, DIAGNOSTIC_MAX_URL_CHARS);
    assert.equal(second.length, DIAGNOSTIC_MAX_URL_CHARS);
    // Identical readable prefixes differ only in the digest of the full URL.
    assert.equal(first.slice(0, DIAGNOSTIC_MAX_URL_CHARS - 22), second.slice(0, DIAGNOSTIC_MAX_URL_CHARS - 22));
    assert.notEqual(digestOf(first), digestOf(second));
    // Deterministic: the same input always bounds to the same stored value.
    assert.equal(boundUrlForStorage(`${shared}/a`, []), first);
    // Short normal URLs stay readable verbatim.
    assert.equal(boundUrlForStorage("https://example.com/a", []), "https://example.com/a");
  });

  it("caps persisted attempts, results, per-attempt URLs, and perUrl with retained counts", () => {
    const urls = Array.from({ length: DIAGNOSTIC_MAX_ATTEMPT_URLS + 10 }, (_, i) => `https://example.com/u/${i}`);
    const heavyAttempt = {
      provider: "exa_contents" as const,
      urls,
      requestStartedAt: "2026-08-27T00:00:00.000Z",
      elapsedMs: 1,
      normalized: {
        success: true,
        perUrl: urls.map((url) => ({ url, ok: true, textCharacters: 9 })),
      },
      status: "success" as const,
    };
    const attempts = Array.from({ length: DIAGNOSTIC_MAX_FETCH_ATTEMPTS + 10 }, (_, i) => ({
      ...heavyAttempt,
      dispatchOrdinal: i,
    }));
    const results = Array.from({ length: DIAGNOSTIC_MAX_FETCH_RESULTS + 10 }, (_, i) => ({
      normalizedUrl: urls[i % urls.length]!,
      provider: null,
      fromCache: false,
      status: null,
    }));

    const record = buildStoredFetchContentsRecord({
      responseId: "wse_caps_0123456789abcdef",
      now: 1_000,
      ttlMs: 60_000,
      request: { urlCount: results.length, uniqueUrlCount: urls.length, maxCharacters: 12_000, maxAgeHours: 24 },
      results,
      attempts,
      secrets: [],
    });

    assert.equal(record.attempts.length, DIAGNOSTIC_MAX_FETCH_ATTEMPTS);
    assert.equal(record.attemptsTotal, DIAGNOSTIC_MAX_FETCH_ATTEMPTS + 10);
    assert.equal(record.attemptsOmitted, 10);
    // The earliest attempts in dispatch order are the ones retained.
    const stored = record.attempts[0]!;
    assert.equal(stored.urls.length, DIAGNOSTIC_MAX_ATTEMPT_URLS);
    assert.equal(stored.urlsTotal, urls.length);
    assert.equal(stored.urlsOmitted, 10);
    assert.equal(stored.urls[DIAGNOSTIC_MAX_ATTEMPT_URLS - 1], urls[DIAGNOSTIC_MAX_ATTEMPT_URLS - 1]);
    assert.equal(stored.normalized!.perUrl.length, DIAGNOSTIC_MAX_PER_URL_ENTRIES);
    assert.equal(stored.normalized!.perUrlTotal, urls.length);
    assert.equal(stored.normalized!.perUrlOmitted, urls.length - DIAGNOSTIC_MAX_PER_URL_ENTRIES);
    assert.equal(record.results.length, DIAGNOSTIC_MAX_FETCH_RESULTS);
    assert.equal(record.resultsTotal, DIAGNOSTIC_MAX_FETCH_RESULTS + 10);
    assert.equal(record.resultsOmitted, 10);
    assert.ok(!JSON.stringify(record).includes("dispatchOrdinal"));
  });

  it("bounds the worst-case serialized fetch record size", () => {
    const maxUrl = ("https://example.com/w/" + "w".repeat(DIAGNOSTIC_MAX_URL_CHARS)).slice(0, DIAGNOSTIC_MAX_URL_CHARS);
    const urls = Array.from({ length: DIAGNOSTIC_MAX_ATTEMPT_URLS }, () => maxUrl);
    const heavyAttempt = {
      provider: "exa_contents" as const,
      urls,
      requestStartedAt: "2026-08-27T00:00:00.000Z",
      elapsedMs: 1,
      rawRequest: {
        method: "POST",
        url: maxUrl,
        headers: { "x-long": "h".repeat(DIAGNOSTIC_MAX_STRING_CHARS + 100) },
        body: { urls, padding: "p".repeat(DIAGNOSTIC_MAX_BODY_CHARS) },
      },
      rawResponse: {
        status: 200,
        statusText: "s".repeat(DIAGNOSTIC_MAX_STRING_CHARS + 100),
        headers: { "x-long": "h".repeat(DIAGNOSTIC_MAX_STRING_CHARS + 100) },
        bodyText: "b".repeat(DIAGNOSTIC_MAX_BODY_CHARS + 5_000),
      },
      normalized: {
        success: true,
        perUrl: urls.map((url) => ({ url, ok: true, textCharacters: 9_999 })),
      },
      status: "success" as const,
    };
    const attempts = Array.from({ length: DIAGNOSTIC_MAX_FETCH_ATTEMPTS + 5 }, (_, i) => ({
      ...heavyAttempt,
      dispatchOrdinal: i,
    }));
    const results = Array.from({ length: DIAGNOSTIC_MAX_FETCH_RESULTS + 5 }, () => ({
      normalizedUrl: maxUrl,
      provider: null,
      fromCache: false,
      status: null,
    }));

    const record = buildStoredFetchContentsRecord({
      responseId: "wse_worst_case_0123456789a",
      now: 1_000,
      ttlMs: 60_000,
      request: { urlCount: results.length, uniqueUrlCount: urls.length, maxCharacters: 12_000, maxAgeHours: 24 },
      results,
      attempts,
      secrets: [],
    });

    // The caps hold the worst case at a bounded serialized size in both the
    // compact form and the stored pretty-printed form, while staying heavy
    // enough to prove the maximum was actually exercised. The reachable
    // ceiling (26 attempts, 25 URLs/results per attempt) keeps the worst case
    // well below the pre-cap ~9.5 MB bound.
    const compact = JSON.stringify(record).length;
    const pretty = JSON.stringify(record, null, 2).length;
    assert.ok(compact > 1_000_000);
    assert.ok(compact <= 2_000_000);
    assert.ok(pretty <= 3_000_000);
  });
});

describe("fetch result status bounds", () => {
  it("bounds every stored and model-visible status copy at 500 characters and strips terminal controls", async () => {
    // A non-failure provider status whose label is oversized and carries a
    // terminal control sequence: every copy must be stripped and bounded.
    const longStatus = "\x1b[31mok-" + "s".repeat(2_000);
    install((call) => {
      if (call.url === EXA_CONTENTS_URL) {
        return jsonResponse({
          results: [{ url: "https://example.com/x", title: "X", text: "Exa body." }],
          statuses: [{ id: "https://example.com/x", status: longStatus }],
        });
      }
      return jsonResponse({ success: false, error: "paywall" }, 402);
    });
    const result = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });

    const record = await readRecord(result.details!.responseId as string);
    const storedStatus = record.results[0].status as string;
    assert.equal(storedStatus.length, 500);
    assert.equal(storedStatus.endsWith("[truncated at 500 characters]"), true);
    assert.ok(!storedStatus.includes("\x1b"));
    // Tool details reuse the redacted stored status copy, not a raw label.
    const detailStatus = (result.details!.results as Array<{ status: string }>)[0]!.status;
    assert.equal(detailStatus, storedStatus);
    // The model-visible output carries the same bounded, stripped label.
    const text = result.content[0].text;
    assert.ok(text.includes(`Status: ${storedStatus}`));
    assert.ok(!text.includes("\x1b"));
    assert.ok(!JSON.stringify(result).includes("s".repeat(600)));
  });
});

describe("Exa Contents 2xx-unusable batches", () => {
  const RAW_SENTINEL = "WSE-EXA-RAW-SENTINEL-4b7e";

  it("marks a malformed 2xx body unusable_response with per-URL failures and no raw leak", async () => {
    install([
      jsonResponse({ success: false, error: "paywall" }, 402),
      new Response(`not json ${RAW_SENTINEL}`, { status: 200, headers: { "content-type": "text/plain" } }),
    ]);
    const result = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });

    assert.ok(result.content[0].text.includes("Status: fetch failed"));
    assert.ok(!result.content[0].text.includes(RAW_SENTINEL));
    assert.ok(!JSON.stringify(result.details).includes(RAW_SENTINEL));
    assert.ok(renderDetailsLine("fetch_contents", result).includes("failures=http_error,unusable_response"));
    assert.ok(!renderDetailsLine("fetch_contents", result).includes(RAW_SENTINEL));
    const record = await readRecord(result.details!.responseId as string);
    const exa = record.attempts[1];
    assert.equal(exa.status, "unusable_response");
    assert.equal(exa.normalized.success, false);
    assert.deepEqual(exa.normalized.perUrl, [{ url: "https://example.com/x", ok: false, textCharacters: 0 }]);
    assert.ok(result.details!.failureCategories.includes("unusable_response"));
    // Raw provider context stays in the stored record only.
    assert.ok(exa.rawResponse.bodyText.includes(RAW_SENTINEL));
  });

  it("marks missing and empty results arrays unusable_response", async () => {
    install((call, index) => {
      if (call.url === EXA_CONTENTS_URL) {
        return jsonResponse(index === 1 ? {} : { results: [], statuses: [] });
      }
      return jsonResponse({ success: false, error: "paywall" }, 402);
    });

    const first = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });
    const firstRecord = await readRecord(first.details!.responseId as string);
    assert.equal(firstRecord.attempts[1].status, "unusable_response");
    assert.equal(firstRecord.attempts[1].normalized.success, false);
    assert.deepEqual(firstRecord.attempts[1].normalized.perUrl, [
      { url: "https://example.com/x", ok: false, textCharacters: 0 },
    ]);

    const second = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });
    const secondRecord = await readRecord(second.details!.responseId as string);
    assert.equal(secondRecord.attempts[1].status, "unusable_response");
    assert.equal(secondRecord.attempts[1].normalized.success, false);
    assert.ok(second.content[0].text.includes("fetch failed"));
    assert.ok(second.details!.failureCategories.includes("unusable_response"));
  });

  it("marks whitespace-only content unusable_response", async () => {
    install((call) => {
      if (call.url === EXA_CONTENTS_URL) {
        return jsonResponse({
          results: [{ url: "https://example.com/x", title: "X", text: "   \n\t  " }],
          statuses: [{ id: "https://example.com/x", status: "completed" }],
        });
      }
      return jsonResponse({ success: false, error: "paywall" }, 402);
    });
    const result = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });

    const record = await readRecord(result.details!.responseId as string);
    const exa = record.attempts[1];
    assert.equal(exa.status, "unusable_response");
    assert.equal(exa.normalized.success, false);
    assert.deepEqual(exa.normalized.perUrl, [
      { url: "https://example.com/x", ok: false, textCharacters: "   \n\t  ".length },
    ]);
    assert.ok(result.content[0].text.includes("[No Markdown text returned]"));
    assert.ok(result.details!.failureCategories.includes("unusable_response"));
  });

  it("marks non-empty text with a provider failure status unusable_response", async () => {
    install((call) => {
      if (call.url === EXA_CONTENTS_URL) {
        return jsonResponse({
          results: [{ url: "https://example.com/x", title: "X", text: `body text ${RAW_SENTINEL}` }],
          statuses: [{ id: "https://example.com/x", status: "error" }],
        });
      }
      return jsonResponse({ success: false, error: "paywall" }, 402);
    });
    const result = await executeFetchContents({ uris: ["https://example.com/x"] }, undefined, { config: config() });

    const record = await readRecord(result.details!.responseId as string);
    const exa = record.attempts[1];
    assert.equal(exa.status, "unusable_response");
    assert.equal(exa.normalized.success, false);
    assert.deepEqual(exa.normalized.perUrl, [
      { url: "https://example.com/x", ok: false, textCharacters: `body text ${RAW_SENTINEL}`.length },
    ]);
    // The non-empty but failure-status content never reaches output, details, or TUI.
    assert.ok(result.content[0].text.includes("Status: fetch failed"));
    assert.ok(!result.content[0].text.includes(RAW_SENTINEL));
    assert.ok(!JSON.stringify(result.details).includes(RAW_SENTINEL));
    const summary = renderDetailsLine("fetch_contents", result);
    assert.ok(summary.includes("failures=http_error,unusable_response"));
    assert.ok(!summary.includes(RAW_SENTINEL));
  });

  it("keeps a mixed batch successful while failed URLs remain generic failures", async () => {
    install((call) => {
      if (call.url === EXA_CONTENTS_URL) {
        return jsonResponse({
          results: [
            { url: "https://example.com/good", title: "Good", text: "Good Exa body." },
            { url: "https://example.com/bad", title: "Bad", text: "Bad Exa body." },
          ],
          statuses: [
            { id: "https://example.com/good", status: "success" },
            { id: "https://example.com/bad", status: "forbidden" },
          ],
        });
      }
      return jsonResponse({ success: false, error: "paywall" }, 402);
    });
    const result = await executeFetchContents(
      { uris: ["https://example.com/good", "https://example.com/bad"] },
      undefined,
      { config: config() },
    );

    const text = result.content[0].text;
    assert.ok(text.includes("Good Exa body."));
    assert.ok(text.includes("https://example.com/bad"));
    assert.ok(text.includes("Status: fetch failed"));
    assert.ok(!text.includes("Bad Exa body."));
    const record = await readRecord(result.details!.responseId as string);
    const exa = record.attempts[2];
    assert.equal(exa.status, "success");
    assert.equal(exa.normalized.success, true);
    assert.deepEqual(exa.normalized.perUrl.map((entry: any) => entry.ok), [true, false]);
    assert.deepEqual(result.details!.failureCategories, ["http_error"]);
    assert.ok(!renderDetailsLine("fetch_contents", result).includes("unusable_response"));
    // The failed URL stays a generic failure entry and is never cached.
    const { contentPath } = await import("../src/storage.js");
    const { cacheKeyForUrl } = await import("../src/url.js");
    await assert.rejects(readFile(contentPath(cacheDir, cacheKeyForUrl("https://example.com/bad")), "utf8"));
    const good = JSON.parse(await readFile(contentPath(cacheDir, cacheKeyForUrl("https://example.com/good")), "utf8"));
    assert.equal(good.text, "Good Exa body.");
  });
});

describe("config-independent fetch input validation order", () => {
  it("rejects 26 URLs as invalid_input before the config loader is ever called", async () => {
    const calls = install([]);
    let loadCount = 0;
    setConfigLoaderForTests({
      load: () => {
        loadCount += 1;
        throw new Error("Deterministic loader failure");
      },
      fallbackCacheDir: cacheDir,
    });
    try {
      const urls = Array.from({ length: 26 }, (_, i) => `https://example.com/order/${i}`);
      let thrown: unknown;
      try {
        await executeFetchContents({ uris: urls }, undefined);
      } catch (error) {
        thrown = error;
      }
      assert.ok((thrown as Error).message.includes("uris must contain at most 25 URLs"));
      // invalid_input wins: the loader was never reached and no provider or
      // cache I/O happened.
      assert.equal(loadCount, 0);
      assert.equal(calls.length, 0);

      const record = await readRecord(responseIdFromError(thrown));
      assert.equal(record.tool, "fetch_contents");
      assert.equal(record.category, "invalid_input");
      assert.deepEqual(record.attempts, []);
      assert.deepEqual(record.metadata, { urlCount: 26 });
      assert.ok(!JSON.stringify(record).includes("example.com/order"));
    } finally {
      setConfigLoaderForTests(undefined);
    }
  });

  it("rejects maxCharacters 50001 as invalid_input before the config loader is ever called", async () => {
    const calls = install([]);
    let loadCount = 0;
    setConfigLoaderForTests({
      load: () => {
        loadCount += 1;
        throw new Error("Deterministic loader failure");
      },
      fallbackCacheDir: cacheDir,
    });
    try {
      let thrown: unknown;
      try {
        await executeFetchContents({ uris: ["https://example.com/a"], maxCharacters: 50_001 }, undefined);
      } catch (error) {
        thrown = error;
      }
      assert.ok((thrown as Error).message.includes("maxCharacters must be a positive integer no greater than 50000"));
      assert.equal(loadCount, 0);
      assert.equal(calls.length, 0);

      const record = await readRecord(responseIdFromError(thrown));
      assert.equal(record.category, "invalid_input");
      assert.deepEqual(record.attempts, []);
      assert.deepEqual(record.metadata, { urlCount: 1, maxCharacters: 50_001 });
    } finally {
      setConfigLoaderForTests(undefined);
    }
  });

  it("keeps config_load_failure for valid input when the config loader throws", async () => {
    const calls = install([]);
    let loadCount = 0;
    setConfigLoaderForTests({
      load: () => {
        loadCount += 1;
        throw new Error("Deterministic loader failure");
      },
      fallbackCacheDir: cacheDir,
    });
    try {
      let thrown: unknown;
      try {
        await executeFetchContents({ uris: ["https://example.com/a"] }, undefined);
      } catch (error) {
        thrown = error;
      }
      assert.ok((thrown as Error).message.includes("Deterministic loader failure"));
      // A valid input reaches the loader exactly once and classifies its
      // failure as config_load_failure, never invalid_input.
      assert.equal(loadCount, 1);
      assert.equal(calls.length, 0);

      const record = await readRecord(responseIdFromError(thrown));
      assert.equal(record.tool, "fetch_contents");
      assert.equal(record.category, "config_load_failure");
      assert.deepEqual(record.attempts, []);
      assert.deepEqual(record.metadata, { urlCount: 1 });
    } finally {
      setConfigLoaderForTests(undefined);
    }
  });
});

describe("preflight diagnostic records", () => {
  it("persists an invalid-input record for bad uris and rethrows with the responseId suffix", async () => {
    install([]);
    let thrown: unknown;
    try {
      await executeFetchContents({ uris: "not-an-array" }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error);
    assert.ok((thrown as Error).message.includes("uris must be a non-empty array of non-empty strings"));

    const responseId = responseIdFromError(thrown);
    const record = await readRecord(responseId);
    assert.equal(record.tool, "fetch_contents");
    assert.equal(record.phase, "preflight");
    assert.equal(record.category, "invalid_input");
    assert.deepEqual(record.attempts, []);
    assert.ok(record.error.includes("uris must be a non-empty array"));
    assert.equal(record.expiresAt - record.createdAt, TEST_TTL_MS);
    // Raw invalid parameter values are never stored; only safe metadata.
    assert.deepEqual(record.metadata, {});
    assert.ok(!JSON.stringify(record).includes("not-an-array"));
  });

  it("keeps safe counts in invalid-input records when the failure happens later", async () => {
    install([]);
    let thrown: unknown;
    try {
      await executeFetchContents({ uris: ["https://example.com/a"], maxCharacters: -5 }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("maxCharacters must be a positive integer"));

    const record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.category, "invalid_input");
    assert.deepEqual(record.metadata, { urlCount: 1 });
  });

  it("persists an invalid-input record with only the URL count when 26 URLs are requested", async () => {
    const calls = install([]);
    const urls = Array.from({ length: 26 }, (_, i) => `https://example.com/over/${i}`);
    let thrown: unknown;
    try {
      await executeFetchContents({ uris: urls }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("uris must contain at most 25 URLs"));
    // Rejected before any cache or provider I/O.
    assert.equal(calls.length, 0);

    const record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.tool, "fetch_contents");
    assert.equal(record.phase, "preflight");
    assert.equal(record.category, "invalid_input");
    assert.deepEqual(record.attempts, []);
    // Only the safe count survives; no requested URL value is stored.
    assert.deepEqual(record.metadata, { urlCount: 26 });
    assert.ok(!JSON.stringify(record).includes("example.com/over"));
  });

  it("persists an invalid-input record for web_search and web_code_search", async () => {
    install([]);
    let thrown: unknown;
    try {
      await executeWebSearch({ query: "q", depth: "extreme" }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("depth must be one of: standard, deep"));
    let record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.tool, "web_search");
    assert.equal(record.category, "invalid_input");
    assert.deepEqual(record.metadata, { query: "q" });

    thrown = undefined;
    try {
      await executeWebCodeSearch({ query: "q", focus: "auto" }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("focus must be one of: developer_sources, implementation_examples"));
    record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.tool, "web_code_search");
    assert.equal(record.category, "invalid_input");
  });

  it("routes a missing Google key through skipped Gemini attempts instead of a preflight failure", async () => {
    setTestEnv({ [TEST_ENV_NAMES.googleCloudApiKeyEnv]: undefined });
    install([]);

    const result = await executeWebSearch({ query: "grounded query" }, undefined, { config: config() });

    // Missing Google no longer throws: both Gemini stages are recorded as
    // safe skips and the Tavily skip ends the chain with zero HTTP calls.
    assert.ok(result.content[0].text.includes("Web search could not produce usable results"));
    assert.equal(result.details.answerProvider, null);
    assert.deepEqual(result.details.attemptProviders, [
      "gemini-parallel-grounding",
      "gemini-exa-grounding",
      "tavily-search",
    ]);
    assert.deepEqual(result.details.failureCategories, ["skipped_missing_credentials"]);

    const record = JSON.parse(await readRecordFile(result.details.responseId as string));
    assert.equal(record.phase, undefined);
    assert.equal(record.category, undefined);
    assert.equal(record.attempts.length, 3);
    assert.deepEqual(record.attempts.map((attempt: { error?: string }) => attempt.error), [
      `Missing required environment variable ${TEST_ENV_NAMES.googleCloudApiKeyEnv}`,
      `Missing required environment variable ${TEST_ENV_NAMES.googleCloudApiKeyEnv}`,
      `Missing required environment variable ${TEST_ENV_NAMES.tavilyApiKeyEnv}`,
    ]);
  });

  it("falls back to the default cache dir, TTL, and credential env names when the config never loaded", async () => {
    const defaults = preflightSettingsFrom(undefined);
    assert.equal(defaults.cacheDir, DEFAULT_CONFIG.cacheDir);
    assert.equal(defaults.rawResponseTtlMs, ONE_MONTH_MS);
    assert.deepEqual(defaults.envNames, {
      googleCloudApiKeyEnv: "GOOGLE_CLOUD_API_KEY",
      parallelApiKeyEnv: "PARALLEL_API_KEY",
      exaApiKeyEnv: "EXA_API_KEY",
      firecrawlApiKeyEnv: "FIRECRAWL_API_KEY",
      tavilyApiKeyEnv: "TAVILY_API_KEY",
    });

    // Same branch executeWebSearch uses when loadConfig fails, exercised with
    // an injected temporary directory instead of the live default cache.
    const sentinelKey = "wse-default-env-sentinel-key";
    process.env.GOOGLE_CLOUD_API_KEY = sentinelKey;
    try {
      await writePreflightDiagnostic({
        tool: "web_search",
        category: "config_load_failure",
        error: new Error(`Failed to read web_search config: boom ${sentinelKey}`),
        responseId: "wse_cfgfail_0123456789abcdef",
        settings: { cacheDir, rawResponseTtlMs: ONE_MONTH_MS, envNames: defaults.envNames },
      });

      const record = JSON.parse(await readFile(responsePath(cacheDir, "wse_cfgfail_0123456789abcdef"), "utf8"));
      assert.equal(record.tool, "web_search");
      assert.equal(record.phase, "preflight");
      assert.equal(record.category, "config_load_failure");
      assert.equal(record.expiresAt - record.createdAt, ONE_MONTH_MS);
      assert.ok(!record.error.includes(sentinelKey));
      assert.ok(record.error.includes("[REDACTED_GOOGLE_CLOUD_API_KEY]"));
    } finally {
      delete process.env.GOOGLE_CLOUD_API_KEY;
    }
  });

  it("never lets a diagnostic write failure mask the original tool error", async () => {
    // A file where a directory is needed makes every diagnostic write fail.
    const blocker = join(cacheDir, "blocker");
    await writeFile(blocker, "x", "utf8");
    const blockedConfig = testConfig({ cacheDir: join(blocker, "cache"), rawResponseTtlMs: TEST_TTL_MS });
    install([]);

    let thrown: unknown;
    try {
      await executeFetchContents({ uris: "nope" }, undefined, { config: blockedConfig });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("uris must be a non-empty array of non-empty strings"));
    assert.match(responseIdFromError(thrown), /^wse_/);
  });

  it("keeps returning fetched entries when only the diagnostic record write fails", async () => {
    // A regular file where the responses directory belongs makes every
    // diagnostic write fail deterministically, without permission bits that a
    // root runner would bypass.
    const responsesBlocker = join(cacheDir, "responses");
    await writeFile(responsesBlocker, "blocker", "utf8");
    install([jsonResponse(scrapeSuccess())]);
    const result = await executeFetchContents({ uris: ["https://example.com/a"] }, undefined, { config: config() });

    assert.ok(result.content[0].text.includes("Body text."));
    assert.match(result.details!.responseId, /^wse_/);
    // The operational content cache still received the successful entry.
    const { contentPath } = await import("../src/storage.js");
    const { cacheKeyForUrl } = await import("../src/url.js");
    const cached = JSON.parse(await readFile(contentPath(cacheDir, cacheKeyForUrl("https://example.com/a")), "utf8"));
    assert.ok(cached.text.includes("Body text."));
    // No diagnostic record was written; the blocker is untouched.
    assert.equal(await readFile(responsesBlocker, "utf8"), "blocker");
    await assert.rejects(readdir(responsesBlocker), { code: "ENOTDIR" });
  });
});

describe("legacy record reading and tool surface", () => {
  it("reads legacy records without a tool field and fetch records through the union reader", async () => {
    const legacy = {
      responseId: "wse_legacy_diag_0123456789a",
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
      provider: "gemini-exa-grounding",
      query: "legacy",
      primary: {
        provider: "gemini-exa-grounding",
        partner: "exa",
        model: "m",
        requestStartedAt: "2026-07-30T00:00:00.000Z",
        elapsedMs: 1,
      },
      normalized: null,
      fallback: null,
    };
    const { writeStoredResponse } = await import("../src/storage.js");
    await writeStoredResponse(cacheDir, legacy as any, []);

    assert.equal((await readStoredToolRecord(cacheDir, legacy.responseId) as any).query, "legacy");
    assert.equal((await readStoredResponse(cacheDir, legacy.responseId) as any).query, "legacy");

    install([jsonResponse(scrapeSuccess())]);
    const result = await executeFetchContents({ uris: ["https://example.com/a"] }, undefined, { config: config() });
    const fetchRecord = await readStoredToolRecord(cacheDir, result.details!.responseId as string) as any;
    assert.equal(fetchRecord.tool, "fetch_contents");
    await assert.rejects(readStoredResponse(cacheDir, result.details!.responseId as string), /is not a web_search record/);
  });

  it("registers exactly the three public tools and no inspector", async () => {
    const tools = createToolRegistrations();
    assert.deepEqual(tools.map((tool) => tool.name), ["web_search", "web_code_search", "fetch_contents"]);
    assert.ok(!tools.map((tool) => tool.name).join("\n").includes("inspect"));
  });
});

describe("TUI safe summaries with diagnostics", () => {
  it("shows providers, attempts, failures, elapsed, and responseId for fetch_contents", async () => {
    install([
      jsonResponse(scrapeSuccess("# A", "https://example.com/a")),
      jsonResponse({ success: false, error: "boom" }, 402),
      jsonResponse(exaContentsSuccess(["https://example.com/b"])),
    ]);
    const result = await executeFetchContents(
      { uris: ["https://example.com/a", "https://example.com/b"] },
      undefined,
      { config: config() },
    );

    const summary = renderDetailsLine("fetch_contents", result);
    assert.ok(summary.includes("2 URLs, cache hits 0/2"));
    assert.ok(summary.includes("provider=firecrawl_scrape|exa_contents"));
    assert.ok(summary.includes("attempts=3"));
    assert.ok(summary.includes("failures=http_error"));
    assert.match(summary, /elapsed=\d+ms/);
    assert.ok(summary.includes(`responseId=${result.details!.responseId}`));
    assert.ok(!summary.includes("boom"));
  });

  it("renders provider=none for fetch_contents when no provider produced content", async () => {
    install([
      jsonResponse({ success: false }, 500),
      jsonResponse({ error: "down" }, 503),
    ]);
    const result = await executeFetchContents({ uris: ["https://example.com/bad"] }, undefined, { config: config() });

    const summary = renderDetailsLine("fetch_contents", result);
    assert.ok(summary.includes("provider=none"));
    assert.ok(summary.includes("failures=http_error"));
  });

  it("keeps legacy minimal fetch details rendering unchanged", () => {
    const summary = renderDetailsLine("fetch_contents", {
      content: [{ type: "text", text: "done" }],
      details: { results: [{ normalizedUrl: "https://a", fromCache: false, characterCount: 3 }] },
    });
    assert.equal(summary, "1 URLs, cache hits 0/1, chars=3");
  });

  it("adds providers, failures, and elapsed to web_search summaries without changing the provider logic", () => {
    const summary = renderDetailsLine("web_search", {
      content: [{ type: "text", text: "answer" }],
      details: {
        responseId: "wse_abc",
        answerProvider: null,
        attemptCount: 2,
        attemptProviders: ["gemini-parallel-grounding", "gemini-exa-grounding"],
        failureCategories: ["http_429"],
        elapsedMs: 1200,
      },
    });
    assert.equal(summary, "provider=none attempts=2 providers=gemini-parallel-grounding,gemini-exa-grounding failures=http_429 elapsed=1200ms responseId=wse_abc");
  });

  it("adds providers, failures, and elapsed to web_code_search summaries", () => {
    const summary = renderDetailsLine("web_code_search", {
      content: [{ type: "text", text: "results" }],
      details: {
        responseId: "wse_abc",
        focus: "developer_sources",
        answerProvider: "exa-code",
        attemptCount: 2,
        attemptProviders: ["firecrawl-developer", "exa-code"],
        failureCategories: ["no_results"],
        degraded: true,
        elapsedMs: 300,
      },
    });
    assert.equal(summary, "provider=exa-code focus=developer_sources attempts=2 providers=firecrawl-developer,exa-code failures=no_results degraded=true elapsed=300ms responseId=wse_abc");
  });
});

describe("preflight redaction boundaries", () => {
  it("bounds the preflight query metadata at 2000 characters with redaction before truncation", async () => {
    // The secret is configured so redaction replaces it before truncation.
    const secret = "wse-preflight-query-boundary-" + "q".repeat(30);
    setTestEnv({ [TEST_ENV_NAMES.exaApiKeyEnv]: secret });
    install([]);

    let thrown: unknown;
    try {
      // The query crosses the 2000-character cutoff; depth validation fails so
      // the record keeps only the bounded query metadata.
      await executeWebSearch(
        { query: "a".repeat(1_900) + secret + "b".repeat(600), depth: "extreme" },
        undefined,
        { config: config() },
      );
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("depth must be one of: standard, deep"));

    const record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.category, "invalid_input");
    assert.equal(typeof record.metadata.query, "string");
    assert.ok(record.metadata.query.length <= 2_000);
    assert.equal(record.metadata.query.endsWith("[truncated at 2000 characters]"), true);
    // The complete secret was replaced before truncation, so no fragment survives.
    assert.ok(!record.metadata.query.includes(secret));
    assert.ok(record.metadata.query.includes(`[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`));
    expectNoSecretFragments(JSON.stringify(record), secret);
  });

  it("replaces a secret crossing the string cutoff in a persisted preflight error", async () => {
    // The URL scheme is echoed verbatim into the URL-normalization error, so
    // a secret-shaped scheme crosses the 500-character diagnostic cutoff.
    const schemeSecret = "wse-preflight-boundary-" + "c".repeat(37);
    setTestEnv({ [TEST_ENV_NAMES.exaApiKeyEnv]: schemeSecret });
    install([]);

    let thrown: unknown;
    try {
      await executeFetchContents({ uris: [`q`.repeat(440) + `${schemeSecret}://host/path`] }, undefined, {
        config: config(),
      });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("Unsupported URL protocol"));
    assert.ok((thrown as Error).message.includes("Diagnostic responseId="));

    const record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.tool, "fetch_contents");
    assert.equal(record.phase, "preflight");
    assert.equal(record.category, "invalid_input");
    assert.ok(record.error.length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(record.error.includes(`[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`));
    assert.ok(!record.error.includes(schemeSecret));
    expectNoSecretFragments(record.error, schemeSecret);
  });

  it("replaces a complete secret inside a persisted preflight error", async () => {
    const secret = "wse-preflight-complete-boundary-7c1d";
    setTestEnv({ [TEST_ENV_NAMES.exaApiKeyEnv]: secret });
    await writePreflightDiagnostic({
      tool: "fetch_contents",
      category: "invalid_input",
      error: new Error(`validation failed after seeing ${secret}`),
      responseId: "wse_preflight_boundary_0123456789",
      settings: { cacheDir, rawResponseTtlMs: TEST_TTL_MS, envNames: {
        googleCloudApiKeyEnv: TEST_ENV_NAMES.googleCloudApiKeyEnv,
        parallelApiKeyEnv: TEST_ENV_NAMES.parallelApiKeyEnv,
        exaApiKeyEnv: TEST_ENV_NAMES.exaApiKeyEnv,
        firecrawlApiKeyEnv: TEST_ENV_NAMES.firecrawlApiKeyEnv,
      } },
    });

    const record = JSON.parse(await readFile(responsePath(cacheDir, "wse_preflight_boundary_0123456789"), "utf8"));
    assert.ok(record.error.includes(`[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`));
    assert.ok(!record.error.includes(secret));
    expectNoSecretFragments(record.error, secret);
  });
});

describe("operational failures are never invalid input", () => {
  async function expectNoStoredRecords(): Promise<void> {
    try {
      const files = await readdir(join(cacheDir, "responses"));
      assert.deepEqual(files, []);
    } catch (error) {
      // No responses directory at all also proves no record was persisted.
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  it("rethrows corrupt cache JSON unchanged without a preflight record or suffix", async () => {
    await mkdir(join(cacheDir, "contents"), { recursive: true });
    const { contentPath } = await import("../src/storage.js");
    const { cacheKeyForUrl } = await import("../src/url.js");
    await writeFile(contentPath(cacheDir, cacheKeyForUrl("https://example.com/a")), "{corrupt json", "utf8");
    install([]);

    let thrown: unknown;
    try {
      await executeFetchContents({ uris: ["https://example.com/a"] }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof SyntaxError);
    assert.doesNotMatch((thrown as Error).message, /Diagnostic responseId=/);
    assert.ok(!(thrown as Error).message.includes("uris must be"));
    await expectNoStoredRecords();
  });

  it("rethrows non-ENOENT cache read failures unchanged without a preflight record", async () => {
    // A file where the contents directory belongs makes every cache read fail
    // with ENOTDIR instead of ENOENT.
    await writeFile(join(cacheDir, "contents"), "not a directory", "utf8");
    install([]);

    let thrown: unknown;
    try {
      await executeFetchContents({ uris: ["https://example.com/a"] }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error);
    assert.equal((thrown as NodeJS.ErrnoException).code, "ENOTDIR");
    assert.doesNotMatch((thrown as Error).message, /Diagnostic responseId=/);
    await expectNoStoredRecords();
  });

  it("rethrows cache write failures unchanged after provider work succeeded", async () => {
    // maxAgeHours 0 skips every cache read; a directory where the second
    // URL's cache file belongs then fails only the cache write, with the
    // same errno for root and non-root runners.
    const { contentPath } = await import("../src/storage.js");
    const { cacheKeyForUrl } = await import("../src/url.js");
    await mkdir(contentPath(cacheDir, cacheKeyForUrl("https://example.com/b")), { recursive: true });
    install([jsonResponse(scrapeSuccess("# A", "https://example.com/a")), jsonResponse(scrapeSuccess("# B", "https://example.com/b"))]);
    let thrown: unknown;
    try {
      await executeFetchContents(
        { uris: ["https://example.com/a", "https://example.com/b"], maxAgeHours: 0 },
        undefined,
        { config: config() },
      );
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error);
    assert.equal((thrown as NodeJS.ErrnoException).code, "EISDIR");
    assert.doesNotMatch((thrown as Error).message, /Diagnostic responseId=/);
    assert.ok(!(thrown as Error).message.includes("uris must be"));
    await expectNoStoredRecords();
  });

  it("still records pure validation and URL-normalization failures as invalid input", async () => {
    install([]);
    let thrown: unknown;
    try {
      await executeFetchContents({ uris: ["ftp://example.com/a"] }, undefined, { config: config() });
    } catch (error) {
      thrown = error;
    }
    assert.ok((thrown as Error).message.includes("Unsupported URL protocol: ftp:"));

    const record = await readRecord(responseIdFromError(thrown));
    assert.equal(record.phase, "preflight");
    assert.equal(record.category, "invalid_input");
    assert.deepEqual(record.attempts, []);
    assert.deepEqual(record.metadata, { urlCount: 1 });
  });
});

describe("canonical dispatch order", () => {
  const FROZEN_MS = 1_750_000_000_000;

  it("keeps stored order A,B when A and B share timestamps and B completes first", async () => {
    const realNow = Date.now;
    Date.now = () => FROZEN_MS;
    let releaseA: (() => void) | undefined;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    const dispatches: string[] = [];
    install(async (call) => {
      dispatches.push(call.body.url);
      if (call.body.url === "https://example.com/a") {
        await gateA;
        return jsonResponse(scrapeSuccess("# A", "https://example.com/a"));
      }
      return jsonResponse(scrapeSuccess("# B", "https://example.com/b"));
    });
    try {
      const pending = executeFetchContents(
        { uris: ["https://example.com/a", "https://example.com/b"] },
        undefined,
        { config: config() },
      );
      // B completes while A is still in flight; completion push order is B,A.
      await new Promise((resolve) => setTimeout(resolve, 25));
      releaseA!();
      const result = await pending;

      assert.deepEqual(dispatches, ["https://example.com/a", "https://example.com/b"]);
      const record = await readRecord(result.details!.responseId as string);
      assert.deepEqual(record.attempts.map((attempt: any) => attempt.urls[0]), [
        "https://example.com/a",
        "https://example.com/b",
      ]);
      // Equal frozen timestamps cannot be the tie-breaker: order came from dispatch.
      assert.equal(new Set(record.attempts.map((attempt: any) => attempt.requestStartedAt)).size, 1);
      assert.deepEqual(result.details!.attemptProviders, ["firecrawl_scrape", "firecrawl_scrape"]);
      assert.ok(!JSON.stringify(record).includes("dispatchOrdinal"));
    } finally {
      Date.now = realNow;
    }
  });

  it("keeps every Firecrawl attempt before the Exa fallback regardless of completion order", async () => {
    const realNow = Date.now;
    Date.now = () => FROZEN_MS;
    let releaseA: (() => void) | undefined;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    install(async (call) => {
      if (call.url === FIRECRAWL_SCRAPE_URL && call.body.url === "https://example.com/a") {
        await gateA;
        return jsonResponse(scrapeSuccess("# A", "https://example.com/a"));
      }
      if (call.url === FIRECRAWL_SCRAPE_URL) return jsonResponse({ success: false, error: "paywall" }, 402);
      if (call.url === EXA_CONTENTS_URL) return jsonResponse(exaContentsSuccess(["https://example.com/b"]));
      throw new Error(`unexpected fetch call ${call.url}`);
    });
    try {
      const pending = executeFetchContents(
        { uris: ["https://example.com/a", "https://example.com/b"] },
        undefined,
        { config: config() },
      );
      await new Promise((resolve) => setTimeout(resolve, 25));
      releaseA!();
      const result = await pending;

      const record = await readRecord(result.details!.responseId as string);
      assert.deepEqual(record.attempts.map((attempt: any) => [attempt.provider, ...attempt.urls]), [
        ["firecrawl_scrape", "https://example.com/a"],
        ["firecrawl_scrape", "https://example.com/b"],
        ["exa_contents", "https://example.com/b"],
      ]);
      assert.equal(new Set(record.attempts.map((attempt: any) => attempt.requestStartedAt)).size, 1);
      assert.deepEqual(result.details!.attemptProviders, ["firecrawl_scrape", "firecrawl_scrape", "exa_contents"]);
    } finally {
      Date.now = realNow;
    }
  });
});

describe("web_search and web_code_search stored record bounds", () => {
  it("bounds and redacts persisted web_search attempts and legacy mirrors", async () => {
    const googleSecret = "wse-google-cross-boundary-" + "g".repeat(176);
    setTestEnv({ [TEST_ENV_NAMES.googleCloudApiKeyEnv]: googleSecret });
    const exaBody = cleanGroundingBody("Exa grounded answer.") as Record<string, any>;
    exaBody.leak = `upstream saw ${googleSecret}`;
    install([
      new Response("g".repeat(19_900) + googleSecret, { status: 429, statusText: "Too Many Requests" }),
      jsonResponse(exaBody),
    ]);

    const result = await executeWebSearch({ query: "boundary grounded query" }, undefined, { config: config() });

    const serialized = await readRecordFile(result.details!.responseId as string);
    assert.ok(!serialized.includes(googleSecret));
    assert.ok(!serialized.includes(TEST_KEYS.parallel));
    expectNoSecretFragments(serialized, googleSecret);
    const record = JSON.parse(serialized);
    assert.equal(record.attempts.length, 2);
    const parallel = record.attempts[0];
    assert.ok(parallel.rawResponse.bodyText.length <= DIAGNOSTIC_MAX_BODY_CHARS);
    assert.ok(parallel.rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.googleCloudApiKeyEnv}]`));
    assert.equal(parallel.rawResponse.bodyJson, undefined);
    assert.equal(parallel.rawRequest.headers["x-goog-api-key"], `[REDACTED_${TEST_ENV_NAMES.googleCloudApiKeyEnv}]`);
    // The serialized request body keeps the nested partner key only as a label.
    assert.equal(typeof parallel.rawRequest.body, "string");
    assert.ok(parallel.rawRequest.body.includes(`[REDACTED_${TEST_ENV_NAMES.parallelApiKeyEnv}]`));
    // Legacy mirrors derive from the bounded attempts and add no raw copies.
    assert.equal(record.response.bodyJson, undefined);
    assert.ok(record.response.bodyText.length <= DIAGNOSTIC_MAX_BODY_CHARS);
    assert.deepEqual(record.primary, parallel);
    assert.equal(record.fallback.provider, "gemini-exa-grounding");
    assert.ok(record.fallback.rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.googleCloudApiKeyEnv}]`));
  });

  it("bounds and redacts persisted web_code_search attempts", async () => {
    const firecrawlSecret = "wse-code-cross-boundary-" + "c".repeat(177);
    setTestEnv({ [TEST_ENV_NAMES.firecrawlApiKeyEnv]: firecrawlSecret });
    install([
      new Response("f".repeat(19_900) + firecrawlSecret, {
        status: 500,
        statusText: "s".repeat(460) + firecrawlSecret,
        headers: { "x-note": "h".repeat(460) + firecrawlSecret },
      }),
      jsonResponse({ response: "const schema = z.object({ a: z.string() });", resultsCount: 12, requestId: "req-9" }),
    ]);

    const result = await executeWebCodeSearch(
      { query: "How do I validate a request body with Zod?", focus: "developer_sources" },
      undefined,
      { config: config() },
    );

    const serialized = await readRecordFile(result.details!.responseId as string);
    assert.ok(!serialized.includes(firecrawlSecret));
    expectNoSecretFragments(serialized, firecrawlSecret);
    const record = JSON.parse(serialized);
    assert.equal(record.attempts.length, 2);
    const firecrawl = record.attempts[0];
    assert.ok(firecrawl.rawResponse.bodyText.length <= DIAGNOSTIC_MAX_BODY_CHARS);
    assert.ok(firecrawl.rawResponse.bodyText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.equal(firecrawl.rawResponse.bodyJson, undefined);
    assert.ok(firecrawl.rawResponse.statusText.length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(firecrawl.rawResponse.statusText.includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.ok(firecrawl.rawResponse.headers["x-note"].length <= DIAGNOSTIC_MAX_STRING_CHARS);
    assert.ok(firecrawl.rawResponse.headers["x-note"].includes(`[REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`));
    assert.equal(firecrawl.rawRequest.headers.Authorization, `Bearer [REDACTED_${TEST_ENV_NAMES.firecrawlApiKeyEnv}]`);
    const exaCode = record.attempts[1];
    assert.equal(exaCode.rawRequest.headers["x-api-key"], `[REDACTED_${TEST_ENV_NAMES.exaApiKeyEnv}]`);
    assert.equal(typeof exaCode.rawRequest.body, "string");
    assert.deepEqual(JSON.parse(exaCode.rawRequest.body), {
      query: "How do I validate a request body with Zod?",
      tokensNum: "dynamic",
    });
    assert.equal(record.selectedProvider, "exa-code");
  });
});
