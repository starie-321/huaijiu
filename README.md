# Huai Jiu Kopitiam

A cartoon 3D browser game: you are the towkay of a vintage Singapore kopitiam.
Python game engine (runs in the browser via Pyodide) + Three.js + HTML UI.

## Run
```bash
python3 -m http.server 8000
```
Open http://localhost:8000/

## Test
```bash
pip install -r requirements-dev.txt && python3 -m pytest -q
node tests/e2e/smoke.mjs
```
