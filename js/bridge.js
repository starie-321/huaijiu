// JS <-> Python bridge. The engine package is pure Python, loaded into Pyodide.
export const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
export const ENGINE_FILES = ["__init__.py", "api.py", "clock.py", "customers.py", "daystate.py", "economy.py", "event_effects.py", "events.py", "game.py", "menu.py", "regulars.py", "staff.py", "stalls.py", "upgrades.py"];

export async function bootEngine(onProgress = () => {}) {
  if (typeof loadPyodide !== "function") throw new Error("Could not load Python (Pyodide script missing).");
  onProgress("Loading Python…");
  const pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
  onProgress("Loading kopitiam…");
  pyodide.FS.mkdirTree("/home/pyodide/engine");
  await Promise.all(ENGINE_FILES.map(async (f) => {
    const r = await fetch(`engine/${f}`, { cache: "no-cache" });
    if (!r.ok) throw new Error(`Could not load engine/${f} (${r.status})`);
    pyodide.FS.writeFile(`/home/pyodide/engine/${f}`, await r.text());
  }));
  pyodide.runPython("import sys\nif '/home/pyodide' not in sys.path: sys.path.insert(0, '/home/pyodide')");
  const api = pyodide.pyimport("engine.api");
  const P = (s) => JSON.parse(s);
  return {
    newGame: (seed, forceEvent = null) => P(api.new_game(seed, forceEvent)),
    load: (save) => P(api.load(save)),
    save: () => api.save(),
    step: (dt) => P(api.step(dt)),
    act: (action) => P(api.act(JSON.stringify(action))),
  };
}
