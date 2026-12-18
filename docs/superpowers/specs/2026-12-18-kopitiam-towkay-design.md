# Huai Jiu Kopitiam — Design

## Intent
A browser game about one day at a time in a vintage (1970s–80s) Singapore kopitiam. The player is the **towkay**: hands-on at the drinks counter during the day, managing the shop after closing. Daily kopitiam life plays out around them; some days bring special events. Visuals are 3D, cartoon style. Game logic is written in Python; UI is HTML.

## Goals
- Warm, nostalgic, lively scene: it should *feel* like a kopitiam (marble tables, ceiling fans, uncles, aunties, kopi lingo).
- Satisfying counter rush: decode orders in kopitiam lingo, brew correctly, serve before patience runs out.
- Reason to play day after day: money, reputation, upgrades, and a calendar of events.
- Playable from a single static link (GitHub Pages), no install, no server.

## Non-goals (v1)
- Free-roaming character control, multiplayer, mobile-first layout (desktop browser first; should not break on tablet).
- Imported 3D models or textures — everything built from primitives in code.
- Voice acting.

## Anti-goals
- Feeling like a generic restaurant sim with kopitiam paint — lingo, characters and events must be specific.
- Long blank loading with no feedback (Pyodide load must show a themed loading screen).
- Python logic tangled into JS — the engine must be pure Python, testable without a browser.

## Constraints
- Python engine runs in browser via **Pyodide** (CDN). 3D via **Three.js** (CDN, ES modules). UI via plain HTML/CSS/JS.
- Static files only. Save data in `localStorage` (Python serializes to JSON, JS stores it).

## Approaches considered
1. **Pyodide in browser + Three.js + HTML UI** — single static site, ~5–10s first load. **Chosen**: meets all requirements, shareable by link.
2. FastAPI server + browser frontend over WebSocket — instant load, but needs hosting; latency hurts the counter mini-game.
3. Panda3D/Ursina native — real Python 3D engine but desktop-only and no HTML UI; ruled out.

## Architecture
```
index.html
css/        style.css (vintage UI theme)
js/
  main.js       boot: loading screen, load Pyodide, mount engine package, start loop
  bridge.js     JS <-> Python: engine.step(dt) -> JSON state/events; engine.act(action)
  scene/        Three.js: shop.js (building/furniture), people.js (cartoon characters),
                animate.js (walk, sit, sip, fan spin), lighting.js (time-of-day), events.js (event decor)
  ui/           hud.js, counter.js (brew panel), tickets.js, dialogue.js, ledger.js, calendar.js
engine/        pure Python package, loaded into Pyodide
  game.py       Game facade: new/load/save, step(dt), act(action), snapshot()
  clock.py      day clock 06:00–18:00 over ~8 real minutes; rush curves
  menu.py       drinks/food, lingo parser + generator, recipes, prices
  customers.py  spawning, seating, patience, ordering, paying, regulars
  staff.py      helpers that clear tables
  stalls.py     hawker stalls (ambient + rent income)
  events.py     event definitions + scheduler (seeded per day)
  economy.py    money, stock, upgrades, reputation
  ledger.py     end-of-day summary, purchases, price setting
tests/         pytest for engine (runs natively, no browser)
```
- **Loop:** JS `requestAnimationFrame` renders every frame; calls `engine.step(dt)` at fixed 10 Hz. Engine returns a snapshot (entities with ids, positions/targets, states) plus a list of one-shot events (`customer_arrived`, `order_placed`, `served`, `event_started`…). Scene interpolates movement between snapshots.
- **Actions:** UI sends JSON actions (`{"type":"brew","drink":{...}}`, `{"type":"serve","order_id":..}`, `{"type":"buy","item":..}`) via `engine.act`.
- Engine is deterministic given a seed (day number + save seed) for testability.

## Gameplay

### Day loop
1. **Morning briefing** (HTML card): date, weather, today's event if any, stock levels.
2. **Open shop 06:00 → close 18:00** (~8 min). Rushes: breakfast (07–09), lunch (12–13:30), tea break (15–16).
3. **Closing → Ledger** screen: earnings, tips, wastage, reputation change, buy stock, set prices, buy upgrades, hire/fire helpers, view calendar → next day. Auto-save.

