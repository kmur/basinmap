// 2026-12-12: turns src/frontend/*.ts into browser ES modules with TypeScript's own transpiler, one file
// at a time (no bundling, no type checking: `npx tsc --noEmit` does that). Replaces the hand-written type
// stripper that build_dist.py used to carry. Sibling imports written "./x.ts" (so Node can run modules in
// tests) are rewritten to "./x.js".
//
//   node scripts/transpile_frontend.mjs <src_dir> <out_dir>
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, basename } from "node:path";
import ts from "typescript";

const [srcDir, outDir] = process.argv.slice(2);
if (!srcDir || !outDir) {
  console.error("usage: node scripts/transpile_frontend.mjs <src_dir> <out_dir>");
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const options = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  rewriteRelativeImportExtensions: true,
  isolatedModules: true,
  useDefineForClassFields: true,
  removeComments: false,
  newLine: ts.NewLineKind.LineFeed,
};

let failed = false;
const written = [];
for (const name of readdirSync(srcDir).sort()) {
  if (!name.endsWith(".ts") || name.endsWith(".d.ts")) continue;
  const source = readFileSync(join(srcDir, name), "utf8");
  const result = ts.transpileModule(source, { compilerOptions: options, fileName: name, reportDiagnostics: true });
  for (const d of result.diagnostics || []) {
    failed = true;
    const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
    const pos = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : null;
    console.error(`${name}${pos ? `:${pos.line + 1}:${pos.character + 1}` : ""}: ${msg}`);
  }
  const out = join(outDir, basename(name, ".ts") + ".js");
  writeFileSync(out, result.outputText);
  written.push(out);
}
if (failed) process.exit(1);
console.log(JSON.stringify(written));
