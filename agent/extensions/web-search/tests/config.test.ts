import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { configFromRaw, DEFAULT_CONFIG, expandHome } from "../src/config.js";

describe("config defaults", () => {
  it("uses the documented provider-neutral defaults", () => {
    const config = configFromRaw({});

    assert.deepEqual(config.googleAuth, { authMode: "apiKey" });
    assert.equal(config.googleCloudApiKeyEnv, "GOOGLE_CLOUD_API_KEY");
    assert.equal(config.parallelApiKeyEnv, "PARALLEL_API_KEY");
    assert.equal(config.exaApiKeyEnv, "EXA_API_KEY");
    assert.equal(config.firecrawlApiKeyEnv, "FIRECRAWL_API_KEY");
    assert.equal(config.tavilyApiKeyEnv, "TAVILY_API_KEY");
    assert.equal(config.model, "gemini-helium");
    assert.equal(config.webSearch.defaultDepth, "standard");
    assert.deepEqual(config.webSearch.parallel, { standardMode: "basic", deepMode: "advanced" });
    assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 5, maxHighlightCharacters: 2000 });
    assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 10, maxHighlightCharacters: 4000 });
    assert.deepEqual(config.webSearch.tavily.standard, { searchDepth: "basic", maxResults: 5 });
    assert.deepEqual(config.webSearch.tavily.deep, { searchDepth: "advanced", maxResults: 10 });
    assert.deepEqual(config.codeSearch.firecrawl, { k: 10, passages: 2 });
    assert.equal(config.codeSearch.exaCode.tokensNum, "dynamic");
    assert.deepEqual(config.contents, { defaultMaxAgeHours: 24, concurrency: 3, scrapeTimeoutMs: 60_000 });
    assert.equal(config.rawResponseTtlMs, DEFAULT_CONFIG.rawResponseTtlMs);
    assert.equal(config.contentCacheTtlMs, DEFAULT_CONFIG.contentCacheTtlMs);
    assert.equal(config.cacheDir, expandHome("~/.pi/web_search_cache"));
  });

  it("uses the gcloud command by default and accepts an explicit command name", () => {
    const google = {
      authMode: "gcloud", project: "search-test", accountSha256: "a".repeat(64), configDir: "/tmp/search",
    };
    const expected = { ...google, location: "global", executable: "gcloud" };
    assert.deepEqual(configFromRaw({ google }).googleAuth, expected);
    assert.deepEqual(configFromRaw({ google: { ...google, executable: "gcloud" } }).googleAuth, expected);
  });

  it("expands isolated gcloud paths independently of the current directory and defaults to global", () => {
    const google = {
      authMode: "gcloud", project: "search-test", accountSha256: "a".repeat(64),
      configDir: "~/.config/search", executable: "~/sdk/bin/gcloud",
    } as const;
    assert.deepEqual(configFromRaw({ google }).googleAuth, {
      ...google, location: "global", configDir: expandHome(google.configDir), executable: expandHome(google.executable),
    });
    for (const invalid of [
      { authMode: "unknown" }, { project: undefined }, { project: "../another" }, { location: "us" },
      { configDir: "." }, { executable: "./gcloud" }, { executable: "other" }, { executable: "" },
      { executable: null }, { executable: 1 }, { accountSha256: "" },
    ]) {
      assert.throws(() => configFromRaw({ google: { ...google, ...invalid } }), /google\./);
    }
    assert.deepEqual(configFromRaw({ google: { authMode: "apiKey" } }).googleAuth, { authMode: "apiKey" });
  });

  it("loads the new provider-neutral sections", () => {
    const config = configFromRaw({
      google: { cloudApiKeyEnv: "GOOGLE_ALT" },
      parallel: { apiKeyEnv: "PARALLEL_ALT" },
      exa: { apiKeyEnv: "EXA_ALT" },
      firecrawl: { apiKeyEnv: "FIRECRAWL_ALT" },
      tavily: { apiKeyEnv: "TAVILY_ALT" },
      webSearch: {
        model: "gemini-3.5-pro",
        defaultDepth: "deep",
        parallel: { standardMode: "advanced", deepMode: "basic" },
        exaGrounding: {
          standard: { type: "fast", numResults: 3, maxHighlightCharacters: 900 },
          deep: { type: "fast", numResults: 20, maxHighlightCharacters: 8000 },
        },
        tavily: {
          standard: { searchDepth: "advanced", maxResults: 3 },
          deep: { searchDepth: "basic", maxResults: 20 },
        },
      },
      codeSearch: { firecrawl: { k: 5, passages: 1 }, exaCode: { tokensNum: 2000 } },
      contents: { defaultMaxAgeHours: 48, concurrency: 6, scrapeTimeoutMs: 30_000 },
      cache: { dir: "/tmp/alt-cache", rawResponseTtlMs: 1000, contentCacheTtlMs: 2000 },
    });

    assert.equal(config.googleCloudApiKeyEnv, "GOOGLE_ALT");
    assert.equal(config.parallelApiKeyEnv, "PARALLEL_ALT");
    assert.equal(config.exaApiKeyEnv, "EXA_ALT");
    assert.equal(config.firecrawlApiKeyEnv, "FIRECRAWL_ALT");
    assert.equal(config.tavilyApiKeyEnv, "TAVILY_ALT");
    assert.equal(config.model, "gemini-3.5-pro");
    assert.equal(config.webSearch.defaultDepth, "deep");
    assert.equal(config.webSearch.parallel.standardMode, "advanced");
    assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 3, maxHighlightCharacters: 900 });
    assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
    assert.deepEqual(config.webSearch.tavily.standard, { searchDepth: "advanced", maxResults: 3 });
    assert.deepEqual(config.webSearch.tavily.deep, { searchDepth: "basic", maxResults: 20 });
    assert.equal(config.codeSearch.exaCode.tokensNum, 2000);
    assert.equal(config.contents.defaultMaxAgeHours, 48);
    assert.equal(config.contents.concurrency, 6);
    assert.equal(config.cacheDir, "/tmp/alt-cache");
    assert.equal(config.rawResponseTtlMs, 1000);
    assert.equal(config.contentCacheTtlMs, 2000);
  });

  it("loads explicit Exa type fast for both depths", () => {
    const config = configFromRaw({
      webSearch: {
        exaGrounding: {
          standard: { type: "fast", numResults: 3, maxHighlightCharacters: 900 },
          deep: { type: "fast", numResults: 20, maxHighlightCharacters: 8000 },
        },
      },
    });

    assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 3, maxHighlightCharacters: 900 });
    assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
  });

  for (const type of [undefined, null, "", "auto", "lite", "instant", "neural", "deep", "AUTO", 42, {}]) {
    it(`normalizes missing or invalid Exa type ${JSON.stringify(type)} to fast without changing numeric budgets`, () => {
      const config = configFromRaw({
        webSearch: {
          exaGrounding: {
            standard: { type, numResults: 3, maxHighlightCharacters: 900 },
            deep: { type, numResults: 20, maxHighlightCharacters: 8000 },
          },
        },
      });

      assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 3, maxHighlightCharacters: 900 });
      assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
    });
  }

  it("silently falls back to the per-depth Tavily defaults for invalid fields", () => {
    const config = configFromRaw({
      webSearch: {
        tavily: {
          standard: { searchDepth: "turbo", maxResults: 21 },
          deep: { searchDepth: null, maxResults: 0 },
        },
      },
    });

    assert.deepEqual(config.webSearch.tavily.standard, { searchDepth: "basic", maxResults: 5 });
    assert.deepEqual(config.webSearch.tavily.deep, { searchDepth: "advanced", maxResults: 10 });
    // Boundary values stay honored.
    const boundary = configFromRaw({
      webSearch: { tavily: { standard: { searchDepth: "advanced", maxResults: 1 }, deep: { searchDepth: "basic", maxResults: 20 } } },
    });
    assert.deepEqual(boundary.webSearch.tavily.standard, { searchDepth: "advanced", maxResults: 1 });
    assert.deepEqual(boundary.webSearch.tavily.deep, { searchDepth: "basic", maxResults: 20 });
    // Non-integer or non-numeric maxResults values fall back too.
    const fractional = configFromRaw({ webSearch: { tavily: { standard: { maxResults: 2.5 }, deep: { maxResults: "10" } } } });
    assert.equal(fractional.webSearch.tavily.standard.maxResults, 5);
    assert.equal(fractional.webSearch.tavily.deep.maxResults, 10);
  });
});

