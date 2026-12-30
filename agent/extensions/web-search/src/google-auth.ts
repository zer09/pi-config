import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { promisify } from "node:util";
import type { GcloudSettings, SearchConfig } from "./types.js";

const run = promisify(execFile);
export const GCLOUD_UNAVAILABLE = "Check the search account. To sign in, run gcloud auth login --no-launch-browser with CLOUDSDK_CONFIG set to the search configDir.";

export type GoogleGroundingAuth =
  | { googleCloudApiKey: string }
  | { oauth: { project: string; location: string; accessToken: string } };

async function gcloudToken(settings: GcloudSettings, signal?: AbortSignal): Promise<string | undefined> {
  // Don't inherit the calling project's CLI overrides, credentials, Python path or executables.
  const options = {
    cwd: settings.configDir,
    env: {
      HOME: homedir(),
      PATH: "/usr/local/bin:/usr/bin:/bin:/home/linuxbrew/.linuxbrew/bin",
      CLOUDSDK_CONFIG: settings.configDir,
      CLOUDSDK_ACTIVE_CONFIG_NAME: "default",
      CLOUDSDK_CORE_DISABLE_PROMPTS: "true",
      CLOUDSDK_CORE_DISABLE_FILE_LOGGING: "true",
      CLOUDSDK_CORE_LOG_HTTP: "false",
      CLOUDSDK_CORE_DISABLE_USAGE_REPORTING: "true",
      CLOUDSDK_COMPONENT_MANAGER_DISABLE_UPDATE_CHECK: "true",
    },
    timeout: 20_000,
    maxBuffer: 64 * 1024,
    signal,
  };
  signal?.throwIfAborted();
  const profile = await run(settings.executable, [
    "config", "list", "--quiet",
    "--format=json(core.account,auth.impersonate_service_account,auth.credential_file_override,auth.access_token_file)",
  ], options);
  const { core, auth } = JSON.parse(profile.stdout);
  const account = core?.account;
  if (typeof account !== "string" || Object.values(auth ?? {}).some(Boolean)) return undefined;
  if (createHash("sha256").update(account.toLowerCase()).digest("hex") !== settings.accountSha256) return undefined;

  // gcloud owns token expiry and refresh. A returned token may already be partway through its lifetime.
  const { stdout } = await run(settings.executable, [
    "auth", "print-access-token", `--account=${account}`, `--project=${settings.project}`, "--quiet",
  ], options);
  const token = stdout.trim();
  return token && !/\s/.test(token) ? token : undefined;
}

export async function googleGroundingAuth(
  config: SearchConfig,
  apiKey: string | undefined,
  signal?: AbortSignal,
): Promise<GoogleGroundingAuth | { error: string }> {
  const settings = config.googleAuth;
  if (settings.authMode === "apiKey") {
    if (apiKey) return { googleCloudApiKey: apiKey };
    return { error: `Missing required environment variable ${config.googleCloudApiKeyEnv}` };
  }

  // Child process errors can contain credentials, account names and raw stderr.
  const accessToken = await gcloudToken(settings, signal).catch(() => undefined);
  if (signal?.aborted) return { error: "Search canceled" };
  if (!accessToken) return { error: GCLOUD_UNAVAILABLE };
  return { oauth: { project: settings.project, location: settings.location, accessToken } };
}
