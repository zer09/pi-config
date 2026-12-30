import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createHash } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { configFromRaw } from "../src/config.js";
import { responsePath } from "../src/storage.js";
import {
  cleanGroundingBody, cleanTavilyBody, clearTestEnv, EXA_EMPTY_QUERY_MESSAGE, googleErrorBody,
  jsonResponse, mockFetch, setTestEnv, tempCacheDir, TEST_ENV_NAMES, TEST_KEYS, testConfig,
} from "./helpers.js";

const { executeWebSearch } = await import("../src/tools.js");
const account = "search@example.invalid";
const token = "mock-oauth-secret-token";
const endpoint = "https://aiplatform.googleapis.com/v1/projects/search-test/locations/global/publishers/google/models/gemini-helium:generateContent";
let root: string;
let restore: (() => void) | undefined;

function settings() {
  return {
    authMode: "gcloud",
    project: "search-test",
    accountSha256: createHash("sha256").update(account).digest("hex"),
    configDir: root,
    executable: join(root, "fake gcloud.js"),
  };
}

// Exercise the real subprocess boundary without a Cloud SDK installation or any real credentials.
async function fakeCli(profile: unknown, output: string, exit = 0) {
  await writeFile(settings().executable, `#!${process.execPath}
    const { appendFileSync } = require("node:fs");
    const args = process.argv.slice(2);
    const env = process.env;
    if (env.PATH !== "/usr/local/bin:/usr/bin:/bin:/home/linuxbrew/.linuxbrew/bin" ||
        process.cwd() !== env.CLOUDSDK_CONFIG || env.CLOUDSDK_ACTIVE_CONFIG_NAME !== "default" ||
        env.CLOUDSDK_AUTH_ACCESS_TOKEN || env.CLOUDSDK_AUTH_IMPERSONATE_SERVICE_ACCOUNT ||
        env.CLOUDSDK_CORE_PROJECT || env.WSE_TEST_GOOGLE_KEY || env.CLOUDSDK_CORE_DISABLE_PROMPTS !== "true") process.exit(2);
    appendFileSync("calls", args.join(" ") + "\\n");
    if (args[0] === "config" && args[1] === "list") {
      console.log(${JSON.stringify(JSON.stringify(profile))});
    } else if (args[0] === "auth" && args[1] === "print-access-token") {
      console.log(${JSON.stringify(output)});
      if (${exit}) console.error("private-stderr ${account}");
      process.exitCode = ${exit};
    } else process.exit(3);
  `, { mode: 0o700 });
}

async function search(signal?: AbortSignal) {
  const { googleAuth } = configFromRaw({ google: settings() });
  const config = testConfig({ googleAuth, cacheDir: root });
  const result = await executeWebSearch({ query: "How does grounding work?" }, signal, { config });
  if (!result.details) throw new Error("Missing search details");
  return { ...result, details: result.details };
}

function install(responses: Response[]) {
  const mock = mockFetch(responses);
  restore = mock.restore;
  return mock.calls;
}

beforeEach(async () => {
  root = await tempCacheDir();
  setTestEnv({
    [TEST_ENV_NAMES.googleCloudApiKeyEnv]: TEST_KEYS.google,
    [TEST_ENV_NAMES.parallelApiKeyEnv]: TEST_KEYS.parallel,
    [TEST_ENV_NAMES.exaApiKeyEnv]: TEST_KEYS.exa,
    [TEST_ENV_NAMES.tavilyApiKeyEnv]: TEST_KEYS.tavily,
  });
});

afterEach(async () => {
  restore?.();
  restore = undefined;
  clearTestEnv();
  await rm(root, { recursive: true, force: true });
});

