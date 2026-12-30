import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { executeWebCodeSearch } = await import("../src/tools.js");
const { responsePath } = await import("../src/storage.js");
const {
  clearTestEnv,
  jsonResponse,
  mockFetch,
  setTestEnv,
  TEST_ENV_NAMES,
  TEST_KEYS,
  testConfig,
} = await import("./helpers.js");

const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/search/developer";
const EXA_CONTEXT_URL = "https://api.exa.ai/context";

const firecrawlSuccess = {
  success: true,
  results: [
    {
      id: "doc:zod",
      type: "doc",
      url: "https://zod.dev/api",
      title: "Zod API",
      passages: [{ text: "Use z.object to validate shapes." }],
    },
  ],
  coverage: { doc: "ok" },
  reranked: true,
};

const exaCodeSuccess = { response: "const schema = z.object({ a: z.string() });", resultsCount: 12, requestId: "req-9" };

let cacheDir: string;
let restore: (() => void) | undefined;
let calls: ReturnType<typeof mockFetch>["calls"];

beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), "wse-code-search-"));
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
  calls = mock.calls;
}

const config = () => testConfig({ cacheDir });

function run(focus: "developer_sources" | "implementation_examples", signal?: AbortSignal, overrideConfig = config()) {
  return executeWebCodeSearch({ query: "How do I validate a request body with Zod?", focus }, signal, {
    config: overrideConfig,
  });
}

