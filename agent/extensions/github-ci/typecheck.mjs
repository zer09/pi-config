import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { npmRoot, packageRoot } from "../../tests/npm-host.mts";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hostRoot = npmRoot(process.env.PI_GITHUB_CI_HOST_NODE_MODULES);
const compilerRoot = process.env.PI_GITHUB_CI_COMPILER_NODE_MODULES === undefined
  ? hostRoot : npmRoot(process.env.PI_GITHUB_CI_COMPILER_NODE_MODULES);
const require = createRequire(import.meta.url);
const ts = require(join(compilerRoot, "typescript"));
const paths = {};
for (const name of ["@earendil-works/pi-coding-agent", "typebox"]) {
  const directory = packageRoot(hostRoot, name);
  const manifest = JSON.parse(
    readFileSync(join(directory, "package.json"), "utf8"),
  );
  paths[name] = [realpathSync(join(directory, manifest.types ?? manifest.typings))];
}
const directory = fileURLToPath(new URL(".", import.meta.url));
const config = ts.parseJsonConfigFileContent(
  {
    compilerOptions: {
      strict: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      noEmit: true,
      skipLibCheck: true,
      target: "ES2023",
      module: "ESNext",
      moduleResolution: "Bundler",
      allowImportingTsExtensions: true,
      verbatimModuleSyntax: true,
      types: ["node"],
      typeRoots: [dirname(packageRoot(compilerRoot, "@types/node"))],
      paths,
    },
    include: ["*.ts"],
  },
  ts.sys,
  directory,
);
const program = ts.createProgram(config.fileNames, config.options);
const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)];
if (diagnostics.length) {
  console.error(
    ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => directory,
      getNewLine: () => "\n",
    }),
  );
  process.exitCode = 1;
} else {
  console.log(
    `typecheck: ${config.fileNames.length} TypeScript files, 0 diagnostics`,
  );
}
