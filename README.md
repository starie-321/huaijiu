# Huai Jiu Kopitiam 懷舊咖啡店

A cartoon 3D browser game: you are the **towkay** of a vintage Singapore kopitiam.
Brew kopi and teh from orders shouted in kopitiam lingo, serve kaya toast and soft-boiled eggs,
keep the tables clean, then balance the books after closing. Some days bring special events.

The game rules are a pure-Python engine (`engine/`) that runs in the browser through Pyodide.
Three.js draws the shop, plain HTML/CSS draws the UI, and Web Audio generates all music and sound.
There are no model, texture or audio files: everything is built in code.

**New here? See [QUICKSTART.md](QUICKSTART.md)**: double-click `start.bat` (Windows) or run `./start.sh` (Mac/Linux).

## How to play
- **Day (6am–6pm, about 13 real minutes):** you see the shop through the towkay's eyes, from behind the
  counter. Orders appear as tickets across the top. Hold a pot or can to lift it over the cup and pour (milk
  first, then kopi, teh or Milo up to the red line), tap the sugar jar per spoon, tap the ice box for peng,
  then ring the bell. Kaya toast browns on the charcoal grill and soft-boiled eggs need 5–7 seconds in the pot.
  **V** switches to an overview of the whole shop.
- Ah Boy (and any waiters you hire) carry each order to the table, and the customer reacts when it arrives.
- Customers also order dishes from the hawker stalls. The hawker cooks and walks the plate over, and you take a cut.
- Wrong drinks or slow service drain patience. Angry customers hurt your reputation.
- Dirty tables block seating. Click one (or press **C**) to clear it yourself, or hire waiters.
- **After closing:** the ledger shows takings, wages, fines and spoilage. Use the tabs to buy stock,
  set prices, buy upgrades, hire or let go of waiters, and choose the hawker stalls that rent space.
- Short on cash? The Ah Long lends $10 at a time, at 10% interest. There is no game over.
- Reach 5 stars to win **Kopitiam of the Year**.
- The game saves itself in the browser as you play. Reloading resumes where you left off (paused, if mid-day).

### Lingo
| Word | Means |
|---|---|
| Kopi / Teh / Milo / Yuan Yang | coffee / tea / chocolate malt / half coffee, half tea |
| (nothing) / -C / -O | condensed milk / evaporated milk / no milk |
| kosong / siew dai / (nothing) / ga dai | 0 / 1 / 2 / 3 spoons of sugar |
| peng | iced |

The cheat-sheet opens automatically on days 1–3 (press **L** any time).

### Controls
| Key | Action |
|---|---|
| Hold mouse on a pot or can | pour into the cup |
| Hold 1–5 | pour kopi / teh / Milo / condensed / evaporated |
| S / I | sugar spoon / ice |
| Enter | ring the bell to serve |
| Backspace | pour the cup away |
| T / E / K | next step: toast / eggs / mooncake |
| V | counter view / whole-shop view (drag to turn it) |
| C | clear a dirty table |
| L | lingo cheat-sheet |
| M | mute |
| P / Esc | pause |

Mute and volume are under **Sound** in the HUD.

## Run locally
```bash
./start.sh          # or start.bat on Windows; opens the browser for you
```
or manually:
```bash
python3 -m http.server 8000
```
Open http://localhost:8000/ (an internet connection is needed for the Pyodide, Three.js and font CDNs).

### Debug URL parameters
- `?speed=N` runs time N× faster (max 60), e.g. `?speed=20`.
- `?event=<id>` forces today's event: `cny`, `midautumn`, `rain`, `inspector`, `fourd`, `booking`, `outage`, `reporter`, `celebration`.
- `?seed=N` fixes the random seed for a new game.

## Tests
```bash
pip install -r requirements-dev.txt
python3 -m pytest -q
node tests/e2e/smoke.mjs
```
Other browser checks (need Playwright with Chromium):
- `node tests/e2e/layout_shots.mjs OUTDIR`: day-1 screenshots at 1440×860 and 1024×768.
- `node tests/e2e/event_shots.mjs OUTDIR`: a screenshot of each event day.
- `node tests/e2e/upgraded_shot.mjs SAVE.json OUTDIR`: a fully upgraded shop from a save file.
- `node tests/e2e/playthrough.mjs [event...]`: plays days through the UI on every event (slow; `normal` = no event).
- `node tests/e2e/resume.mjs`: reloads resume morning purchases, the day in progress and the ledger.
- `node tests/e2e/audio_levels.mjs`: music and sound levels.

## Deploy to GitHub Pages
The game is static files only. In the repository settings, enable **Pages**, choose
"Deploy from a branch", and pick this branch with the `/ (root)` folder. The game is then served at
`https://<user>.github.io/<repo>/`.

## Layout
```
engine/      pure-Python rules (menu, clock, customers, economy, staff, events, upgrades, stalls, game, api)
js/          bridge (Pyodide), scene/ (Three.js), ui/ (HTML), audio/ (Web Audio)
css/         styles
tests/       pytest for the engine, tests/e2e for the browser
docs/        design spec, plan and the visual mockup
```
