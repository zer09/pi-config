# ADR 0014: Route web-search providers behind three agent-selected tools

## Status

Accepted (2026-08-27). An authorized isolated live-provider smoke matrix later passed 9/9; see the Consequences section.

Note on numbering: the handoff that authorized this change referenced ADR 0010. ADRs 0010 and 0011 already existed when implementation started, so the branch initially used 0012. The merge with `master` added ADRs 0012 and 0013 independently, so this decision uses the next free number, 0014.

## Context

The web-search extension exposed two tools, `web_search` and `fetch_contents`. `web_search` sent every query through Gemini with native Exa grounding and, on failure, fell back to a direct Exa web search whose route was chosen by a regex-and-keyword-score classifier (`classifyFallbackRoute` / `selectFallbackRoute`) or by a `mode: "auto" | "web" | "code"` parameter. The classifier was opaque, untestable against real intent, and mixed semantic routing with operational fallback. `fetch_contents` used Exa `/contents` as its only content provider.

At the same time, three provider families became materially better fits for distinct research intents: Parallel for general grounded web research inside Gemini, the Firecrawl Developer Index for typed developer-source artifacts (docs, READMEs, issues, pull requests), and Exa's Context API for implementation-ready code context. Firecrawl Scrape became the stronger full-page Markdown extractor.

## Decision

Replace the two-tool surface with three agent-selected semantic tools and move all provider selection inside the extension:

- `web_search({ query, depth? })`: Gemini + Parallel grounding is always attempted first (`basic` for standard depth, `advanced` for deep). Gemini + Exa grounding runs only after an eligible Parallel failure, with Exa type `fast` and depth-dependent budgets (5 results / 2000 highlight characters standard, 10 / 4000 deep). The `mode` parameter and the direct Exa web-search fallback are removed.
- `web_code_search({ query, focus })`: `focus` is required and selects the route. `developer_sources` runs Firecrawl Developer first with Exa Code as a degraded fallback. `implementation_examples` runs Exa Code first with a Firecrawl Developer fallback restricted to `doc` and `readme` result types.
- `fetch_contents({ uris, maxCharacters?, maxAgeHours? })`: usable local cache first, then Firecrawl Scrape (`formats: ["markdown"]`, `onlyMainContent: true`, no LLM-based formats) with bounded concurrency (default 3), then one batched Exa Contents call for only the Firecrawl-failed URLs. `maxAgeHours` (0..720, default 24) controls freshness; physical cache retention stays one month and separate.

Rejected alternatives:

- Keep the query classifier and route automatically. Rejected: the classifier could not be validated against real intent, mixed semantic and operational concerns, and the tool schema is a strictly more reliable intent signal.
- Add an `auto` code focus or a public provider selector. Rejected: both reintroduce hidden routing decisions and provider names into the model-visible surface.
- Call the Parallel Search API directly. Rejected for this change: Parallel is consumed only through Gemini native grounding, keeping one transport and one billing path for web answers.
- Firecrawl general web search, full-site crawl/map, and LLM extraction formats. Rejected: out of scope for the accepted narrow migration and some carry extra cost.
- Change Google authentication at the same time as provider routing. Originally deferred to keep failures attributable to one change. The [isolated login amendment](#amendment-isolated-google-cloud-login) adds OAuth as a separate option.
- Provider SDKs. Rejected: direct REST calls through the existing `fetch` transport keep the extension dependency-free.

## Operational fallback and cancellation rules

Fallback starts only for operational causes: missing optional partner credential when the provider cannot operate, transport failure, timeout, HTTP 401/402/403/429/5xx, provider-specific nested adapter errors, malformed responses, empty answers or content, no usable grounding sources, non-`STOP` grounding finishes, and zero usable code-search results. Fallback never starts after caller cancellation or an already-aborted signal, for invalid local input, or for a prompt safety block. Both Gemini partners share Google credentials. If those credentials are unavailable, `web_search` skips both partners and can still use Tavily, as described in the 2026-08-28 amendment. The known nested Exa empty-query failure retries exactly once; no other Exa failure retries automatically.

## Freshness versus retention

Content cache entries keep `expiresAt` as the physical cleanup deadline (one month) while per-call usability additionally requires the fetch age to satisfy the current `maxAgeHours`. Stale entries remain on disk for their TTL and are simply not used for the current request. `maxAgeHours: 0` bypasses local cache reads for satisfaction and forwards `maxAge: 0` / `maxAgeHours: 0` to the providers. No existing cache file is rewritten or deleted as a migration step, and legacy Exa entries without provider metadata remain readable.

## Security

Stored raw requests and responses pass deep redaction covering `GOOGLE_CLOUD_API_KEY`, `PARALLEL_API_KEY`, `EXA_API_KEY`, and `FIRECRAWL_API_KEY`, including nested body copies and `Authorization` headers. Provider errors live in private details and stored records only and never enter model-visible output. All tests stub HTTP, use temporary caches, and use test-only environment-variable names; no live provider call is made by the test suite.

## Consequences

- The agent now expresses research intent explicitly (web answer, developer sources, implementation examples, URL content), and both web tools may be used in one task.
- Tool metadata grows by a measured 463 local `o200k_base` tokens at startup (see `docs/config-context-cost.md`); no provider-calibrated numbers are claimed.
- Parallel, Firecrawl Developer, Firecrawl Scrape, Exa Code, and Exa Contents compatibility is implemented from official request documentation and deterministic mocked HTTP. A separate user-authorized 9/9 live smoke matrix passed on 2026-08-27 using an isolated temporary cache; no live call is part of the automated test suite.
- The original API-key route remains available. The isolated Google Cloud login amendment below adds the project-scoped OAuth route.

## Amendment (2026-08-28): Tavily final fallback for web_search

History above is preserved unchanged. This amendment records the accepted follow-up to the routing decision.

The `web_search` route gained a third, final operational fallback: one direct Tavily `/search` call after an eligible Gemini + Exa failure. The route is now Parallel grounding (basic/advanced by depth), then Gemini + Exa grounding (existing depth budgets), then Tavily (`search_depth: basic` with `max_results: 5` standard, `advanced` with `10` deep), then the generic unavailable outcome; the chain stops at the first usable result and never compares, merges, or exposes a provider selector. A Tavily selection is a degraded outcome: the tool returns an ordered source document (`## Search results`) that the calling model must synthesize and cite, not provider-written prose.

Two original rules changed:

- A missing Google credential is no longer terminal for `web_search`. Both Gemini stages are recorded as skipped attempts and the chain continues to Tavily, so web search still operates without any Google quota. With Google, Exa, and Tavily credentials all missing the call makes zero HTTP requests and returns the unavailable outcome with three safe skips. `PARALLEL_API_KEY` stays optional and never skips Parallel.
- Caller cancellation and Gemini prompt safety blocks remain terminal after either Gemini stage and now also prevent the Tavily fallback. The single Exa empty-query retry is unchanged; Tavily is never retried, bounding the worst case at four serial calls.

Tavily responses are normalized defensively: at most 20 results in order, each requiring an object shape, terminal-stripped strings, a trimmed absolute http/https URL with a hostname, non-empty title or content, and keeping only title, normalized URL, content, and a finite score; URLs over 2000 characters drop the whole result instead of truncating. Model-visible output bounds are title 500, snippet 4000, total 50 000 assembled from whole result blocks with a deterministic fitting truncation marker; URL drops (including redaction-expanded ones) happen before display indexing, keeping contiguous zero-based indices, and safe details `resultCount` equals the delivered result blocks through one shared formatting representation. Stored `web_search` records moved to `schemaVersion: 3` with an authoritative bounded `selectedResult` discriminated by the exact provider (`gemini-parallel-grounding`/`gemini-exa-grounding`/`tavily-search`, null when nothing was selected) while the legacy Gemini mirrors — including the top-level `provider`, always the final bounded Gemini attempt provider, never `tavily-search` — keep their meaning and carry no Tavily data; `web_code_search` and `fetch_contents` records stay on schema 2 and their behavior is unchanged. Deep redaction now covers `TAVILY_API_KEY` in every tool and preflight secret inventory, including headers, bodies, normalized fields, stored records, details, TUI, and direct output, with secrets replaced before any stripping or truncation. The unavailable message became provider-generic ("could not produce usable results"). Compatibility is implemented from the finalized contract and deterministic mocked HTTP; no live call is part of the automated suite.

## Amendment: Gemini 3.8 Flash and managed Exa fast defaults

Both Gemini grounding partners now default to `gemini-3.8-flash`. Google's managed Exa grounding uses type `fast` at both depths, with the existing budgets unchanged: 5 results / 2000 highlight characters standard and 10 / 4000 deep. Only type `fast` is supported; missing types, `auto`, and other invalid values silently normalize to `fast` without changing valid numeric budgets.

This type policy applies to Google's managed `exaAiSearch` integration, not direct Exa Search. A live `gemini-3.8-flash` request using `auto` returned HTTP 400: `Value 'auto' is not allowed for key 'type'. Allowed values: fast, instant.` Direct Exa Search describing `fast` as legacy does not make `fast` invalid through Google. This amendment restores `fast` without adding `instant` or other modes. A separate authorized live check of `gemini-3.8-flash` with `fast` returned HTTP 200 with a usable grounded answer.

Explicit `webSearch.model` and legacy model overrides remain supported, with `webSearch.model` taking precedence. Legacy `geminiExaGrounding` numeric budgets retain their existing fallback behavior and precedence, inherit default type `fast`, and still ignore `searchType`. No generation or thinking options are added. Provider routing, other providers, transport, retries, cancellation, caches, diagnostics, and public tool schemas are unchanged by this amendment. Regression verification uses deterministic mocked HTTP, not live model calls.

## Amendment: Gemini 4 Hydrogen default

The shared model for Gemini + Parallel and Gemini + Exa grounding now defaults to `gemini-4-hydrogen`. Explicit model overrides, Exa type `fast`, depth budgets, provider routing, citation handling, and transport remain unchanged. Requests still omit generation and thinking options, so Hydrogen uses its documented default `HIGH` thinking level.

[Google's model documentation](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/gemini/4-hydrogen.md.txt) lists both grounding partners as supported and classifies Hydrogen as a short-term GA release with at least 45 days' retirement notice. This model update is verified with deterministic mocked HTTP only; the earlier Gemini 3.8 Flash live checks do not establish live Hydrogen compatibility.

## Amendment: Gemini Helium default

`web_search` defaults to `gemini-helium` for both Parallel and Exa at both search depths. The initial switch used Hydrogen's naming pattern, but [Google's migration guide](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-helium) specifies `gemini-helium` without the version number. The correction leaves model overrides, the endpoint, and fallback routing unchanged.

## Amendment: Isolated Google Cloud login

`web_search` can use one Google account and billing project from every working directory. Relying on the active shell profile would let a change of directory change which project pays for a search. The [isolated login settings](../../agent/extensions/web-search/README.md#isolated-google-cloud-login) belong to the global extension, not the calling project. `google.authMode` defaults to `apiKey` for compatibility.

In `gcloud` mode, the extension runs a trusted CLI executable with its own configuration directory and a restricted environment. It verifies the account fingerprint and rejects credential overrides before requesting an access token. The CLI owns refresh because a token it returns may already be partway through its lifetime. Both Gemini partners share the token for one search against the configured project's `global` Vertex AI endpoint. The extension omits the bearer token from stored requests and redacts provider echoes. If the login fails, it skips Gemini rather than trying a different identity or API key. Tavily remains available.

On 2026-12-25, the updated extension returned grounded Helium answers with Parallel both outside `~/.pi` and in a reloaded Pi session. The earlier API-key request to the projectless endpoint returned HTTP 404. The successful route changed both authentication and endpoint, so the checks do not establish which change resolved that error.

On native openSUSE, `google.executable` defaults to `gcloud`. The child process searches system directories and the Linux Homebrew bin directory in a fixed order. Inheriting a project's PATH could let project code stand in for the CLI during the account check. An absolute or home-relative override still pins a specific installation.