describe("web_code_search routing", () => {
  it("calls Firecrawl Developer first for developer_sources and stops on usable results", async () => {
    install([jsonResponse(firecrawlSuccess)]);
    const result = await run("developer_sources");

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, FIRECRAWL_URL);
    assert.equal(calls[0]!.headers.Authorization, `Bearer ${TEST_KEYS.firecrawl}`);
    assert.equal(calls[0]!.body.k, 10);
    assert.equal(calls[0]!.body.passages, 2);
    assert.equal(result.details.answerProvider, "firecrawl-developer");
    assert.equal(result.details.fallbackUsed, false);
    assert.equal(result.details.degraded, false);
    assert.equal(result.details.resultCount, 1);
    assert.deepEqual(result.details.coverage, { doc: "ok" });
    assert.equal(result.details.reranked, true);
    assert.ok(result.content[0].text.includes("Zod API"));
    assert.ok(result.content[0].text.includes("Use z.object to validate shapes."));
  });

  it("falls back to Exa Code after Firecrawl operational failure and marks degraded", async () => {
    install([jsonResponse({ success: false }, 500), jsonResponse(exaCodeSuccess)]);
    const result = await run("developer_sources");

    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, EXA_CONTEXT_URL);
    assert.equal(calls[1]!.headers["x-api-key"], TEST_KEYS.exa);
    assert.equal(result.details.answerProvider, "exa-code");
    assert.equal(result.details.fallbackUsed, true);
    assert.equal(result.details.fallbackFrom, "firecrawl-developer");
    assert.equal(result.details.degraded, true);
    assert.equal(result.details.resultCount, 12);
    assert.equal(result.details.requestId, "req-9");
    assert.ok(result.content[0].text.includes("z.object"));
  });

  it("treats zero usable Firecrawl results as an operational failure", async () => {
    install([jsonResponse({ success: true, results: [] }), jsonResponse(exaCodeSuccess)]);
    const result = await run("developer_sources");

    assert.equal(calls.length, 2);
    assert.equal(result.details.answerProvider, "exa-code");
    assert.equal(result.details.degraded, true);
  });

  it("treats Firecrawl artifacts without a URL as unusable and runs the Exa fallback", async () => {
    const urlLess = {
      success: true,
      results: [
        { id: "title-only", type: "issue", title: "No URL artifact", passages: [{ text: "Orphan passage." }] },
        { id: "passages-only", type: "doc", passages: [{ text: "Passage without a URL." }] },
      ],
    };
    install([jsonResponse(urlLess), jsonResponse(exaCodeSuccess)]);
    const result = await run("developer_sources");

    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, EXA_CONTEXT_URL);
    assert.equal(result.details.answerProvider, "exa-code");
    assert.equal(result.details.degraded, true);
    assert.equal(result.details.resultCount, 12);
    // URL-less artifacts never reach model-visible output.
    assert.ok(!result.content[0].text.includes("No URL artifact"));
    assert.ok(!result.content[0].text.includes("Orphan passage."));
    assert.ok(result.content[0].text.includes("z.object"));
  });

  it("calls Exa Code first for implementation_examples and stops on usable output", async () => {
    install([jsonResponse(exaCodeSuccess)]);
    const result = await run("implementation_examples");

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, EXA_CONTEXT_URL);
    assert.deepEqual(calls[0]!.body, { query: "How do I validate a request body with Zod?", tokensNum: "dynamic" });
    assert.equal(result.details.answerProvider, "exa-code");
    assert.equal(result.details.fallbackUsed, false);
    assert.ok(result.content[0].text.includes("z.object"));
  });

  it("falls back from Exa failure to Firecrawl restricted to doc and readme types", async () => {
    install([jsonResponse({ error: "upstream" }, 503), jsonResponse(firecrawlSuccess)]);
    const result = await run("implementation_examples");

    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, FIRECRAWL_URL);
    assert.deepEqual(calls[1]!.body.types, ["doc", "readme"]);
    assert.equal(result.details.answerProvider, "firecrawl-developer");
    assert.equal(result.details.fallbackFrom, "exa-code");
    assert.equal(result.details.degraded, false);
  });

  it("runs the restricted doc/readme Firecrawl fallback when Exa reports resultsCount 0", async () => {
    install([
      jsonResponse({ response: "Non-empty context that still reports zero results.", resultsCount: 0 }),
      jsonResponse(firecrawlSuccess),
    ]);
    const result = await run("implementation_examples");

    assert.equal(calls.length, 2);
    assert.equal(calls[1]!.url, FIRECRAWL_URL);
    assert.deepEqual(calls[1]!.body.types, ["doc", "readme"]);
    assert.equal(result.details.answerProvider, "firecrawl-developer");
    assert.equal(result.details.fallbackFrom, "exa-code");
    assert.ok(result.content[0].text.includes("Zod API"));
  });

  it("routes by focus, not by query keywords: the same query flips provider order", async () => {
    install([jsonResponse(firecrawlSuccess)]);
    await run("developer_sources");
    assert.equal(calls[0]!.url, FIRECRAWL_URL);

    install([jsonResponse(exaCodeSuccess)]);
    await run("implementation_examples");
    assert.equal(calls[0]!.url, EXA_CONTEXT_URL);
  });

  it("does not start the fallback after an abort", async () => {
    const controller = new AbortController();
    install([jsonResponse({ success: false }, 500)]);
    controller.abort();
    const result = await run("developer_sources", controller.signal);

    assert.equal(calls.length, 1);
    assert.equal(result.details.answerProvider, null);
    assert.equal(result.details.fallbackUsed, false);
  });

  it("keeps provider failures out of model-visible output", async () => {
    install([
      jsonResponse({ success: false, error: "payment required on account test-firecrawl-key" }, 402),
      jsonResponse({ error: "Exa API key test-exa-key invalid" }, 401),
    ]);
    const result = await run("developer_sources");
    const text = result.content[0].text;

    assert.ok(!text.includes("402"));
    assert.ok(!text.includes("401"));
    assert.ok(!text.includes("test-firecrawl-key"));
    assert.ok(!text.includes("test-exa-key"));
    assert.ok(text.includes("Code search could not produce results"));
    assert.deepEqual(result.details.attemptProviders, ["firecrawl-developer", "exa-code"]);
  });

  it("runs the keyless Firecrawl fallback for implementation_examples without an Exa key", async () => {
    setTestEnv({ [TEST_ENV_NAMES.exaApiKeyEnv]: undefined, [TEST_ENV_NAMES.firecrawlApiKeyEnv]: undefined });
    install([jsonResponse(firecrawlSuccess)]);
    const result = await run("implementation_examples");

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, FIRECRAWL_URL);
    assert.equal(calls[0]!.headers.Authorization, undefined);
    assert.equal(result.details.answerProvider, "firecrawl-developer");
    assert.deepEqual(result.details.attemptProviders, ["exa-code", "firecrawl-developer"]);
    assert.equal(result.details.attemptCount, 2);
  });

  it("records a skipped Exa attempt and bounded output when both providers are unavailable", async () => {
    setTestEnv({ [TEST_ENV_NAMES.exaApiKeyEnv]: undefined });
    install([jsonResponse({ success: false }, 429)]);
    const result = await run("developer_sources");

    assert.equal(calls.length, 1);
    assert.equal(result.details.answerProvider, null);
    assert.deepEqual(result.details.attemptProviders, ["firecrawl-developer", "exa-code"]);
    assert.ok(result.content[0].text.includes("Code search could not produce results"));
  });

  it("redacts Exa and Firecrawl credentials from the stored record", async () => {
    install([jsonResponse(exaCodeSuccess)]);
    const result = await run("implementation_examples");

    const stored = await readFile(responsePath(cacheDir, result.details.responseId as string), "utf8");
    assert.ok(!stored.includes(TEST_KEYS.exa));
    assert.ok(!stored.includes(TEST_KEYS.firecrawl));
    assert.ok(!stored.includes(TEST_KEYS.google));
    assert.ok(!stored.includes(TEST_KEYS.parallel));
    assert.ok(stored.includes("[REDACTED_WSE_TEST_EXA_KEY]"));
    const record = JSON.parse(stored);
    assert.equal(record.schemaVersion, 2);
    assert.equal(record.tool, "web_code_search");
    assert.equal(record.focus, "implementation_examples");
    assert.equal(record.attempts[0].rawRequest.headers["x-api-key"], "[REDACTED_WSE_TEST_EXA_KEY]");
  });
});

