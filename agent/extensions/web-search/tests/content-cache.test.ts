import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createFailedContentEntry,
  dedupeContentMisses,
  formatContentCacheEntryForTool,
  isCacheableContentEntry,
  isContentCacheEntryUsable,
  providerForContentEntry,
} from "../src/content-cache.js";
import { parseExaContentsResults } from "../src/content-parser.js";
import type { ContentCacheEntry } from "../src/types.js";

const NOW = 1_000_000;
const HOUR_MS = 3_600_000;

function entry(overrides: Partial<ContentCacheEntry> = {}): ContentCacheEntry {
  return {
    url: "https://example.com/a",
    normalizedUrl: "https://example.com/a",
    fetchedAt: NOW - 1_000,
    expiresAt: NOW + 100_000,
    requestedMaxCharacters: 1000,
    // Zero provider allowance means the entry's age is exactly its local age.
    providerMaxAgeHours: 0,
    text: "abcdef",
    ...overrides,
  };
}

describe("fetch_contents cache policy", () => {
  it("records requested maxCharacters on parsed Exa /contents results", () => {
    const [parsed] = parseExaContentsResults({
      data: {
        results: [{ url: "https://example.com/a", title: "A", text: "abcdef" }],
        statuses: [{ id: "https://example.com/a", status: "success" }],
      },
      requestedUrls: ["https://example.com/a"],
      requestedMaxCharacters: 500,
      providerMaxAgeHours: 24,
      ttlMs: 1000,
      now: 10,
    });

    assert.equal(parsed.requestedMaxCharacters, 500);
    assert.equal(parsed.providerMaxAgeHours, 24);
    assert.equal(parsed.expiresAt, 1010);
    assert.equal(parsed.text, "abcdef");
    assert.equal(parsed.provider, "exa_contents");
    assert.deepEqual(parsed.providerStatus, { id: "https://example.com/a", status: "success" });
  });

  it("attributes URL-bearing results only to the same normalized requested URL", () => {
    const parsed = parseExaContentsResults({
      data: { results: [{ url: "https://example.com/b", title: "B", text: "b content" }] },
      requestedUrls: ["https://example.com/a", "https://example.com/b"],
      requestedMaxCharacters: 1000,
      providerMaxAgeHours: 0,
      ttlMs: 1000,
      now: 10,
    });

    // A requested only B's content: A must not receive it positionally.
    assert.equal(parsed[0].text, "");
    assert.equal(parsed[0].title, undefined);
    assert.equal(parsed[0].providerStatus, "no result matched the requested URL");
    assert.equal(isCacheableContentEntry(parsed[0]), false);
    assert.equal(parsed[1].text, "b content");
    assert.equal(parsed[1].title, "B");
  });

  it("keeps out-of-order results matched to their own requested URLs", () => {
    const parsed = parseExaContentsResults({
      data: {
        results: [
          { url: "https://example.com/b", text: "b content" },
          { url: "https://example.com/a", text: "a content" },
        ],
        statuses: [
          { id: "https://example.com/b", status: "success" },
          { id: "https://example.com/a", status: "success" },
        ],
      },
      requestedUrls: ["https://example.com/a", "https://example.com/b"],
      requestedMaxCharacters: 1000,
      providerMaxAgeHours: 24,
      ttlMs: 1000,
      now: 10,
    });

    assert.equal(parsed[0].text, "a content");
    assert.deepEqual(parsed[0].providerStatus, { id: "https://example.com/a", status: "success" });
    assert.equal(parsed[1].text, "b content");
    assert.deepEqual(parsed[1].providerStatus, { id: "https://example.com/b", status: "success" });
  });

  it("keeps positional attribution only for results without a URL identity", () => {
    const urlLess = parseExaContentsResults({
      data: { results: [{ title: "Legacy", text: "legacy content" }] },
      requestedUrls: ["https://example.com/a"],
      requestedMaxCharacters: 1000,
      providerMaxAgeHours: 24,
      ttlMs: 1000,
      now: 10,
    });
    assert.equal(urlLess[0].text, "legacy content");

    // A URL-bearing result at another request's position is never reassigned.
    const mismatched = parseExaContentsResults({
      data: { results: [{ url: "https://example.com/b", text: "b content" }] },
      requestedUrls: ["https://example.com/a"],
      requestedMaxCharacters: 1000,
      providerMaxAgeHours: 24,
      ttlMs: 1000,
      now: 10,
    });
    assert.equal(mismatched[0].text, "");
    assert.equal(isCacheableContentEntry(mismatched[0]), false);
  });

  it("never applies a single unidentified result to multiple requested URLs", () => {
    const parsed = parseExaContentsResults({
      // Exactly one result with no url, uri, or URL-like id: the old
      // positional fallback satisfied every requested URL with it.
      data: { results: [{ title: "Only", text: "unidentified body." }] },
      requestedUrls: ["https://example.com/a", "https://example.com/b"],
      requestedMaxCharacters: 1000,
      providerMaxAgeHours: 24,
      ttlMs: 1000,
      now: 10,
    });

    assert.deepEqual(parsed.map((entry) => entry.text), ["", ""]);
    assert.equal(parsed.every((entry) => entry.title === undefined), true);
    assert.equal(parsed.every((entry) => entry.providerMaxAgeHours === 24), true);
    assert.equal(parsed.every((entry) => entry.providerStatus === "no result matched the requested URL"), true);
    assert.equal(parsed.every((entry) => isCacheableContentEntry(entry)), false);
  });

  it("does not let a smaller cached response satisfy a larger request", () => {
    assert.equal(isContentCacheEntryUsable(entry({ requestedMaxCharacters: 500, text: "x".repeat(500) }), 12000, 24, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ requestedMaxCharacters: 12000, text: "x".repeat(500) }), 500, 24, NOW), true);
  });

  it("uses an entry only when its fetch age satisfies the current maxAgeHours", () => {
    const elevenHoursOld = entry({ fetchedAt: NOW - 11 * HOUR_MS });
    const twentyFiveHoursOld = entry({ fetchedAt: NOW - 25 * HOUR_MS });

    assert.equal(isContentCacheEntryUsable(elevenHoursOld, 1000, 24, NOW), true);
    assert.equal(isContentCacheEntryUsable(elevenHoursOld, 1000, 720, NOW), true);
    assert.equal(isContentCacheEntryUsable(twentyFiveHoursOld, 1000, 24, NOW), false);
    assert.equal(isContentCacheEntryUsable(twentyFiveHoursOld, 1000, 48, NOW), true);
  });

  it("rejects a 720h-provider-allowance entry for a 1h request even when locally fresh", () => {
    // The provider may have served content already 720 hours old, so a
    // locally fresh entry can never satisfy a 1h freshness request.
    const seeded = entry({ fetchedAt: NOW, providerMaxAgeHours: 720 });
    assert.equal(isContentCacheEntryUsable(seeded, 1000, 1, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ fetchedAt: NOW, providerMaxAgeHours: 1 }), 1000, 1, NOW), false);
  });

  it("checks the combined local-age-plus-provider-allowance budget with a strict boundary", () => {
    // Provider allowance 1h: exactly 1h of local age reaches the 2h budget.
    const oneHourOld = entry({ fetchedAt: NOW - HOUR_MS, providerMaxAgeHours: 1 });
    const justUnderOneHourOld = entry({ fetchedAt: NOW - HOUR_MS + 1, providerMaxAgeHours: 1 });
    assert.equal(isContentCacheEntryUsable(oneHourOld, 1000, 2, NOW), false);
    assert.equal(isContentCacheEntryUsable(justUnderOneHourOld, 1000, 2, NOW), true);
    // The local age must fit the budget on its own too: allowance 1h with a
    // 1.5h-old entry cannot satisfy a 2h request (1.5h + 1h > 2h).
    assert.equal(isContentCacheEntryUsable(entry({ fetchedAt: NOW - 1.5 * HOUR_MS, providerMaxAgeHours: 1 }), 1000, 2, NOW), false);
  });

  it("reuses a stricter prior provider allowance under a looser request while the combined budget fits", () => {
    // Fetched under a strict 1h allowance: usable by a later 24h request while
    // the combined age fits, but never by an equally strict 1h request.
    const strictPrior = entry({ fetchedAt: NOW - HOUR_MS, providerMaxAgeHours: 1 });
    assert.equal(isContentCacheEntryUsable(strictPrior, 1000, 24, NOW), true);
    assert.equal(isContentCacheEntryUsable(strictPrior, 1000, 1, NOW), false);
    // Once the combined age passes the later budget, it stops being usable.
    assert.equal(isContentCacheEntryUsable(entry({ fetchedAt: NOW - 23.5 * HOUR_MS, providerMaxAgeHours: 1 }), 1000, 24, NOW), false);
  });

  it("treats a future fetchedAt as zero local age without making the entry usable beyond its allowance", () => {
    // Clock skew backwards: the negative local age is floored at zero, so the
    // combined budget still counts the full provider allowance.
    const future = entry({ fetchedAt: NOW + 5 * HOUR_MS, providerMaxAgeHours: 1 });
    assert.equal(isContentCacheEntryUsable(future, 1000, 1, NOW), false);
    assert.equal(isContentCacheEntryUsable(future, 1000, 2, NOW), true);
  });

  it("never treats legacy or invalid providerMaxAgeHours entries as cache hits", () => {
    assert.equal(isContentCacheEntryUsable(entry({ providerMaxAgeHours: undefined }), 1000, 720, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ providerMaxAgeHours: Number.NaN }), 1000, 720, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ providerMaxAgeHours: Number.POSITIVE_INFINITY }), 1000, 720, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ providerMaxAgeHours: -1 }), 1000, 720, NOW), false);
    assert.equal(isContentCacheEntryUsable(entry({ providerMaxAgeHours: "24" as unknown as number }), 1000, 720, NOW), false);
  });

  it("does not cache failed or empty provider entries", () => {
    assert.equal(isCacheableContentEntry(entry({ exaStatus: { status: "success" }, text: "ok" })), true);
    assert.equal(isCacheableContentEntry(entry({ exaStatus: { status: "error", message: "fetch failed" }, text: "" })), false);
    assert.equal(isCacheableContentEntry(entry({ exaStatus: { statusCode: 500 }, text: "server error" })), false);
    assert.equal(isCacheableContentEntry(entry({ exaStatus: { ok: false }, text: "blocked" })), false);
    assert.equal(isCacheableContentEntry(entry({ exaStatus: { status: "success" }, text: "" })), false);
  });

  it("applies failure detection to providerStatus for the new providers", () => {
    assert.equal(isCacheableContentEntry(entry({ provider: "firecrawl_scrape", providerStatus: { success: true, statusCode: 200 }, text: "ok" })), true);
    assert.equal(isCacheableContentEntry(entry({ provider: "firecrawl_scrape", providerStatus: { success: false }, text: "body" })), false);
    assert.equal(isCacheableContentEntry(entry({ provider: "exa_contents", providerStatus: { statusCode: 404 }, text: "body" })), false);
  });

  it("deduplicates cache misses while preserving original duplicate indices", () => {
    const misses = dedupeContentMisses([
      { index: 0, normalizedUrl: "https://example.com/a", cacheKey: "a" },
      { index: 1, normalizedUrl: "https://example.com/b", cacheKey: "b" },
      { index: 2, normalizedUrl: "https://example.com/a", cacheKey: "a" },
      { index: 3, normalizedUrl: "https://example.com/b", cacheKey: "b" },
    ]);

    assert.deepEqual(misses.map((miss) => miss.normalizedUrl), ["https://example.com/a", "https://example.com/b"]);
    assert.deepEqual(misses[0].misses.map((miss) => miss.index), [0, 2]);
    assert.deepEqual(misses[1].misses.map((miss) => miss.index), [1, 3]);
  });

  it("identifies the provider of new and legacy cache entries", () => {
    assert.equal(providerForContentEntry(entry({ provider: "firecrawl_scrape" })), "firecrawl_scrape");
    assert.equal(providerForContentEntry(entry({ provider: "exa_contents" })), "exa_contents");
    assert.equal(providerForContentEntry(entry({ exaStatus: { status: "success" } })), "exa_contents");
    assert.equal(providerForContentEntry(entry()), undefined);
  });

  it("renders only a bounded generic status label for failed content entries", () => {
    const failed = createFailedContentEntry("https://example.com/a", 1000, "exa_contents");
    assert.equal(failed.providerStatus, "fetch failed");
    assert.equal(failed.text, "");
    assert.equal(isCacheableContentEntry(failed), false);
    assert.equal(formatContentCacheEntryForTool(failed, false, 1000).statusLabel, "fetch failed");

    // Failure-like provider statuses collapse to the generic label; their
    // free-text diagnostic fields never reach model-visible output.
    const failureStatus = formatContentCacheEntryForTool(
      entry({ provider: "exa_contents", providerStatus: { status: "error", message: "provider diagnostic detail" }, text: "body" }),
      false,
      1000,
    );
    assert.equal(failureStatus.statusLabel, "fetch failed");

    // Non-failure statuses surface only their short provider status field.
    const success = formatContentCacheEntryForTool(
      entry({ provider: "exa_contents", providerStatus: { status: "completed", message: "internal note" }, text: "body" }),
      false,
      1000,
    );
    assert.equal(success.statusLabel, "completed");
  });
});