describe("isolated gcloud grounding", () => {
  it("pins the CLI, account and project and gets the current token on each search without a Google key", async () => {
    const otherProject = {
      CLOUDSDK_CORE_PROJECT: "other-project",
      CLOUDSDK_AUTH_ACCESS_TOKEN: "other-token",
      CLOUDSDK_AUTH_IMPERSONATE_SERVICE_ACCOUNT: "other-user",
      CLOUDSDK_ACTIVE_CONFIG_NAME: "other-config",
      CLOUDSDK_CONFIG: "/another/directory",
    };
    const prior = Object.fromEntries(Object.keys(otherProject).map(name => [name, process.env[name]]));
    const calls = install([jsonResponse(cleanGroundingBody()), jsonResponse(cleanGroundingBody())]);
    try {
      setTestEnv({ ...otherProject, [TEST_ENV_NAMES.googleCloudApiKeyEnv]: undefined });
      for (const current of [token, "renewed-mock-token"]) {
        await fakeCli({ core: { account } }, current);
        const result = await search();
        assert.equal(result.details.answerProvider, "gemini-parallel-grounding");
        const call = calls.at(-1)!;
        assert.equal(call.url, endpoint);
        assert.equal(call.headers.Authorization, `Bearer ${current}`);
        assert.equal(call.headers["x-goog-user-project"], "search-test");
        assert.ok(!("x-goog-api-key" in call.headers));
        assert.equal(call.body.tools[0].parallelAiSearch.api_key, TEST_KEYS.parallel);
      }
      for (const [key, value] of Object.entries(otherProject)) assert.equal(process.env[key], value);
      const commands = await readFile(join(root, "calls"), "utf8");
      assert.equal(commands.match(/auth print-access-token/g).length, 2);
      assert.ok(commands.includes(`--account=${account} --project=search-test --quiet`));
    } finally {
      setTestEnv(prior);
    }
  });

  it("shares one token with Exa and its retry and redacts provider echoes from results and disk", async () => {
    await fakeCli({ core: { account } }, token);
    const calls = install([
      jsonResponse(googleErrorBody(`upstream error ${token}`), 503),
      jsonResponse(googleErrorBody(EXA_EMPTY_QUERY_MESSAGE), 400),
      jsonResponse({ ...cleanGroundingBody(`The answer includes ${token}.`) as object, usageMetadata: { [token]: 1 } }),
    ]);
    const result = await search();
    assert.equal(result.details.answerProvider, "gemini-exa-grounding");
    assert.equal(calls.length, 3);
    for (const call of calls) {
      assert.equal(call.url, endpoint);
      assert.equal(call.headers.Authorization, `Bearer ${token}`);
      assert.ok(!("x-goog-api-key" in call.headers));
      assert.ok(!JSON.stringify(call.body).includes(token));
    }
    assert.equal(calls[1]!.body.tools[0].exaAiSearch.api_key, TEST_KEYS.exa);
    assert.equal((await readFile(join(root, "calls"), "utf8")).match(/auth print-access-token/g).length, 1);
    const stored = await readFile(responsePath(root, String(result.details.responseId)), "utf8");
    assert.ok(!stored.includes(token));
    assert.ok(!stored.includes("Authorization"));
    assert.ok(stored.includes("[REDACTED_GOOGLE_ACCESS_TOKEN]"));
    assert.ok(!JSON.stringify(result).includes(token));
  });

  it("never forwards Google credentials to Tavily when both Gemini requests fail", async () => {
    await fakeCli({ core: { account } }, token);
    const calls = install([
      jsonResponse(googleErrorBody("unavailable"), 503),
      jsonResponse(googleErrorBody("unavailable"), 503),
      jsonResponse(cleanTavilyBody()),
    ]);
    const result = await search();
    assert.equal(result.details.answerProvider, "tavily-search");
    assert.deepEqual(calls.map(call => call.url), [endpoint, endpoint, "https://api.tavily.com/search"]);
    const tavily = calls[2]!;
    assert.equal(tavily.headers.Authorization, `Bearer ${TEST_KEYS.tavily}`);
    assert.ok(!("x-goog-user-project" in tavily.headers));
    assert.ok(!JSON.stringify(tavily).includes(token));
  });

  for (const profile of [
    { core: { account: "other@example.invalid" } },
    { core: { account }, auth: { impersonate_service_account: "other" } },
    { core: { account }, auth: { access_token_file: "/other/file" } },
    { core: { account }, auth: { credential_file_override: "/other/file" } },
  ]) {
    it(`rejects a mismatched account or credential override before requesting a token: ${JSON.stringify(profile)}`, async () => {
      await fakeCli(profile, token);
      const calls = install([jsonResponse(cleanTavilyBody())]);
      const result = await search();
      assert.ok(!(await readFile(join(root, "calls"), "utf8")).includes("print-access-token"));
      assert.deepEqual(calls.map(call => call.url), ["https://api.tavily.com/search"]);
      assert.equal(calls[0]!.headers.Authorization, `Bearer ${TEST_KEYS.tavily}`);
      assert.ok(result.details.failureCategories.includes("gcloud_auth_unavailable"));
    });
  }

  for (const [output, exit] of [[token, 1], ["", 0], ["bad\ntoken", 0]] as const) {
    it(`skips Gemini on failed or invalid token output (${JSON.stringify(output)}, ${exit})`, async () => {
      await fakeCli({ core: { account } }, output, exit);
      const calls = install([jsonResponse(cleanTavilyBody())]);
      const result = await search();
      assert.deepEqual(calls.map(call => call.url), ["https://api.tavily.com/search"]);
      assert.equal(result.details.answerProvider, "tavily-search");
      assert.ok(result.details.fallbackReason.includes("gcloud auth login --no-launch-browser"));
      const stored = await readFile(responsePath(root, String(result.details.responseId)), "utf8");
      for (const secret of [token, "private-stderr", account, TEST_KEYS.google]) {
        assert.ok(!(stored + JSON.stringify(result)).includes(secret));
      }
    });
  }

  it("does not use the Google API key when gcloud is missing or start a fallback when canceled", async () => {
    const calls = install([]);
    setTestEnv({ [TEST_ENV_NAMES.tavilyApiKeyEnv]: undefined });
    const missing = await search();
    assert.ok(missing.details.failureCategories.includes("gcloud_auth_unavailable"));
    assert.equal(missing.details.answerProvider, null);
    setTestEnv({ [TEST_ENV_NAMES.tavilyApiKeyEnv]: TEST_KEYS.tavily });
    await fakeCli({ core: { account } }, token);
    const canceled = await search(AbortSignal.abort());
    assert.equal(canceled.details.attemptCount, 1);
    assert.ok(!canceled.details.failureCategories.includes("gcloud_auth_unavailable"));
    assert.equal(calls.length, 0);
  });
});
