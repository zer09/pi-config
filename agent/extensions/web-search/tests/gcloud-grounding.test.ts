import "./pi-tui-mock.js";
import { afterEach, beforeEach, describe, expect, it } from "bun:test";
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
        expect(result.details.answerProvider).toBe("gemini-parallel-grounding");
        const call = calls.at(-1)!;
        expect(call.url).toBe(endpoint);
        expect(call.headers.Authorization).toBe(`Bearer ${current}`);
        expect(call.headers["x-goog-user-project"]).toBe("search-test");
        expect(call.headers).not.toHaveProperty("x-goog-api-key");
        expect(call.body.tools[0].parallelAiSearch.api_key).toBe(TEST_KEYS.parallel);
      }
      for (const [key, value] of Object.entries(otherProject)) expect(process.env[key]).toBe(value);
      const commands = await readFile(join(root, "calls"), "utf8");
      expect(commands.match(/auth print-access-token/g)).toHaveLength(2);
      expect(commands).toContain(`--account=${account} --project=search-test --quiet`);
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
    expect(result.details.answerProvider).toBe("gemini-exa-grounding");
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.url).toBe(endpoint);
      expect(call.headers.Authorization).toBe(`Bearer ${token}`);
      expect(call.headers).not.toHaveProperty("x-goog-api-key");
      expect(JSON.stringify(call.body)).not.toContain(token);
    }
    expect(calls[1]!.body.tools[0].exaAiSearch.api_key).toBe(TEST_KEYS.exa);
    expect((await readFile(join(root, "calls"), "utf8")).match(/auth print-access-token/g)).toHaveLength(1);
    const stored = await readFile(responsePath(root, String(result.details.responseId)), "utf8");
    expect(stored).not.toContain(token);
    expect(stored).not.toContain("Authorization");
    expect(stored).toContain("[REDACTED_GOOGLE_ACCESS_TOKEN]");
    expect(JSON.stringify(result)).not.toContain(token);
  });

  it("never forwards Google credentials to Tavily when both Gemini requests fail", async () => {
    await fakeCli({ core: { account } }, token);
    const calls = install([
      jsonResponse(googleErrorBody("unavailable"), 503),
      jsonResponse(googleErrorBody("unavailable"), 503),
      jsonResponse(cleanTavilyBody()),
    ]);
    const result = await search();
    expect(result.details.answerProvider).toBe("tavily-search");
    expect(calls.map(call => call.url)).toEqual([endpoint, endpoint, "https://api.tavily.com/search"]);
    const tavily = calls[2]!;
    expect(tavily.headers.Authorization).toBe(`Bearer ${TEST_KEYS.tavily}`);
    expect(tavily.headers).not.toHaveProperty("x-goog-user-project");
    expect(JSON.stringify(tavily)).not.toContain(token);
  });

  it.each([
    { core: { account: "other@example.invalid" } },
    { core: { account }, auth: { impersonate_service_account: "other" } },
    { core: { account }, auth: { access_token_file: "/other/file" } },
    { core: { account }, auth: { credential_file_override: "/other/file" } },
  ])("rejects a mismatched account or credential override before requesting a token: %j", async (profile) => {
    await fakeCli(profile, token);
    const calls = install([jsonResponse(cleanTavilyBody())]);
    const result = await search();
    expect(await readFile(join(root, "calls"), "utf8")).not.toContain("print-access-token");
    expect(calls.map(call => call.url)).toEqual(["https://api.tavily.com/search"]);
    expect(calls[0]!.headers.Authorization).toBe(`Bearer ${TEST_KEYS.tavily}`);
    expect(result.details.failureCategories).toContain("gcloud_auth_unavailable");
  });

  it.each([[token, 1], ["", 0], ["bad\ntoken", 0]] as const)("skips Gemini on failed or invalid token output (%s, %i)", async (output, exit) => {
    await fakeCli({ core: { account } }, output, exit);
    const calls = install([jsonResponse(cleanTavilyBody())]);
    const result = await search();
    expect(calls.map(call => call.url)).toEqual(["https://api.tavily.com/search"]);
    expect(result.details.answerProvider).toBe("tavily-search");
    expect(result.details.fallbackReason).toContain("gcloud auth login");
    const stored = await readFile(responsePath(root, String(result.details.responseId)), "utf8");
    for (const secret of [token, "private-stderr", account, TEST_KEYS.google]) {
      expect(stored + JSON.stringify(result)).not.toContain(secret);
    }
  });

  it("does not use the Google API key when gcloud is missing or start a fallback when canceled", async () => {
    const calls = install([]);
    setTestEnv({ [TEST_ENV_NAMES.tavilyApiKeyEnv]: undefined });
    const missing = await search();
    expect(missing.details.failureCategories).toContain("gcloud_auth_unavailable");
    expect(missing.details.answerProvider).toBeNull();
    setTestEnv({ [TEST_ENV_NAMES.tavilyApiKeyEnv]: TEST_KEYS.tavily });
    await fakeCli({ core: { account } }, token);
    const canceled = await search(AbortSignal.abort());
    expect(canceled.details.attemptCount).toBe(1);
    expect(canceled.details.failureCategories).not.toContain("gcloud_auth_unavailable");
    expect(calls).toHaveLength(0);
  });
});
