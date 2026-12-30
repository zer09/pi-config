import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";

const pi = "@earendil-works/pi-coding-agent";

// Overrides select isolated test fixtures. Never search a different installation
// when an override is empty, relative or missing a required package.
export function npmRoot(override?: string): string {
  const env = { ...process.env };
  // npm --prefix <extension> exports its local prefix to child npm processes.
  // Let npm read its own global settings instead of looking under the extension.
  if (env.npm_config_prefix === env.npm_config_local_prefix && env.npm_config_local_prefix) {
    delete env.npm_config_prefix;
    delete env.npm_config_global_prefix;
  }
  const root = override ?? execFileSync("npm", ["root", "-g"], {
    env,
    encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000,
  }).trim();
  if (!isAbsolute(root)) throw new Error("Expected an absolute npm node_modules directory");
  return realpathSync(root);
}

export function piTestRoot(override = process.env.PI_TEST_NODE_MODULES): string {
  let root: string;
  if (override !== undefined) {
    root = npmRoot(override);
  } else {
    // Some isolated Node test environments have the SDK but no npm executable.
    const sibling = resolve(dirname(process.execPath), "..", "lib", "node_modules");
    try {
      root = npmRoot();
    } catch {
      root = sibling;
    }
    if (!existsSync(join(root, pi, "package.json"))) root = sibling;
  }
  if (!existsSync(join(root, pi, "package.json"))) {
    throw new Error("Pi SDK missing. Set PI_TEST_NODE_MODULES to its absolute npm node_modules directory.");
  }
  return root;
}

// Global npm installs normally nest dependencies inside the Pi package.
// Prepared test hosts can also supply a flat node_modules tree.
export function packageRoot(root: string, name: string): string {
  const nested = join(root, pi, "node_modules", name);
  if (name !== pi && existsSync(join(nested, "package.json"))) return nested;
  return join(root, name);
}
