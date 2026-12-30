import { describe, expect, it } from "bun:test";
import { configFromRaw, DEFAULT_CONFIG, expandHome } from "../src/config.js";

describe("config defaults", () => {
  it("uses the documented provider-neutral defaults", () => {
    const config = configFromRaw({});

    expect(config.googleAuth).toEqual({ authMode: "apiKey" });
    expect(config.googleCloudApiKeyEnv).toBe("GOOGLE_CLOUD_API_KEY");
    expect(config.parallelApiKeyEnv).toBe("PARALLEL_API_KEY");
    expect(config.exaApiKeyEnv).toBe("EXA_API_KEY");
    expect(config.firecrawlApiKeyEnv).toBe("FIRECRAWL_API_KEY");
    expect(config.tavilyApiKeyEnv).toBe("TAVILY_API_KEY");
    expect(config.model).toBe("gemini-helium");
    expect(config.webSearch.defaultDepth).toBe("standard");
    expect(config.webSearch.parallel).toEqual({ standardMode: "basic", deepMode: "advanced" });
    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 5, maxHighlightCharacters: 2000 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 10, maxHighlightCharacters: 4000 });
    expect(config.webSearch.tavily.standard).toEqual({ searchDepth: "basic", maxResults: 5 });
    expect(config.webSearch.tavily.deep).toEqual({ searchDepth: "advanced", maxResults: 10 });
    expect(config.codeSearch.firecrawl).toEqual({ k: 10, passages: 2 });
    expect(config.codeSearch.exaCode.tokensNum).toBe("dynamic");
    expect(config.contents).toEqual({ defaultMaxAgeHours: 24, concurrency: 3, scrapeTimeoutMs: 60_000 });
    expect(config.rawResponseTtlMs).toBe(DEFAULT_CONFIG.rawResponseTtlMs);
    expect(config.contentCacheTtlMs).toBe(DEFAULT_CONFIG.contentCacheTtlMs);
    expect(config.cacheDir).toBe(expandHome("~/.pi/web_search_cache"));
  });

  it("uses the gcloud command by default and accepts an explicit command name", () => {
    const google = {
      authMode: "gcloud", project: "search-test", accountSha256: "a".repeat(64), configDir: "/tmp/search",
    };
    const expected = { ...google, location: "global", executable: "gcloud" };
    expect(configFromRaw({ google }).googleAuth).toEqual(expected);
    expect(configFromRaw({ google: { ...google, executable: "gcloud" } }).googleAuth).toEqual(expected);
  });

  it("expands isolated gcloud paths independently of the current directory and defaults to global", () => {
    const google = {
      authMode: "gcloud", project: "search-test", accountSha256: "a".repeat(64),
      configDir: "~/.config/search", executable: "~/sdk/bin/gcloud",
    } as const;
    expect(configFromRaw({ google }).googleAuth).toEqual({
      ...google, location: "global", configDir: expandHome(google.configDir), executable: expandHome(google.executable),
    });
    for (const invalid of [
      { authMode: "unknown" }, { project: undefined }, { project: "../another" }, { location: "us" },
      { configDir: "." }, { executable: "./gcloud" }, { executable: "other" }, { executable: "" },
      { executable: null }, { executable: 1 }, { accountSha256: "" },
    ]) {
      expect(() => configFromRaw({ google: { ...google, ...invalid } })).toThrow(/google\./);
    }
    expect(configFromRaw({ google: { authMode: "apiKey" } }).googleAuth).toEqual({ authMode: "apiKey" });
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

    expect(config.googleCloudApiKeyEnv).toBe("GOOGLE_ALT");
    expect(config.parallelApiKeyEnv).toBe("PARALLEL_ALT");
    expect(config.exaApiKeyEnv).toBe("EXA_ALT");
    expect(config.firecrawlApiKeyEnv).toBe("FIRECRAWL_ALT");
    expect(config.tavilyApiKeyEnv).toBe("TAVILY_ALT");
    expect(config.model).toBe("gemini-3.5-pro");
    expect(config.webSearch.defaultDepth).toBe("deep");
    expect(config.webSearch.parallel.standardMode).toBe("advanced");
    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 3, maxHighlightCharacters: 900 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
    expect(config.webSearch.tavily.standard).toEqual({ searchDepth: "advanced", maxResults: 3 });
    expect(config.webSearch.tavily.deep).toEqual({ searchDepth: "basic", maxResults: 20 });
    expect(config.codeSearch.exaCode.tokensNum).toBe(2000);
    expect(config.contents.defaultMaxAgeHours).toBe(48);
    expect(config.contents.concurrency).toBe(6);
    expect(config.cacheDir).toBe("/tmp/alt-cache");
    expect(config.rawResponseTtlMs).toBe(1000);
    expect(config.contentCacheTtlMs).toBe(2000);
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

    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 3, maxHighlightCharacters: 900 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
  });

  it.each([undefined, null, "", "auto", "lite", "instant", "neural", "deep", "AUTO", 42, {}])(
    "normalizes missing or invalid Exa type %j to fast without changing numeric budgets",
    (type) => {
      const config = configFromRaw({
        webSearch: {
          exaGrounding: {
            standard: { type, numResults: 3, maxHighlightCharacters: 900 },
            deep: { type, numResults: 20, maxHighlightCharacters: 8000 },
          },
        },
      });

      expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 3, maxHighlightCharacters: 900 });
      expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 20, maxHighlightCharacters: 8000 });
    },
  );

  it("silently falls back to the per-depth Tavily defaults for invalid fields", () => {
    const config = configFromRaw({
      webSearch: {
        tavily: {
          standard: { searchDepth: "turbo", maxResults: 21 },
          deep: { searchDepth: null, maxResults: 0 },
        },
      },
    });

    expect(config.webSearch.tavily.standard).toEqual({ searchDepth: "basic", maxResults: 5 });
    expect(config.webSearch.tavily.deep).toEqual({ searchDepth: "advanced", maxResults: 10 });
    // Boundary values stay honored.
    const boundary = configFromRaw({
      webSearch: { tavily: { standard: { searchDepth: "advanced", maxResults: 1 }, deep: { searchDepth: "basic", maxResults: 20 } } },
    });
    expect(boundary.webSearch.tavily.standard).toEqual({ searchDepth: "advanced", maxResults: 1 });
    expect(boundary.webSearch.tavily.deep).toEqual({ searchDepth: "basic", maxResults: 20 });
    // Non-integer or non-numeric maxResults values fall back too.
    const fractional = configFromRaw({ webSearch: { tavily: { standard: { maxResults: 2.5 }, deep: { maxResults: "10" } } } });
    expect(fractional.webSearch.tavily.standard.maxResults).toBe(5);
    expect(fractional.webSearch.tavily.deep.maxResults).toBe(10);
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

    expect(config.googleCloudApiKeyEnv).toBe("LEGACY_GOOGLE");
    expect(config.exaApiKeyEnv).toBe("LEGACY_EXA");
    expect(config.model).toBe("gemini-3.5-flash-legacy");
    expect(config.cacheDir).toBe("/tmp/legacy-cache");
    expect(config.rawResponseTtlMs).toBe(1111);
    expect(config.contentCacheTtlMs).toBe(2222);
    // The legacy single Exa budget covered every grounding request, so it
    // continues to load for both depth budgets.
    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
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

    expect(config.model).toBe("configured-model");
    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 4, maxHighlightCharacters: 1200 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 12, maxHighlightCharacters: 5000 });
  });

  it.each(["auto", "fast"])("ignores the legacy searchType value %s", (searchType) => {
    const config = configFromRaw({ geminiExaGrounding: { searchType } });
    expect(config.webSearch.exa.standard).toEqual({ type: "fast", numResults: 5, maxHighlightCharacters: 2000 });
    expect(config.webSearch.exa.deep).toEqual({ type: "fast", numResults: 10, maxHighlightCharacters: 4000 });

    const legacyBudget = configFromRaw({ geminiExaGrounding: { searchType, numResults: 7, maxHighlightCharacters: 1500 } });
    expect(legacyBudget.webSearch.exa.standard).toEqual({ type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
    expect(legacyBudget.webSearch.exa.deep).toEqual({ type: "fast", numResults: 7, maxHighlightCharacters: 1500 });
  });

  it.each([
    { numResults: 7 },
    { numResults: 7, maxHighlightCharacters: -1 },
    { maxHighlightCharacters: 1500 },
    { numResults: 0, maxHighlightCharacters: 1500 },
  ])("keeps legacy single-budget numeric fallbacks for %j", (budget) => {
    const config = configFromRaw({
      geminiExaGrounding: { ...budget, searchType: "fast" },
      webSearch: { exaGrounding: { standard: { type: "instant" }, deep: {} } },
    });
    const expected = {
      type: "fast" as const,
      numResults: budget.numResults === 7 ? 7 : 5,
      maxHighlightCharacters: budget.maxHighlightCharacters === 1500 ? 1500 : 2000,
    };
    expect(config.webSearch.exa.standard).toEqual(expected);
    expect(config.webSearch.exa.deep).toEqual(expected);
  });

  it("falls back to defaults for invalid enum and range values", () => {
    const config = configFromRaw({
      webSearch: { defaultDepth: "extreme", parallel: { standardMode: "turbo" } },
      contents: { defaultMaxAgeHours: 999, concurrency: -1 },
    });

    expect(config.webSearch.defaultDepth).toBe("standard");
    expect(config.webSearch.parallel.standardMode).toBe("basic");
    expect(config.contents.defaultMaxAgeHours).toBe(24);
    expect(config.contents.concurrency).toBe(3);
  });

  it("honors configured concurrency only for integers 1 through 10", () => {
    expect(configFromRaw({ contents: { concurrency: 1 } }).contents.concurrency).toBe(1);
    expect(configFromRaw({ contents: { concurrency: 5 } }).contents.concurrency).toBe(5);
    expect(configFromRaw({ contents: { concurrency: 10 } }).contents.concurrency).toBe(10);
    // Values outside the 1..10 integer range fall back to the default 3,
    // matching the project's silent-fallback config pattern.
    expect(configFromRaw({ contents: { concurrency: 11 } }).contents.concurrency).toBe(3);
    expect(configFromRaw({ contents: { concurrency: 0 } }).contents.concurrency).toBe(3);
    expect(configFromRaw({ contents: { concurrency: -1 } }).contents.concurrency).toBe(3);
    expect(configFromRaw({ contents: { concurrency: 2.5 } }).contents.concurrency).toBe(3);
    expect(configFromRaw({ contents: { concurrency: "3" } }).contents.concurrency).toBe(3);
    expect(configFromRaw({ contents: { concurrency: null } }).contents.concurrency).toBe(3);
    expect(configFromRaw({}).contents.concurrency).toBe(3);
  });
});
