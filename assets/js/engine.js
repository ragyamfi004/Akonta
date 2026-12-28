// Not used by the app or the website now: phones run the JavaScript copies in app/js (docs/decisions/0001).
// Engine bridge: loads Pyodide once, loads the akonta Python package, calls a function.
// See docs/ARCHITECTURE.md. The maths lives in py/akonta; nothing here knows any formula.

const PYODIDE_VERSION = "314.0.8";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

// Every Python file the site needs. Add new files here when you add them to py/akonta.
const PY_FILES = [
  "akonta/__init__.py",
  "akonta/core/__init__.py",
  "akonta/core/result.py",
  "akonta/core/money.py",
  "akonta/finance/__init__.py",
  "akonta/finance/interest.py",
];

const SITE_ROOT = new URL("../../", import.meta.url); // works locally and on GitHub Pages
let ready = null;

export function start(onStatus = () => {}) {
  if (!ready) {
    ready = (async () => {
      onStatus("Loading the maths engine (first visit only)…");
      let py;
      try {
        const { loadPyodide } = await import(`${PYODIDE_URL}pyodide.mjs`);
        py = await loadPyodide({ indexURL: PYODIDE_URL });
      } catch {
        throw new Error("Couldn't load the maths engine. Check your internet connection and try again.");
      }
      for (const file of PY_FILES) {
        const res = await fetch(new URL(`py/${file}`, SITE_ROOT));
        if (!res.ok) throw new Error(`Could not load ${file}`);
        const path = `/home/pyodide/${file}`;
        py.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
        py.FS.writeFile(path, await res.text());
      }
      py.runPython("import sys; sys.path.insert(0, '/home/pyodide')");
      onStatus("");
      return py;
    })();
    ready.catch(() => { ready = null; }); // let a later click try again
  }
  return ready;
}

// call("akonta.finance.interest", "simple_interest", {principal: 5000, ...})
// Returns the Result as a plain object, or throws an Error with the Python message.
export async function call(module, fn, kwargs, onStatus) {
  const py = await start(onStatus);
  const f = py.pyimport(module)[fn];
  try {
    const result = f.callKwargs(kwargs);
    const plain = result.to_dict().toJs({ dict_converter: Object.fromEntries });
    result.destroy();
    return plain;
  } catch (err) {
    // Python's ValueError text is the last line of the traceback
    const msg = String(err.message || err).trim().split("\n").pop().replace(/^\w+Error: /, "");
    throw new Error(msg);
  }
}