### Counter (player's job)
- Customers sit; an order ticket appears on the rail in lingo, e.g. "Kopi-C siew dai peng", "Teh-O kosong", "Kaya toast set".
- Brew panel (HTML, opens by clicking the ticket or counter): choose **base** (Kopi, Teh, Milo, Yuan Yang) → **milk** (condensed default / -O none / -C evaporated) → **sugar** (normal / siew dai less / ga dai more / kosong none) → **temp** (hot / peng iced) → pour. Brew takes a short timed pour (hold-to-pour bar; over/under pour lowers quality).
- Food at counter: kaya toast (toast timer — don't burn) and soft-boiled eggs (timer).
- Serve: drag/click finished cup to the ticket. Correct + fast = full pay + tip + satisfaction; wrong = complaint, remake or discount.
- A lingo cheat-sheet is available (toggle), off by default after day 3.

### Customers
- Types: office worker (impatient, morning), uncles (slow, chess, long stay), aunties (chatty, groups), students (cheap, afternoon), trishaw rider, newspaper seller.
- **Regulars** (~8 named characters, e.g. Uncle Lim, Auntie Mei, Ah Boy) with fixed orders, short dialogue lines, and mini-stories across days. Regular says "the usual" once you've served them correctly 3 times.
- Patience meter above head; leaving angry hurts reputation.

### Ambient life
- Ceiling fans spin, radio (upgrade) plays, uncles play Chinese chess, someone reads the newspaper, a cat wanders, stall hawkers cook with steam puffs, birds in cages (upgrade), rain on zinc roof on rainy days.

### Helpers & stalls
- Helpers (0–3) automatically clear tables; dirty tables block seating. Hire cost per day.
- 3–4 hawker stall slots (e.g., chicken rice, char kway teow, popiah) run automatically; they bring customers and pay daily rent. Stall slots unlock via upgrades.

### Events (~1 in 3 days, seeded, shown on calendar 1 day ahead)
| Event | Effect |
|---|---|
| Chinese New Year | red decor, lion dance troupe visits, big crowd, ang bao tips |
| Rainstorm | extra customers sheltering, long stays, rain visuals |
| Health inspector | visits mid-day; dirty tables / wrong orders cost a fine, clean shop gives a reputation boost |
| 4D results day | crowd of uncles debating numbers; one wins and tips big |
| Wedding/birthday booking | group of 8 arrives at a set time with a big order |
| Mid-Autumn | lanterns, mooncake sales at counter |
| Power outage | fans stop, no peng (iced) drinks for an hour |
| Film crew / newspaper reporter | perfect service for 1 hour = big reputation |

### Economy & progression
- Money (cents-based ints), stock (coffee powder, tea leaves, condensed milk, evaporated milk, sugar, Milo, bread, kaya, eggs, ice). Running out = can't make that item.
- Reputation 1–5 stars → affects customer volume and unlocks events/regulars.
- Upgrades: extra tables, second coffee sock/kettle (faster brewing), radio, bird cages, new stall slot, fridge (more ice), tiled floor/signboard (cosmetic + rep).
- Endless play; milestone "Kopitiam of the Year" at 5 stars with a celebratory day.

## Visual direction
- Low-poly cartoon built from Three.js primitives; `MeshToonMaterial` + outline pass for a cel-shaded look.
- Fixed isometric-ish orthographic camera, slight pan/zoom allowed.
- Palette: mint-green walls, terrazzo floor, white marble tabletops with dark wood legs, red/green tiles, warm sunlight. Lighting shifts dawn → midday → late afternoon.
- Chunky characters: big heads, simple faces, distinct outfits (singlets, samfu, office shirts, school uniform).

## UI direction
- HTML overlay, vintage Singapore signage feel: hand-painted shop-sign fonts, cream paper, red/green accents.
- HUD: clock, money, reputation stars, today's event badge. Ticket rail at top, brew panel bottom-right, dialogue bubbles anchored to characters.
- Screens: loading (kopi pouring animation), title/new/continue, morning briefing, ledger, calendar, settings.

## Audio (added on approval)
- **Background music**, original tunes generated in the browser with the Web Audio API (no audio files): plucked-string melodies on a pentatonic scale, in the mellow style of old Singapore radio. Loops: morning (calm), rush (faster), late afternoon (wind-down), ledger (gentle), plus an event loop for Chinese New Year (festive gongs and cymbals, an original melody, not an existing song).
- **Ambient sound and effects** (also generated): fan hum, background chatter, cups clinking, the pour, the cash register, rain on the roof.
- Starts after the first click (a browser rule). Volume sliders for music and effects plus a mute button, saved with settings.
- Python sends a "mood" with each update (morning/rush/evening/event). JS picks the music loop to match.

## Decisions from review
- **Clearing tables:** the player starts with 1 helper. The towkay can also click a dirty table to clear it, which takes them off the counter for a few seconds.
- **No game over:** when money runs short, the player can borrow from the Ah Long (moneylender). The loan is repaid automatically from takings with interest, and reputation drops a little while a loan is outstanding.
- **Build order:** first a complete ordinary day you can play (counter, customers, helper, ledger, save, music). Then regulars, events, upgrades/stalls/extra helpers, and polish, in that order.
- **Visual approval:** the look is approved as in `docs/mockups/visual-mockup.html`. Use it as the visual reference.

## Testing
- `pytest` on the engine natively: lingo parsing/generation round-trip, recipe checks, clock/rush curves, customer lifecycle, event scheduling determinism, economy, save/load round-trip.
- Playwright smoke test: page loads, Pyodide boots, one in-game day can be fast-forwarded to the ledger with no console errors.

## Left to the builder
- Exact numbers (prices, patience, spawn rates) — tune for fun.
- Exact character art details, regular names/dialogue beyond the examples.
- Outline technique (post-process vs inverted hull).