describe("legacy config compatibility", () => {
  it("keeps loading legacy google, exa, and geminiExaGrounding settings", () => {
    const config = configFromRaw({
      google: { cloudApiKeyEnv: "LEGACY_GOOGLE" },
      exa: { apiKeyEnv: "LEGACY_EXA" },
      geminiExaGrounding: {
        model: "gemini-3.5-flash-legacy",
        cacheDir: "/tmp/legacy-cache",
        rawResponseTtlMs: 1111,
        contentCacheTtlMs: 2222,
        numResults: 7,
        maxHighlightCharacters: 1500,
      },
    });

    assert.equal(config.googleCloudApiKeyEnv, "LEGACY_GOOGLE");
    assert.equal(config.exaApiKeyEnv, "LEGACY_EXA");
    assert.equal(config.model, "gemini-3.5-flash-legacy");
    assert.equal(config.cacheDir, "/tmp/legacy-cache");
    assert.equal(config.rawResponseTtlMs, 1111);
    assert.equal(config.contentCacheTtlMs, 2222);
    // The legacy single Exa budget covered every grounding request, so it
    // continues to load for both depth budgets.
    assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
    assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
  });

  it("prefers the new exaGrounding section over the legacy budget", () => {
    const config = configFromRaw({
      geminiExaGrounding: { model: "legacy-model", numResults: 7, maxHighlightCharacters: 1500 },
      webSearch: {
        model: "configured-model",
        exaGrounding: {
          standard: { type: "fast", numResults: 4, maxHighlightCharacters: 1200 },
          deep: { type: "fast", numResults: 12, maxHighlightCharacters: 5000 },
        },
      },
    });

    assert.equal(config.model, "configured-model");
    assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 4, maxHighlightCharacters: 1200 });
    assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 12, maxHighlightCharacters: 5000 });
  });

  for (const searchType of ["auto", "fast"]) {
    it(`ignores the legacy searchType value ${JSON.stringify(searchType)}`, () => {
      const config = configFromRaw({ geminiExaGrounding: { searchType } });
      assert.deepEqual(config.webSearch.exa.standard, { type: "fast", numResults: 5, maxHighlightCharacters: 2000 });
      assert.deepEqual(config.webSearch.exa.deep, { type: "fast", numResults: 10, maxHighlightCharacters: 4000 });

      const legacyBudget = configFromRaw({ geminiExaGrounding: { searchType, numResults: 7, maxHighlightCharacters: 1500 } });
      assert.deepEqual(legacyBudget.webSearch.exa.standard, { type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
      assert.deepEqual(legacyBudget.webSearch.exa.deep, { type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
    });
  }

  for (const budget of [
    { numResults: 7 },
    { numResults: 7, maxHighlightCharacters: -1 },
    { maxHighlightCharacters: 1500 },
    { numResults: 0, maxHighlightCharacters: 1500 },
  ]) {
    it(`keeps legacy single-budget numeric fallbacks for ${JSON.stringify(budget)}`, () => {
      const config = configFromRaw({
        geminiExaGrounding: { ...budget, searchType: "fast" },
        webSearch: { exaGrounding: { standard: { type: "instant" }, deep: {} } },
      });
      const expected = {
        type: "fast" as const,
        numResults: budget.numResults === 7 ? 7 : 5,
        maxHighlightCharacters: budget.maxHighlightCharacters === 1500 ? 1500 : 2000,
      };
      assert.deepEqual(config.webSearch.exa.standard, expected);
      assert.deepEqual(config.webSearch.exa.deep, expected);
    });
  }

  it("falls back to defaults for invalid enum and range values", () => {
    const config = configFromRaw({
      webSearch: { defaultDepth: "extreme", parallel: { standardMode: "turbo" } },
      contents: { defaultMaxAgeHours: 999, concurrency: -1 },
    });

    assert.equal(config.webSearch.defaultDepth, "standard");
    assert.equal(config.webSearch.parallel.standardMode, "basic");
    assert.equal(config.contents.defaultMaxAgeHours, 24);
    assert.equal(config.contents.concurrency, 3);
  });

  it("honors configured concurrency only for integers 1 through 10", () => {
    assert.equal(configFromRaw({ contents: { concurrency: 1 } }).contents.concurrency, 1);
    assert.equal(configFromRaw({ contents: { concurrency: 5 } }).contents.concurrency, 5);
    assert.equal(configFromRaw({ contents: { concurrency: 10 } }).contents.concurrency, 10);
    // Values outside the 1..10 integer range fall back to the default 3,
    // matching the project's silent-fallback config pattern.
    assert.equal(configFromRaw({ contents: { concurrency: 11 } }).contents.concurrency, 3);
    assert.equal(configFromRaw({ contents: { concurrency: 0 } }).contents.concurrency, 3);
    assert.equal(configFromRaw({ contents: { concurrency: -1 } }).contents.concurrency, 3);
    assert.equal(configFromRaw({ contents: { concurrency: 2.5 } }).contents.concurrency, 3);
    assert.equal(configFromRaw({ contents: { concurrency: "3" } }).contents.concurrency, 3);
    assert.equal(configFromRaw({ contents: { concurrency: null } }).contents.concurrency, 3);
    assert.equal(configFromRaw({}).contents.concurrency, 3);
  });
});
