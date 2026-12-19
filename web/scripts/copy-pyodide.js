import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CACHE_DIR, fetchPackages } from './fetch-pyodide-packages.js';

const require = createRequire(import.meta.url);
const sourceDir = path.dirname(require.resolve('pyodide/package.json'));
const targetDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pyodide');
const CORE_FILES = ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];

function copy(from, to) {
  const source = fs.statSync(from);
  const target = fs.existsSync(to) ? fs.statSync(to) : null;
  if (target && target.size === source.size && target.mtimeMs >= source.mtimeMs) return 0;
  fs.copyFileSync(from, to);
  return 1;
}

const packages = await fetchPackages();
fs.mkdirSync(targetDir, { recursive: true });
let copied = 0;
for (const file of CORE_FILES) copied += copy(path.join(sourceDir, file), path.join(targetDir, file));
for (const { file } of packages) copied += copy(path.join(CACHE_DIR, file), path.join(targetDir, file));
console.log(`Pyodide 静态文件已就绪（${CORE_FILES.length + packages.length} 个文件，更新 ${copied} 个）`);
