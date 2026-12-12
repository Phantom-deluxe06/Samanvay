// Resolve hooks so the pure-TypeScript engine and seed run on plain Node 22 (built-in type stripping),
// with no `npm install`. Only for quick checks on a machine without node_modules; the app itself still uses npm.
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STUB = pathToFileURL(path.join(ROOT, 'tools/no-install/faker-stub.ts')).href;
const VITEST = pathToFileURL(path.join(ROOT, 'tools/no-install/vitest-shim.ts')).href;

function tryFile(base) {
  for (const cand of [base, base + '.ts', base + '.tsx', path.join(base, 'index.ts')]) {
    if (existsSync(cand) && !statSync(cand).isDirectory()) return cand;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (specifier === '@faker-js/faker') return { url: STUB, shortCircuit: true };
  if (specifier === 'vitest') return { url: VITEST, shortCircuit: true };
  let base = null;
  if (specifier.startsWith('@/')) base = path.join(ROOT, 'src', specifier.slice(2));
  else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base) {
    const f = tryFile(base);
    if (f) return { url: pathToFileURL(f).href, shortCircuit: true };
  }
  return next(specifier, context);
}
