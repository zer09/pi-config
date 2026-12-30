import { registerHooks } from "node:module";

const root = new URL("../", import.meta.url).href;
const tui = new URL("./pi-tui-mock.ts", import.meta.url).href;

// Scope the two Pi loader conventions to this extension's tests. The source
// uses .js specifiers for emitted modules while Node runs the .ts files directly.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(root)) {
      if (specifier === "@earendil-works/pi-tui") return { url: tui, shortCircuit: true };
      if (/^\.\.?\/.+\.js$/.test(specifier)) {
        return nextResolve(specifier.slice(0, -3) + ".ts", context);
      }
    }
    return nextResolve(specifier, context);
  },
});
