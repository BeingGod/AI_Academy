/* global loadPyodide */
importScripts('/pyodide/pyodide.js');

const MAX_OUTPUT = 100 * 1024;
const MAX_IMAGES = 20;
let current = null;

const MATPLOTLIB_SETUP = `
import os
os.environ["MPLBACKEND"] = "Agg"
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as _plt
import io as _io, base64 as _base64, _academy

def _academy_show(*args, **kwargs):
    for num in _plt.get_fignums():
        buf = _io.BytesIO()
        _plt.figure(num).savefig(buf, format="png", dpi=96, bbox_inches="tight")
        _academy.image(_base64.b64encode(buf.getvalue()).decode())
    _plt.close("all")

_plt.show = _academy_show
`;

const ready = loadPyodide({ indexURL: '/pyodide/' }).then((pyodide) => {
  pyodide.registerJsModule('_academy', {
    image(data) {
      if (!current || current.images >= MAX_IMAGES) return;
      current.images += 1;
      postMessage({ type: 'image', id: current.id, data });
    },
  });
  return pyodide;
});
ready.then(
  () => postMessage({ type: 'ready' }),
  (error) => postMessage({ type: 'load-error', message: String(error && error.message ? error.message : error) }),
);

let matplotlibReady = false;

function cleanTraceback(message) {
  const marker = 'File "<exec>"';
  const index = message.indexOf(marker);
  if (index < 0) return message;
  return 'Traceback (most recent call last):\n  ' + message.slice(index);
}

function errorText(error) {
  return cleanTraceback(String(error && error.message ? error.message : error));
}

async function loadPackages(pyodide, id, source) {
  const before = new Set(Object.keys(pyodide.loadedPackages));
  const pending = [];
  await pyodide.loadPackagesFromImports(source, {
    messageCallback: (msg) => {
      const match = /^Loading (.+)$/.exec(msg);
      if (match) {
        pending.push(...match[1].split(', '));
        postMessage({ type: 'packages', id, names: match[1] });
      }
    },
    errorCallback: (msg) => postMessage({ type: 'output', id, stream: 'stderr', text: msg + '\n' }),
  });
  const loaded = Object.keys(pyodide.loadedPackages).filter((name) => !before.has(name));
  if (!matplotlibReady && 'matplotlib' in pyodide.loadedPackages) {
    await pyodide.runPythonAsync(MATPLOTLIB_SETUP);
    matplotlibReady = true;
  }
  return loaded;
}

onmessage = async (event) => {
  const { id, code, test = '' } = event.data;
  const pyodide = await ready;
  let size = 0;
  let truncated = false;
  current = { id, images: 0 };
  const emit = (stream) => (text) => {
    if (truncated) return;
    size += text.length + 1;
    if (size > MAX_OUTPUT) {
      truncated = true;
      postMessage({ type: 'output', id, stream: 'stderr', text: '\n[输出超过 100 KB，已截断]\n' });
      return;
    }
    postMessage({ type: 'output', id, stream, text: text + '\n' });
  };
  pyodide.setStdout({ batched: emit('stdout') });
  pyodide.setStderr({ batched: emit('stderr') });
  pyodide.setStdin({ error: true });

  try {
    await loadPackages(pyodide, id, `${code}\n${test}`);
  } catch (error) {
    postMessage({ type: 'done', id, ok: false, phase: 'packages', error: `加载扩展包失败：${errorText(error)}` });
    current = null;
    return;
  }
  postMessage({ type: 'started', id });

  const globals = pyodide.toPy({});
  let phase = 'code';
  try {
    await pyodide.runPythonAsync(code, { globals });
    if (test) {
      phase = 'test';
      await pyodide.runPythonAsync(test, { globals });
    }
    if (matplotlibReady) await pyodide.runPythonAsync('_academy_show()');
    postMessage({ type: 'done', id, ok: true });
  } catch (error) {
    if (matplotlibReady) await pyodide.runPythonAsync('_plt.close("all")').catch(() => {});
    postMessage({ type: 'done', id, ok: false, phase, error: errorText(error) });
  } finally {
    globals.destroy();
    current = null;
  }
};
