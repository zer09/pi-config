import assert from "node:assert/strict";
import { describe, it } from "node:test";

const { createToolRegistrations } = await import("../src/tools.js");
const { webCodeSearchSchema, webSearchSchema, fetchContentsSchema } = await import("../src/schemas.js");

function schemaFor(name: string) {
  if (name === "web_search") return webSearchSchema;
  if (name === "web_code_search") return webCodeSearchSchema;
  return fetchContentsSchema;
}

const retiredRecommendation = /(?:^|[.!?;]\s+)(?:use|prefer|call|run|load)\s+(?:CodeGraph|Context[- ]Mode|`?(?:codegraph|ctx)_[\w*]+`?)/i;

describe("public tool registration", () => {
  const tools = createToolRegistrations();

  it("registers exactly web_search, web_code_search, and fetch_contents", () => {
    assert.deepEqual(tools.map((tool) => tool.name), ["web_search", "web_code_search", "fetch_contents"]);
    assert.equal(tools.length, 3);
  });

  it("requires web_search.query and exposes only standard and deep depth", () => {
    const schema = schemaFor("web_search") as Record<string, any>;
    assert.deepEqual(schema.required, ["query"]);
    assert.equal(schema.properties.query.type, "string");
    assert.equal(schema.properties.query.minLength, 1);
    assert.deepEqual(schema.properties.depth.enum, ["standard", "deep"]);
  });

  it("has no legacy mode field in the web_search schema", () => {
    const schema = schemaFor("web_search") as Record<string, any>;
    assert.equal(schema.properties.mode, undefined);
    assert.ok(!JSON.stringify(schema).includes('"mode"'));
  });

  it("requires web_code_search query and focus with only the two semantic focus values", () => {
    const schema = schemaFor("web_code_search") as Record<string, any>;
    assert.deepEqual(schema.required, ["query", "focus"]);
    assert.deepEqual(schema.properties.focus.enum, ["developer_sources", "implementation_examples"]);
    assert.ok(!schema.properties.focus.enum.includes("auto"));
  });

  it("accepts fetch_contents maxAgeHours integers from 0 through 720", () => {
    const schema = schemaFor("fetch_contents") as Record<string, any>;
    assert.equal(schema.properties.maxAgeHours.type, "integer");
    assert.equal(schema.properties.maxAgeHours.minimum, 0);
    assert.equal(schema.properties.maxAgeHours.maximum, 720);
    assert.deepEqual(schema.required, ["uris"]);
  });

  it("caps fetch_contents at 25 URLs and 50000 maxCharacters in the public schema", () => {
    const schema = schemaFor("fetch_contents") as Record<string, any>;
    assert.equal(schema.properties.uris.maxItems, 25);
    assert.equal(schema.properties.uris.minItems, 1);
    assert.equal(schema.properties.maxCharacters.maximum, 50_000);
    assert.equal(schema.properties.maxCharacters.minimum, 1);
  });

  it("keeps schemas closed against unexpected properties", () => {
    for (const tool of tools) {
      assert.equal((tool.parameters as Record<string, unknown>).additionalProperties, false);
    }
  });

  it("distinguishes public web, public code context, URL fetching, and native repository inspection in descriptions", () => {
    const [webSearch, codeSearch, fetchContents] = tools;
    assert.ok(webSearch.description.includes("inline citations"));
    assert.ok(webSearch.description.includes("Prefer web_code_search"));
    assert.ok(webSearch.description.includes("Do not use this tool to inspect the current local repository"));
    assert.ok(codeSearch.description.includes("developer_sources"));
    assert.ok(codeSearch.description.includes("implementation_examples"));
    assert.ok(codeSearch.description.includes("Use targeted native file reads and bounded shell searches for the current repository"));
    assert.ok(fetchContents.description.includes("explicit public URLs"));
    assert.ok(fetchContents.description.includes("does not discover URLs"));
  });

  it("keeps every description, prompt snippet, and prompt guideline free of retired-tool recommendations", () => {
    for (const tool of tools) {
      const metadata = {
        description: tool.description,
        promptSnippet: tool.promptSnippet ?? "",
        ...Object.fromEntries((tool.promptGuidelines ?? []).map((text, index) => [`promptGuidelines[${index}]`, text])),
      };
      for (const [field, text] of Object.entries(metadata)) {
        assert.doesNotMatch(text, retiredRecommendation, `${tool.name}.${field}`);
      }
    }
  });

  it("detects affirmative retired-tool routing without banning history or retirement prohibitions", () => {
    for (const text of [
      "Use CodeGraph or local file tools for the current repository.",
      "Do not use web_search locally; use CodeGraph instead.",
      "Prefer Context Mode for diagnostics.",
      "Call `codegraph_explore` for local code.",
      "Run ctx_batch_execute for tests.",
    ]) {
      assert.match(text, retiredRecommendation);
    }
    for (const text of [
      "Historically, CodeGraph and Context Mode provided repository tools.",
      "CodeGraph and Context Mode are retired; do not re-enable them.",
      "Do not use CodeGraph or ctx_batch_execute.",
      "Use native file reads instead of CodeGraph.",
    ]) {
      assert.doesNotMatch(text, retiredRecommendation);
    }
  });

  it("allows a single task to call both web tools", () => {
    const [webSearch, codeSearch] = tools;
    assert.ok(webSearch.promptGuidelines?.join("\n").includes("both web_search and web_code_search"));
    assert.ok(codeSearch.promptGuidelines?.join("\n").includes("both web_search and web_code_search"));
  });

  it("registers execute, parameters, labels, and renderers for every tool", () => {
    for (const tool of tools) {
      assert.equal(typeof tool.execute, "function");
      assert.equal(typeof tool.parameters, "object");
      assert.ok(tool.label.length > 0);
      assert.equal(typeof tool.renderCall, "function");
      assert.equal(typeof tool.renderResult, "function");
    }
  });
});
