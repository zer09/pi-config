import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHash } from "node:crypto";
import { cacheKeyForUrl, normalizeUrl } from "../src/url.js";

describe("URL normalization and cache keys", () => {
  it("normalizes URL fragments, host case, and default ports", () => {
    assert.equal(normalizeUrl(" HTTPS://Example.COM:443/docs?q=Zod#section "), "https://example.com/docs?q=Zod");
    assert.equal(normalizeUrl("http://Example.com:80/path#frag"), "http://example.com/path");
  });

  it("hashes the normalized URL for content cache keys", () => {
    const normalized = "https://example.com/docs?q=Zod";
    assert.equal(cacheKeyForUrl(normalized), createHash("sha256").update(normalized).digest("hex"));
    assert.equal(cacheKeyForUrl(normalizeUrl("https://EXAMPLE.com/docs?q=Zod#ignored")), cacheKeyForUrl(normalized));
  });
});