describe("web_code_search model-visible output cap", () => {
  it("caps an oversized Exa Code response at 50000 characters with a deterministic marker", async () => {
    const bigResponse = "const snippet = \"" + "x".repeat(120_000) + "\";";
    install([jsonResponse({ response: bigResponse, resultsCount: 12 })]);
    const result = await run("implementation_examples");

    const text = result.content[0].text;
    assert.ok(text.length <= 50_000);
    assert.ok(text.includes("[Output truncated at 50000 characters."));
    assert.equal(text.startsWith('const snippet = "xxxx'), true);
    // Provider selection and details stay unchanged by the output cap.
    assert.equal(result.details.answerProvider, "exa-code");
    assert.equal(result.details.resultCount, 12);
    assert.equal(calls.length, 1);
  });

  it("caps oversized Firecrawl artifact and passage output at 50000 characters", async () => {
    const heavyFirecrawl = {
      success: true,
      results: Array.from({ length: 30 }, (_, i) => ({
        id: `doc:${i}`,
        type: "doc",
        url: `https://example.com/docs/${i}`,
        title: `Doc ${i}`,
        passages: Array.from({ length: 6 }, (_, j) => ({ text: `passage-${i}-${j}-` + "y".repeat(900) })),
      })),
      coverage: { doc: "ok" },
    };
    install([jsonResponse(heavyFirecrawl)]);
    const result = await run("developer_sources");

    const text = result.content[0].text;
    assert.ok(text.length <= 50_000);
    assert.ok(text.includes("[Output truncated at 50000 characters."));
    assert.ok(text.includes("Doc 0"));
    assert.equal(result.details.answerProvider, "firecrawl-developer");
    assert.equal(result.details.resultCount, 30);
    assert.equal(result.details.fallbackUsed, false);
  });

  it("keeps raw provider errors out of the capped output and terminal controls out of the TUI", async () => {
    const sentinel = "WSE-CODE-OUTPUT-SENTINEL-5e11";
    const dirty = "const ok = true;\x1b[31m red \x1b[0m " + "z".repeat(60_000);
    install([
      jsonResponse({ success: false, error: `firecrawl rejected ${sentinel}` }, 402),
      jsonResponse({ response: dirty, resultsCount: 3 }),
    ]);
    const result = await run("developer_sources");

    const text = result.content[0].text;
    assert.ok(!text.includes(sentinel));
    assert.ok(!text.includes("firecrawl rejected"));
    assert.ok(!JSON.stringify(result.details).includes(sentinel));
    assert.ok(text.includes("const ok = true;"));
    assert.ok(text.length <= 50_000);
    assert.equal(result.details.answerProvider, "exa-code");

    // The TUI render path strips terminal control sequences from the output.
    const { createWebSearchResultRenderer } = await import("../src/render.js");
    const lines = createWebSearchResultRenderer("web_code_search")(result, { expanded: true }, {}, {}).render(400) as string[];
    assert.ok(!lines.join("\n").includes("\x1b"));
  });
});
