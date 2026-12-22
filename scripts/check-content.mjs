// 校验正式内容：在 Node 版 Pyodide 中运行全部 Python 实例与编程挑战。
// 用法：npm run check:content [-- 关卡slug[/章节slug] ...]            从内容管理系统读取（.env 中的 CMS_URL、CMS_TOKEN）
//       npm run check:content -- --dir <教程目录> [关卡slug ...]   从本地目录读取（courses.json + 各关目录）
// 前置：npm run build（或 node web/scripts/copy-pyodide.js）已把 Pyodide 及扩展包复制到 web/public/pyodide。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPyodide } from 'pyodide';
import { loadContent } from '../server/src/content/indexer.js';
import { loadConfig } from '../server/src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dirIndex = args.indexOf('--dir');
const config = loadConfig();
if (dirIndex >= 0) {
  config.cms.url = '';
  config.contentDir = path.resolve(args[dirIndex + 1] ?? '');
  args.splice(dirIndex, 2);
} else if (!config.cms.url) {
  console.error('请在 .env 中设置 CMS_URL 和 CMS_TOKEN，或用 --dir 指定本地教程目录');
  process.exit(2);
}
const only = new Set(args.map((arg) => arg.split('/')[0]));
const wholeCourses = new Set(args.filter((arg) => !arg.includes('/')));
const wanted = (course, lesson) => !args.length || wholeCourses.has(course) || args.includes(`${course}/${lesson}`);
const courses = (await loadContent(config)).filter((course) => course.status === 'open' && (!only.size || only.has(course.slug)));

const PYODIDE_PUBLIC = path.join(ROOT, 'web', 'public', 'pyodide');
const pyodide = await loadPyodide({
  indexURL: path.join(ROOT, 'node_modules', 'pyodide') + path.sep,
  lockFileURL: path.join(PYODIDE_PUBLIC, 'pyodide-lock.json'),
  packageCacheDir: PYODIDE_PUBLIC + path.sep,
});
let output = '';
pyodide.setStdout({ batched: (text) => (output += text + '\n') });
pyodide.setStderr({ batched: (text) => (output += text + '\n') });
pyodide.setStdin({ error: true });

async function run(code, test = '') {
  output = '';
  await pyodide.loadPackagesFromImports(`${code}\n${test}`, { messageCallback: () => {} });
  if ('matplotlib' in pyodide.loadedPackages) {
    await pyodide.runPythonAsync('import matplotlib\nmatplotlib.use("Agg")\nimport matplotlib.pyplot as _p\n_p.show = lambda *a, **k: _p.close("all")');
  }
  const globals = pyodide.toPy({});
  const started = performance.now();
  try {
    await pyodide.runPythonAsync(code, { globals });
    if (test) await pyodide.runPythonAsync(test, { globals });
    return { ok: true, ms: performance.now() - started, output };
  } catch (error) {
    return { ok: false, ms: performance.now() - started, output, error: String(error.message ?? error).trim().split('\n').slice(-3).join(' | ') };
  } finally {
    globals.destroy();
  }
}

let failures = 0;
let examples = 0;
let exercises = 0;

async function checkTask({ starter, test, solution, timeoutMs }, where) {
  const bad = await run(starter, test);
  const good = await run(solution, test);
  if (bad.ok) {
    failures += 1;
    console.log(`✗ ${where}：初始代码竟然通过了测试`);
  }
  if (!good.ok) {
    failures += 1;
    console.log(`✗ ${where}：参考答案未通过测试：${good.error}`);
  } else if (good.ms > timeoutMs / 2) {
    console.log(`! ${where}：参考答案运行 ${Math.round(good.ms)} ms，接近时限`);
  }
}

function checkImages(html, course, where) {
  for (const [, src] of html.matchAll(/<img src="([^"]+)"/g)) {
    const ok = src.startsWith('images/') ? !config.cms.url && fs.existsSync(path.join(config.contentDir, course, src)) : src.startsWith('/cms/assets/');
    if (ok) continue;
    failures += 1;
    console.log(`✗ ${where}：图片不存在或地址不合规：${src}`);
  }
}

for (const course of courses) {
  for (const lesson of course.lessons) {
    if (!wanted(course.slug, lesson.slug)) continue;
    checkImages(lesson.html, course.slug, `${course.slug}/${lesson.slug}`);
    for (const example of lesson.examples) {
      if (example.lang !== 'python') continue;
      examples += 1;
      const result = await run(example.code);
      const where = `${course.slug}/${lesson.slug} 实例 ${example.n}`;
      const expectError = example.code.includes('预期报错');
      if (expectError) {
        if (result.ok) {
          failures += 1;
          console.log(`✗ ${where}：标注了预期报错，却运行成功`);
        }
      } else if (!result.ok) {
        failures += 1;
        console.log(`✗ ${where}：${result.error}`);
      } else if (!result.output.trim() && !example.code.includes('plt.')) {
        failures += 1;
        console.log(`✗ ${where}：没有任何输出`);
      } else if (result.ms > 5000) {
        console.log(`! ${where}：运行 ${Math.round(result.ms)} ms，偏慢`);
      }
    }
  }
  for (const exercise of course.exercises) {
    if (!wanted(course.slug, exercise.lessonSlug)) continue;
    exercises += 1;
    checkImages(exercise.html, course.slug, `${course.slug} 编程练习 ${exercise.eid}`);
    await checkTask(exercise, `${course.slug} 编程练习 ${exercise.eid}`);
  }
  if (course.challenge && (!args.length || wholeCourses.has(course.slug))) await checkTask(course.challenge, `${course.slug} 编程挑战`);
  const pool = course.questions.filter((q) => !q.lessonSlug).length;
  const practiceLessons = new Set(course.questions.filter((q) => q.lessonSlug).map((q) => q.lessonSlug));
  const missing = course.lessons.filter((lesson) => !practiceLessons.has(lesson.slug)).map((lesson) => lesson.slug);
  console.log(`· ${course.slug}：${course.lessons.length} 章，闯关题 ${pool} 道，章末练习 ${course.questions.length - pool} 道，编程练习 ${course.exercises.length} 道${missing.length ? `（缺练习：${missing.join(', ')}）` : ''}`);
}
console.log(failures ? `\n共 ${failures} 处问题（已检查 ${examples} 个 Python 实例）` : `\n全部通过：${examples} 个 Python 实例，${exercises} 道编程练习，${courses.filter((c) => c.challenge).length} 个编程挑战`);
process.exit(failures ? 1 : 0);
