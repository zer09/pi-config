import { realpathSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { npmRoot, packageRoot } from "../../tests/npm-host.mts";
import { join } from "node:path";

const root = npmRoot(process.env.PI_GITHUB_CI_HOST_NODE_MODULES);
// Require the selected package to exist before Node can search parent directories.
const host = realpathSync(join(packageRoot(root, "typebox"), "package.json"));
const typeboxPath = createRequire(host).resolve("typebox");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "typebox") return nextResolve(typeboxPath, context);
    return nextResolve(specifier, context);
  },
});
