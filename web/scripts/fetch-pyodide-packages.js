import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pyodideDir = path.dirname(require.resolve('pyodide/package.json'));
const { version } = JSON.parse(fs.readFileSync(path.join(pyodideDir, 'package.json'), 'utf8'));

export const ROOT_PACKAGES = ['numpy', 'pandas', 'scipy', 'scikit-learn', 'matplotlib'];
export const CACHE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.pyodide-cache');
const BASE_URL = (process.env.PYODIDE_PACKAGE_BASE || `https://cdn.jsdelivr.net/pyodide/v${version}/full/`).replace(/\/?$/, '/');

export function packageFiles() {
  const lock = JSON.parse(fs.readFileSync(path.join(pyodideDir, 'pyodide-lock.json'), 'utf8'));
  const needed = new Map();
  const stack = [...ROOT_PACKAGES];
  while (stack.length) {
    const name = stack.pop();
    if (needed.has(name)) continue;
    const info = lock.packages[name];
    if (!info) throw new Error(`pyodide-lock.json 中没有包 ${name}`);
    needed.set(name, info);
    stack.push(...info.depends);
  }
  return [...needed.values()].map((info) => ({ file: info.file_name, sha256: info.sha256 }));
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

async function download(url, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      if (attempt >= attempts) throw new Error(`下载失败 ${url}：${error.message}`);
    }
  }
}

export async function fetchPackages() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  let downloaded = 0;
  let bytes = 0;
  for (const { file, sha256: expected } of packageFiles()) {
    const target = path.join(CACHE_DIR, file);
    if (fs.existsSync(target) && sha256(target) === expected) continue;
    const data = await download(BASE_URL + file);
    const actual = crypto.createHash('sha256').update(data).digest('hex');
    if (actual !== expected) throw new Error(`${file} 校验失败：sha256 ${actual} ≠ ${expected}`);
    fs.writeFileSync(target, data);
    downloaded += 1;
    bytes += data.length;
  }
  if (downloaded) console.log(`Pyodide 扩展包：下载 ${downloaded} 个，${(bytes / 1024 / 1024).toFixed(1)} MB（来源 ${BASE_URL}）`);
  return packageFiles();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fetchPackages().then(
    (files) => console.log(`Pyodide 扩展包已就绪：${files.length} 个文件`),
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}
