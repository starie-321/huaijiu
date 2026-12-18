# Huai Jiu Kopitiam Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser game where the player is the towkay of a vintage kopitiam. It has a Python engine running in Pyodide, a Three.js cartoon 3D scene, an HTML UI and generated background music.

**Architecture:** A pure-Python `engine/` package holds all game rules and is tested natively with pytest. In the browser, Pyodide loads that package. JS calls `api.step(dt)` and `api.act(json)`, which exchange JSON strings. Three.js draws the scene from each snapshot, and HTML/CSS draws the UI. Web Audio generates the music and sound effects.

**Tech Stack:** Python 3.11+ (pytest), Pyodide 0.26.4 (`https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js`), Three.js 0.170.0 (jsDelivr importmap, as in the mockup), plain ES modules, Google Fonts Lilita One + Nunito, Playwright (pre-installed) for the e2e checks.

**Spec:** `docs/superpowers/specs/2026-12-18-kopitiam-towkay-design.md`
**Visual reference:** `docs/mockups/visual-mockup.html`. Match its palette, toon materials, outlines, camera, characters and UI styling.

## Global Constraints

- Static files only. Run locally with `python3 -m http.server 8000` from the repo root and open `http://localhost:8000/`.
- The engine is pure Python: no `js`/`pyodide` imports inside `engine/`. The only boundary is `engine/api.py` (JSON strings in, JSON strings out).
- Money is stored as integer cents everywhere.
- The engine is deterministic: all randomness comes from a `random.Random` seeded from `(save_seed, day)`.
- No imported 3D models, textures or audio files. Everything is built in code.
- Desktop first. Must not break at 1024×768 (tablet landscape).
- Save to `localStorage` key `hjk-save-v1`, including a `"version": 1` field. Settings go under key `hjk-settings-v1`.
- Music uses original melodies only, never existing songs (CNY songs included).
- Lingo strings must match the generator exactly, e.g. `"Kopi-C siew dai peng"`, `"Teh-O kosong"`, `"Kopi"`.

## Review Focus

1. **Stock runs out mid-rush.** Sold-out items are greyed out in the brew panel. New customers only order what's in stock, and if nothing is, they leave with a "sold out" line. Serving an item with no stock is rejected, not crashed. Covered in Task 4 and Task 6.
2. **The tab is backgrounded and then returns.** A huge frame gap must not skip the day or fast-forward patience. The JS clamps each frame's dt to 0.25s and the engine clamps each step to 1.0s. Covered in Task 2 and Task 7.
3. **The save is corrupt or from another version.** The game must not show a blank screen: it starts a new game and shows a "save could not be loaded" notice. Covered in Task 6 and Task 7.
4. **Pyodide or a CDN fails to load.** The loading screen shows a plain error and a Retry button. Covered in Task 7.
5. **Every table is taken or dirty.** Arriving parties wait at the door (max 4 parties). Waiting drains their patience, and they leave angry when it runs out. Nothing deadlocks. Covered in Task 3.

---

## Engine contracts (used by every task)

**Snapshot** (`api.step` returns `json.dumps` of this):
```json
{"phase":"briefing|open|ledger","day":3,"minute":462,"clock_text":"7:42 AM","mood":"morning|rush|evening|ledger|event",
 "money":1240,"reputation":3.0,"loan":0,"paused":false,"towkay_busy":0.0,
 "event":null,
 "tables":[{"id":0,"dirty":false,"party":[12,13]}],
 "queue":[{"party_id":5,"size":2}],
 "customers":[{"id":12,"kind":"uncle","name":"Uncle Lim","state":"walking_in|seated|served|leaving","table":0,"seat":1,"patience":0.8}],
 "orders":[{"id":30,"customer_id":12,"item":"drink","text":"Kopi-O kosong","patience":0.8}],
 "helpers":[{"id":0,"state":"idle|walking|clearing","table":null}],
 "stock":{"coffee":40,"tea":40,"condensed":20,"evaporated":20,"sugar":60,"milo":20,"bread":20,"kaya":20,"eggs":30,"ice":40},
 "prices":{"kopi":60,"teh":60,"milo":80,"yuanyang":70,"iced_extra":10,"kaya_toast":120,"soft_eggs":80},
 "ledger":null,
 "fx":[{"type":"customer_arrived","id":12}]}
```
`fx` holds one-time events emitted since the last step: `customer_arrived, order_placed, served_ok, served_wrong, customer_left_happy, customer_left_angry, sold_out, table_dirty, table_cleared, day_closed, coin`.

**Actions** (`api.act(json)` returns `{"ok":bool,"error":str|null,"snapshot":{...}}`):
`start_day` · `serve {order_id, drink:{base,milk,sugar,temp}|null, food:"kaya_toast"|"soft_eggs"|null, quality:0..1}` · `clear_table {table_id}` · `buy_stock {item, qty}` · `set_price {key, cents}` · `borrow {cents}` · `pause {value:bool}` · `next_day`.
Later milestones add: `buy_upgrade {id}`, `hire`, `fire`, `rent_stall {slot, stall}`.

---

# Milestone 1: one complete ordinary day you can play

### Task 1: Project setup, menu and lingo

**Files:**
- Create: `engine/__init__.py`, `engine/menu.py`, `tests/test_menu.py`, `requirements-dev.txt` (`pytest`), `pytest.ini` (`testpaths = tests`), `.gitignore`, `README.md` (how to run and test)

**Interfaces:**
- Produces:
  - `@dataclass(frozen=True) class Drink: base: str; milk: str = "condensed"; sugar: str = "normal"; temp: str = "hot"`. Valid values: base `kopi|teh|milo|yuanyang`, milk `condensed|none|evaporated`, sugar `normal|less|more|none`, temp `hot|iced`.
  - `to_lingo(d: Drink) -> str`, `parse_lingo(s: str) -> Drink` (raises `ValueError`)
  - `FOODS = ("kaya_toast", "soft_eggs")`, `FOOD_NAMES = {"kaya_toast": "Kaya toast set", "soft_eggs": "Soft-boiled eggs"}`
  - `DEFAULT_PRICES: dict[str,int]` (the values in the snapshot above)
  - `price_of(item: Drink | str, prices: dict) -> int`
  - `RECIPES: dict` → `ingredients(item: Drink | str) -> dict[str,int]`. Rules: kopi uses coffee 1, teh uses tea 1, yuanyang uses coffee 1 + tea 1, milo uses milo 1. Milk adds condensed 1 or evaporated 1. Sugar normal/less adds sugar 1, more adds sugar 2. Iced adds ice 1. kaya_toast uses bread 2 + kaya 1. soft_eggs uses eggs 2.
  - `score(order: Drink | str, made: Drink | str, quality: float) -> float`. Returns 0.0 if they differ, otherwise `quality` clamped to 0..1.
  - `random_drink(rng) -> Drink`
- Lingo format: `{Base}{-O|-C} {siew dai|ga dai|kosong} {peng}` with empty parts dropped. Base names are `Kopi`, `Teh`, `Milo`, `Yuan Yang`. Milo and Yuan Yang take no -O/-C suffix (milk is always condensed). The parser also accepts `si` as a synonym for `-C` (`"Teh si kosong"`) and is case-insensitive.

- [ ] **Step 1: Write the failing tests**
```python
from engine.menu import Drink, to_lingo, parse_lingo, score, ingredients, price_of, DEFAULT_PRICES
import random, pytest

@pytest.mark.parametrize("d,s", [
    (Drink("kopi"), "Kopi"),
    (Drink("kopi","none","none"), "Kopi-O kosong"),
    (Drink("kopi","evaporated","less","iced"), "Kopi-C siew dai peng"),
    (Drink("teh","condensed","more"), "Teh ga dai"),
    (Drink("milo",temp="iced"), "Milo peng"),
    (Drink("yuanyang",sugar="less"), "Yuan Yang siew dai"),
])
def test_lingo_roundtrip(d, s):
    assert to_lingo(d) == s and parse_lingo(s) == d

def test_si_synonym_and_case():
    assert parse_lingo("teh si kosong") == Drink("teh","evaporated","none")

def test_parse_rejects_garbage():
    with pytest.raises(ValueError): parse_lingo("bubble tea")

def test_all_random_drinks_roundtrip():
    r = random.Random(1)
    for _ in range(300):
        d = __import__("engine.menu").menu.random_drink(r); assert parse_lingo(to_lingo(d)) == d

def test_score():
    o = Drink("kopi","evaporated","less","iced")
    assert score(o, o, 0.9) == 0.9 and score(o, Drink("kopi"), 1.0) == 0.0
    assert score("kaya_toast", "kaya_toast", 1.4) == 1.0

def test_ingredients_and_price():
    assert ingredients(Drink("yuanyang",temp="iced")) == {"coffee":1,"tea":1,"condensed":1,"sugar":1,"ice":1}
    assert ingredients(Drink("kopi","none","none")) == {"coffee":1}
    assert price_of(Drink("kopi",temp="iced"), DEFAULT_PRICES) == 70
    assert price_of("kaya_toast", DEFAULT_PRICES) == 120
```
- [ ] **Step 2:** Run `pytest tests/test_menu.py -v`. Expected: FAIL (ImportError).
- [ ] **Step 3:** Implement `engine/menu.py` to the interfaces above. `random_drink` should give milo and yuanyang `milk="condensed"`.
- [ ] **Step 4:** Run `pytest -v`. Expected: all PASS.
- [ ] **Step 5:** Commit `"engine: menu, lingo parser/generator, recipes"`.

### Task 2: Day clock and customer arrival curve

**Files:** Create `engine/clock.py`, `tests/test_clock.py`

**Interfaces:**
- Produces: `DAY_START = 360`, `DAY_END = 1080` (game minutes), `REAL_SECONDS_PER_DAY = 480`, `MAX_STEP = 1.0`.
  `class Clock: minute: float; advance(dt_real: float) -> float` (clamps dt to `[0, MAX_STEP]`, returns the game minutes advanced, stops at DAY_END) · `closed -> bool` · `text() -> str` (`"7:42 AM"`) · `mood() -> str` (`"rush"` during 07:00–09:00, 12:00–13:30 and 15:00–16:00; `"morning"` before 12:00 otherwise; `"evening"` after).
  `arrival_rate(minute: float, reputation: float) -> float`: parties per game minute. Base 0.12, rush 0.45, multiplied by `0.6 + 0.2*reputation`, and 0 once 17:45 is reached (no new arrivals in the last 15 minutes).

- [ ] **Step 1: Failing tests**
```python
from engine.clock import Clock, arrival_rate, DAY_END
def test_full_day_takes_480_real_seconds():
    c = Clock(); [c.advance(0.5) for _ in range(959)]; assert not c.closed
    c.advance(0.5); assert c.closed and c.minute == DAY_END
def test_dt_is_clamped():
    c = Clock(); c.advance(100.0); assert c.minute == 360 + 1.5
def test_text_and_mood():
    c = Clock(); c.minute = 462; assert c.text() == "7:42 AM" and c.mood() == "rush"
    c.minute = 600; assert c.mood() == "morning"; c.minute = 1000; assert c.mood() == "evening"
    c.minute = 780; assert c.text() == "1:00 PM"
def test_rates():
    assert arrival_rate(480, 3.0) > arrival_rate(600, 3.0) > 0
    assert arrival_rate(1070, 5.0) == 0
    assert arrival_rate(480, 5.0) > arrival_rate(480, 1.0)
```
- [ ] **Step 2:** Run it and confirm it FAILs.
- [ ] **Step 3:** Implement. Game minutes per real second = 720/480 = 1.5.
- [ ] **Step 4:** Run it and confirm it PASSes.
- [ ] **Step 5:** Commit `"engine: day clock and arrival curve"`.

### Task 3: Tables, parties and customers

**Files:** Create `engine/customers.py`, `tests/test_customers.py`

**Interfaces:**
- Consumes: `menu.random_drink`, `menu.FOODS`, `clock.arrival_rate`.
- Produces:
  - `KINDS = {"office": {"patience_min": 4, "stay": (10, 20)}, "uncle": {"patience_min": 9, "stay": (40, 90)}, "auntie": {"patience_min": 6, "stay": (25, 45), "party": (2, 3)}, "student": {"patience_min": 5, "stay": (15, 30), "party": (1, 2)}, "trishaw": {"patience_min": 7, "stay": (15, 25)}}`. Patience is in game minutes until it reaches 0. Stay is how long they remain after being served.
  - `@dataclass Customer(id, kind, name, party_id, state, table=None, seat=None, patience=1.0, order=None, served=False, satisfaction=0.0)` and `@dataclass Order(id, customer_id, item, created_minute)`, where `item` is a `Drink` or a food string.
  - `class Shop(rng, n_tables=6, seats=4)` with:
    - `tables: list[Table(id, dirty=False, party=[])]`, `queue: list[party_id]`, `customers: dict[int, Customer]`, `orders: dict[int, Order]`
    - `update(game_minutes: float, minute: float, reputation: float, can_make) -> list[dict]` (returns fx). `can_make(item) -> bool` checks stock.
    - `serve(order_id, item, quality) -> tuple[str, Customer]`, where the str is `"ok"|"wrong"|"no_order"`
    - `clear(table_id) -> bool`
  - Lifecycle:
    1. Arrival: a Poisson draw `rng.random() < rate*dt` creates a party, which joins the queue and goes to the first clean, empty table. If the queue already holds 4 parties, the arrival is dropped.
    2. Seated: after 1 game minute in `walking_in`, the customer becomes `seated` and places an order (a drink, plus food 30% of the time) using only items where `can_make` is true. If nothing can be made, they emit `sold_out` and leave angry.
    3. Waiting: patience drains at `1/patience_min` per game minute, both in the queue and while waiting for an order. At 0 they leave angry (`customer_left_angry`) and their orders are removed.
    4. Wrong item: emits `served_wrong` and costs 0.2 patience.
    5. All of a customer's orders served: they become `served` for the stay duration, then leave happy (`customer_left_happy`).
    6. When the last party member leaves, the table becomes `dirty` (`table_dirty`).
  - Satisfaction for a customer is the mean of `score × (0.5 + 0.5 × patience at serve time)`.

- [ ] **Step 1: Failing tests** (use the `run(shop, minutes)` helper that steps in 0.25-minute increments):
```python
def test_party_seats_orders_and_leaves_dirty(): # force one party via shop.spawn_party("office"), run 2 min
    # assert state seated, exactly 1 drink order; serve it with the correct Drink, quality 1.0 -> "ok";
    # run 25 min -> customer gone, tables[0].dirty is True, fx contained customer_left_happy and table_dirty
def test_wrong_drink_penalised(): # serve a different Drink -> "wrong", patience dropped by 0.2, order still open
def test_impatient_customer_leaves_angry(): # office, never served, run 6 min -> gone, fx customer_left_angry, order removed
def test_full_shop_queues_then_gives_up(): # mark all 6 tables dirty, spawn 5 parties -> len(queue) == 4; run 10 min -> queue empty, angry fx count == 4
def test_sold_out_only_orders_makeable(): # can_make = lambda i: i == "kaya_toast" or (hasattr(i,"base") and i.base == "teh") -> every order is teh or kaya_toast across 50 parties
def test_nothing_makeable_leaves(): # can_make always False -> fx sold_out and customer_left_angry
def test_clear_makes_table_usable(): # dirty table, clear() True, queued party seats on next update
def test_deterministic(): # two Shops with Random(7), same update sequence -> identical customers dicts
```
Write these out as real pytest functions with the assertions described in the comments.
- [ ] **Step 2:** Run them and confirm they FAIL.
- [ ] **Step 3:** Implement `engine/customers.py`. Names come from a small list per kind (e.g. office "Office guy"/"Clerk", auntie "Auntie"). Regulars are added in Task 12.
- [ ] **Step 4:** Run them and confirm they PASS.
- [ ] **Step 5:** Commit `"engine: tables, parties, customers lifecycle"`.

### Task 4: Economy (money, stock, prices, reputation, loans)

**Files:** Create `engine/economy.py`, `tests/test_economy.py`

**Interfaces:**
- Consumes: `menu.ingredients`, `menu.price_of`, `menu.DEFAULT_PRICES`.
- Produces:
  - `START_MONEY = 2000`
  - `START_STOCK = {"coffee":40,"tea":40,"condensed":20,"evaporated":20,"sugar":60,"milo":20,"bread":20,"kaya":20,"eggs":30,"ice":40}`
  - `STOCK_COST = {"coffee":10,"tea":10,"condensed":50,"evaporated":50,"sugar":2,"milo":20,"bread":5,"kaya":30,"eggs":10,"ice":3}` (cents per unit)
  - `class Economy`: `money, stock, prices, reputation=3.0, loan=0`, plus a `day` record `{"sales":0,"tips":0,"wastage":0,"angry":0,"served":0,"satisfaction":[]}`
  - `can_make(item) -> bool`
  - `consume(item) -> bool` (False and no change if short of stock)
  - `charge(item, satisfaction) -> int` (price, plus a tip of 10–20 cents when satisfaction ≥ 0.8; returns cents taken)
  - `waste(item)` (consumes stock, records the cost as wastage)
  - `buy(item, qty) -> str|None` (error `"not_enough_money"` or `"unknown_item"`)
  - `set_price(key, cents) -> str|None` (allowed range 50%–200% of the default)
  - `borrow(cents) -> str|None` (multiples of 1000, total loan ≤ 5000; adds 10% interest to `loan`)
  - `close_day(wages: int) -> dict` (summary: `sales`, `tips`, `wages`, `loan_repaid`, `profit`, `rep_change`, `reputation`). Automatic repayment = min(loan, 25% of positive profit). `rep_change` = clamp((mean_sat − 0.6) × 0.5, −0.3, 0.3) − 0.05 × angry, minus a further 0.1 if a loan is outstanding. Reputation stays within [1, 5]. Afterwards the day record resets.
  - Price elasticity (keep it simple): customers' `satisfaction` is multiplied by `clamp(1.2 − 0.4 × price/default, 0.6, 1.0)`.

- [ ] **Step 1: Failing tests**: `test_consume_and_can_make` (empty coffee → can_make Kopi False, Teh True) · `test_charge_and_tip` (iced kopi at sat 0.9 → 70 + tip in [10,20]) · `test_buy_insufficient_money` (money stays unchanged) · `test_money_never_negative_from_buy` · `test_borrow_rules` (1500 → error, 6000 total → error, 1000 → loan 1100, money +1000) · `test_close_day_repays_and_rep` (sat [1,1] with loan → rep_change == 0.2 − 0.1, loan reduced by 25% of profit) · `test_price_bounds`.
- [ ] **Step 2:** Run them and confirm they FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them and confirm they PASS.
- [ ] **Step 5:** Commit `"engine: economy, stock, loans, reputation"`.

### Task 5: Helpers and the towkay clearing tables

**Files:** Create `engine/staff.py`, `tests/test_staff.py`

**Interfaces:**
- Consumes: `Shop.tables`, `Shop.clear`.
- Produces: `HELPER_WAGE = 300`, `HELPER_CLEAR_MIN = 6` (game minutes per table including the walk), `TOWKAY_CLEAR_SECONDS = 4.0` (real seconds).
  `class Staff(helpers=1)`: `update(game_minutes, shop) -> list[fx]` (each idle helper claims the lowest-id dirty table that no other helper has claimed, finishes after HELPER_CLEAR_MIN, then calls `shop.clear` → fx `table_cleared`) · `wages() -> int` · `snapshot() -> list[dict]`.
  `towkay_clear(table_id)`: Game holds `towkay_busy` (real seconds remaining). While it is above 0, `serve` returns the error `"towkay_busy"`. When it reaches 0, the table is cleared.

- [ ] **Step 1: Failing tests**: one helper clears two dirty tables one after the other in about 12 game minutes · two helpers never claim the same table · zero helpers → tables stay dirty.
- [ ] **Step 2:** Run them and confirm they FAIL. **Step 3:** Implement. **Step 4:** Run them and confirm they PASS.
- [ ] **Step 5:** Commit `"engine: helpers clear tables"`.

### Task 6: Game facade, ledger, save/load and the JSON API

**Files:** Create `engine/game.py`, `engine/api.py`, `tests/test_game.py`, `tests/test_api.py`

**Interfaces:**
- Consumes: everything from Tasks 1–5.
- Produces:
  - `class Game(seed: int = 0)` with `phase`, `day = 1`, `clock`, `shop`, `econ`, `staff`, `paused`, `towkay_busy`
  - `step(dt_real) -> dict` (the snapshot). It does nothing to the world unless `phase == "open"` and not paused. When the clock closes, the remaining customers are paid and leave (served ones) or leave neutral (unserved ones, no reputation hit), the phase becomes `ledger`, `ledger = econ.close_day(staff.wages())`, and fx `day_closed` is emitted.
  - `act(action: dict) -> dict` returning `{"ok", "error", "snapshot"}` per the Actions contract. Actions are only valid in their phase (`buy_stock`, `set_price`, `borrow` and `next_day` in `ledger` or `briefing`; `serve`, `clear_table` and `pause` in `open`; `start_day` in `briefing`). Otherwise the error is `"wrong_phase"`.
  - `serve` flow: parse the item → check towkay busy → `econ.consume` (`"out_of_stock"`) → `shop.serve` → on `"ok"` call `econ.charge` and emit fx `coin`; on `"wrong"` call `econ.waste`.
  - `next_day`: `day += 1`, new `Clock`, Shop rng = `Random(hash((seed, day)))` using a stable int mix (`seed * 1000003 + day`), not Python `hash`. Phase becomes `briefing`.
  - `to_save() -> dict` (version 1, day, seed, money, stock, prices, reputation, loan, helpers) and `@classmethod from_save(d) -> Game`, which raises `ValueError` on a bad version or missing keys. Saves only happen at the briefing.
  - `engine/api.py`: a module-level `_game` with `new_game(seed:int) -> str`, `load(save_json:str) -> str` (returns `{"ok":false,"error":"bad_save"}` instead of raising), `save() -> str`, `step(dt:float) -> str`, `act(action_json:str) -> str`. Each returns a JSON string.

- [ ] **Step 1: Failing tests**:
```python
def test_full_day_bot_reaches_ledger():
    g = Game(seed=1); g.act({"type":"start_day"})
    while g.phase == "open":
        s = g.step(0.5)
        for o in s["orders"]:   # bot serves every order perfectly
            g.act({"type":"serve","order_id":o["id"], **bot_item(o), "quality":1.0})
    assert g.phase == "ledger" and g.ledger["sales"] > 0 and g.ledger["reputation"] >= 3.0
def test_idle_day_loses_reputation(): # serve nothing -> ledger rep_change < 0
def test_wrong_phase(): # Game().act({"type":"serve",...})["error"] == "wrong_phase"
def test_out_of_stock_serve_rejected(): # empty stock of coffee then serve a kopi order -> "out_of_stock", no crash
def test_towkay_busy_blocks_serve(): # clear_table then serve immediately -> "towkay_busy"; after 4.1s step it succeeds
def test_save_roundtrip(): # after one day + next_day, from_save(to_save()) snapshot money/stock/day equal
def test_bad_save_rejected(): # api.load('{"version":99}') -> ok False, error "bad_save"; api.load("not json") same
def test_api_json_strings(): # api.new_game(3) is str; json.loads(api.step(0.1))["phase"] == "briefing"
def test_paused_freezes_clock(): # pause True, step(1) twice -> minute unchanged
```
`bot_item` maps the order text through `parse_lingo` or `FOOD_NAMES`.
- [ ] **Step 2:** Run them and confirm they FAIL. **Step 3:** Implement. **Step 4:** Run `pytest -v` and confirm all PASS.
- [ ] **Step 5:** Commit `"engine: game facade, ledger, save/load, JSON api"`.

### Task 7: Web boot: page, loading screen, Pyodide bridge and loop

**Files:**
- Create: `index.html`, `css/style.css`, `js/main.js`, `js/bridge.js`, `js/storage.js`, `tests/test_engine_manifest.py`, `tests/e2e/smoke.mjs`

**Interfaces:**
- Produces:
  - `bridge.js`: `export const ENGINE_FILES = ["__init__.py","menu.py","clock.py","customers.py","economy.py","staff.py","game.py","api.py", ...]` · `export async function bootEngine(onProgress) -> Engine`, which loads Pyodide, fetches each file into `/home/pyodide/engine/` and imports `engine.api` · the `Engine` object exposes `newGame(seed)`, `load(saveStr)`, `save()`, `step(dt)` and `act(action)`, all returning parsed objects.
  - `storage.js`: `loadSave() -> string|null`, `writeSave(str)`, `loadSettings() -> {music:0.6, sfx:0.8, muted:false}`, `writeSettings(obj)`. All wrapped in try/catch.
  - `main.js`: boot → title screen (Continue if a save loads, New game) → game. Fixed-step loop: frame dt is clamped to 0.25s and multiplied by `speed` (from the URL `?speed=N`, default 1, max 60). The engine is stepped at 10 Hz. Each snapshot is passed to `onSnapshot(snap)` listeners (the scene and UI subscribe). `window.__hjk = {engine, last: snapshot}` for tests.
  - Loading screen: a kopi-pour animation in CSS plus a progress label (`Loading Python… / Loading kopitiam…`). On any boot error it shows the message and a Retry button that reloads the page.
  - If a save fails to load (`bad_save`), start a new game and show the toast "Old save could not be loaded — starting fresh."
- `tests/test_engine_manifest.py`: asserts that the `ENGINE_FILES` array parsed from `js/bridge.js` (regex) equals `sorted` `*.py` in `engine/`. This keeps the list from drifting.
- `tests/e2e/smoke.mjs`: starts `python3 -m http.server` on a free port, opens `/?speed=60`, waits for `window.__hjk.last.phase === "briefing"` (timeout 90s), clicks Start, waits for the phase to become `ledger` (timeout 60s), and asserts no `pageerror`. Exit code 0 means PASS.

- [ ] **Step 1:** Write `tests/test_engine_manifest.py` and run it. Expected: FAIL (no bridge.js).
- [ ] **Step 2:** Implement `bridge.js`, `storage.js`, `main.js`, and `index.html` with the importmap from the mockup, the Pyodide script tag, empty `#scene` and `#ui` containers, and fonts. Put the shared CSS variables from the mockup in `css/style.css`. The game shell needs a placeholder Start button wired to `act({type:"start_day"})`.
- [ ] **Step 3:** Run `pytest -v`. Expected: PASS.
- [ ] **Step 4:** Run `node tests/e2e/smoke.mjs`. Expected: `PASS` and exit code 0.
- [ ] **Step 5:** Manual check: block `cdn.jsdelivr.net` in Playwright (`page.route` abort) and confirm the error screen and Retry button appear. Fold this into smoke.mjs as a second case.
- [ ] **Step 6:** Commit `"web: boot, pyodide bridge, loop, storage, smoke test"`.

### Task 8: 3D scene driven by the snapshot

**Files:**
- Create: `js/scene/toon.js` (gradient map, `M()`, `mesh/box/cyl/sph/cap/at` helpers, outline), `js/scene/shop.js` (floor, walls, sign, counter, stalls, fans, cage, cat: static), `js/scene/people.js` (`person(opts)`, `chair()`, `cup()`), `js/scene/layout.js`, `js/scene/world.js`, `js/scene/lighting.js`, `js/scene/index.js`
- Source: port the matching code from `docs/mockups/visual-mockup.html`. Remove the hard-coded seated customers. Remove the beams (as in the approved mockup).

**Interfaces:**
- Consumes: `onSnapshot(snap)` from main.js.
- Produces:
  - `layout.js`: `TABLES = [[-3.2,0.2],[0.4,0.2],[3.8,0.2],[-3.2,3.6],[0.4,3.6],[3.8,3.6]]`, `seatPos(tableId, seat) -> {x,z,rotY}` (4 seats at angles 0, π/2, π, 3π/2, radius 0.95), `DOOR = {x:0, z:7.5}`, `QUEUE_SPOT(i)`, `COUNTER_TOWKAY`, `HELPER_HOME`.
  - `index.js`: `export function createScene(container) -> {update(snap), frame(dt), pickTable(clientX, clientY) -> tableId|null, anchor(customerId) -> {x,y}|null}`.
  - `world.js`: keeps `Map<id, mesh>` of customers. A new id spawns at DOOR. `walking_in` walks to the queue spot or seat. `seated`/`served` sits at the seat. `leaving` walks back to DOOR and is removed on arrival. The look per kind and name is deterministic from the id (kind maps to outfit, as in the mockup: office = light-blue shirt, uncle = singlet and shorts, auntie = dress, student = white shirt and blue shorts at scale 0.85, trishaw = bald and shorts). Dirty tables show 2 used cups. Served customers have a cup in front of them. Helpers walk to the table they are clearing. The towkay stands at the counter and is moved to the table while `towkay_busy > 0`.
  - `lighting.js`: `setTime(minute, weather)`, using the mockup's `applyTime` logic, driven by `snap.minute`.
- [ ] **Step 1:** Port the static shop and check visually with a Playwright screenshot of `/?speed=1` at the briefing. It should match the mockup's look with no customers.
- [ ] **Step 2:** Implement world sync. Extend `smoke.mjs`: at `speed=20` after 10s, assert `scene.debugCounts().customers > 0` (expose `debugCounts` on `window.__hjk.scene`).
- [ ] **Step 3:** Screenshot mid-rush and inspect it for people walking in, seated customers, dirty cups and the helper moving.
- [ ] **Step 4:** Run `node tests/e2e/smoke.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit `"scene: shop, characters, snapshot-driven world"`.

### Task 9: Game UI: HUD, tickets, brew panel, briefing and ledger

**Files:**
- Create: `js/ui/hud.js`, `js/ui/tickets.js`, `js/ui/brew.js`, `js/ui/screens.js` (title, briefing, ledger, pause, toast), `js/ui/bubbles.js`; modify `css/style.css`
- Source: the mockup's HUD, ticket rail, brew panel and ledger styles.

**Interfaces:**
- Consumes: `engine.act`, `onSnapshot`, `scene.pickTable`, `scene.anchor`.
- Produces / behaviour:
  - **HUD:** clock, day, cash box (`$12.40` formatted from cents), stars rounded to halves, event badge, a pause button (`P` key) and a settings gear.
  - **Tickets:** one per open order with the customer name, `text` and a patience bar (green > 0.5, amber > 0.3, red otherwise). Clicking one selects that order in the brew panel.
  - **Brew panel:** the chips Base/Milk/Sugar/Temp. Milk is hidden for Milo and Yuan Yang. Chips are disabled when the stock needed is 0, shown as "sold out". Pouring is a hold-to-pour bar: hold Space or the mouse button. The fill rises over 1.6s with a target band of 58–68% that shifts ±8% per order. Quality = 1 − |fill − band centre| × 4, clamped to 0..1. On release it sends `serve` with the drink and quality.
  - **Food:** two buttons. Kaya toast runs a 3s toast timer and you click when golden (quality from how close you are to 2.4s, i.e. 80%). Soft eggs use the same timer, with a 3.5s target. Each then sends `serve` with the food.
  - **Clearing a table:** clicking a dirty table in the scene (`pickTable`) sends `clear_table`.
  - **Errors** (`towkay_busy`, `out_of_stock`, `wrong`) show as a short toast. `served_wrong` fx shows a speech bubble from the customer, e.g. "Aiyo, I said kosong leh!"
  - **Briefing:** day, weather text, stock list and a Start button. On entering the briefing it calls `writeSave(engine.save())`.
  - **Ledger:** the summary rows from `snap.ledger`, buy-stock rows (+1/+5 with unit costs), price steppers, a Borrow button (+$10) when money < $5, and "Open shop tomorrow" → `next_day`.
- [ ] **Step 1:** Implement the HUD and tickets. Extend smoke: at the first `order_placed`, assert `.ticket` count ≥ 1.
- [ ] **Step 2:** Implement the brew panel and food. Extend smoke with a bot that reads `__hjk.last.orders[0]`, clicks the matching chips and holds the pour button for `0.63 × 1.6s`, then asserts fx `served_ok` within 2s.
- [ ] **Step 3:** Implement the screens. Extend smoke: the ledger appears, clicking "Open shop tomorrow" shows the briefing for Day 2, a page reload shows Continue, and continuing shows Day 2.
- [ ] **Step 4:** Run `node tests/e2e/smoke.mjs`. Expected: PASS. Take screenshots at 1440×860 and 1024×768 and inspect them: the rail must not cover the HUD, and the panels must not overlap.
- [ ] **Step 5:** Commit `"ui: hud, tickets, brew panel, briefing, ledger"`.

### Task 10: Background music and sound effects

**Files:** Create `js/audio/synth.js` (voices: pluck via Karplus-Strong, a soft pad, gong, cymbal noise, click), `js/audio/music.js`, `js/audio/sfx.js`, `js/ui/settings.js`

**Interfaces:**
- Consumes: `snap.mood`, `snap.fx`, `storage.loadSettings/writeSettings`.
- Produces:
  - `Music.init()` is called on the first user click (creates the AudioContext). `Music.setMood(mood)` crossfades over 2s and is a no-op if the mood hasn't changed. `Music.setVolume(v)`, `Music.mute(bool)`.
  - Loops, each an original 8-bar phrase built from the major pentatonic scale on a look-ahead scheduler (25ms timer, 0.1s look-ahead): `morning` (72 bpm, pluck plus pad, gentle), `rush` (112 bpm, adds a bass line and a woodblock), `evening` (66 bpm, minor-pentatonic feel), `ledger` (60 bpm, sparse plucks), `event_cny` (120 bpm, gong on beat 1 and cymbal off-beats with a bright pluck melody). Melodies are generated from a fixed seed per loop so they repeat consistently.
  - `Sfx.play(name)` with `pour`, `clink`, `coin`, `wrong`, `door`, `clear` mapped from fx. A continuous ambience layer (fan hum from filtered noise plus chatter from band-passed noise that swells with the customer count) and `rain` for the rain event.
  - Settings dialog: music and effects sliders plus mute. The gear in the HUD and the `M` key toggle mute. Settings persist.
- [ ] **Step 1:** Implement. Extend smoke: after the click, `window.__hjk.audio.state()` returns `"running"`, and `Music.currentMood()` follows `snap.mood` within 3s of a mood change (at speed=60).
- [ ] **Step 2:** Manual listening pass: record 10s of each loop with `OfflineAudioContext`, render it to WAV in the scratchpad, and inspect peak levels (no clipping above 0.95, not silent).
- [ ] **Step 3:** Run `node tests/e2e/smoke.mjs`. Expected: PASS.
- [ ] **Step 4:** Commit `"audio: generated background music, ambience and sfx"`.

### Task 11: Milestone 1 check

- [ ] **Step 1:** Run `pytest -v` and `node tests/e2e/smoke.mjs`. Both must PASS.
- [ ] **Step 2:** Play one full day at `speed=1` with Playwright, using the bot from Task 9 to serve about 70% of orders. Screenshot the morning, the lunch rush and the ledger. Tune the constants in `clock.py`, `customers.py` and `economy.py` so that a 70% bot ends the day with a profit and a reputation change of about +0.1. Put the tuned numbers in the commit message.
- [ ] **Step 3:** Commit `"balance: milestone 1 tuning"` and push.

# Milestone 2: regulars

### Task 12: Regulars, "the usual" and dialogue

**Files:** Create `engine/regulars.py`, `tests/test_regulars.py`; modify `engine/customers.py`, `engine/game.py` (save gains `regulars` progress), `js/ui/bubbles.js`

**Interfaces:**
- Produces: `REGULARS`, a list of 8 entries: `{"id":"uncle_lim","name":"Uncle Lim","kind":"uncle","order":"Kopi-O kosong","days":[0,1,2,3,4,5,6],"lines":{"greet":[...],"usual":"Towkay! The usual ah!","happy":[...],"angry":[...]},"story":[{"day":3,"line":"..."}, ...]}`. Others: Auntie Mei (Teh-C kosong, auntie), Ah Boy (Milo peng, student), Mr Tan (Kopi-C siew dai peng, office), Madam Rose (Teh ga dai, auntie), Ah Seng (Kopi peng, trishaw), Uncle Kumar (Teh-O siew dai, uncle), Siti (Yuan Yang peng, office). Write the lines in natural Singlish.
  - `class RegularBook`: tracks `correct_count` per regular · `due_today(day, rng) -> list[id]` (each regular appears on their weekdays with probability 0.8, at a fixed preferred time) · `order_text(id) -> str`, which returns `"The usual"` once `correct_count >= 3`, otherwise their lingo order.
  - When an order's displayed text is "The usual", the ticket shows "The usual (Uncle Lim)". The real Drink is unchanged, so the player has to remember it.
  - New fx: `say {customer_id, text}` for greet, story, happy and angry lines.
- [ ] **Step 1: Failing tests**: a regular appears on their days at their preferred time ±30 min · after 3 correct serves the order text is "The usual" · a wrong serve does not count · the book survives a save round-trip · a story line fires on its day.
- [ ] **Step 2:** Run them and confirm they FAIL. **Step 3:** Implement the engine part and the speech bubbles anchored with `scene.anchor`. Give each regular a fixed look in `people.js` keyed by id. **Step 4:** Run `pytest` and the smoke test and confirm they PASS.
- [ ] **Step 5:** Commit `"regulars: named customers, the usual, dialogue"`.

# Milestone 3: events

### Task 13: Event scheduler and effects (engine)

**Files:** Create `engine/events.py`, `tests/test_events.py`; modify `engine/game.py`, `engine/customers.py`, `engine/economy.py`

**Interfaces:**
- Produces: `EVENTS` dict keyed by `cny, rain, inspector, fourd, booking, midautumn, outage, reporter`. Each entry has `{"name", "badge", "min_rep", "season": month list or None, "mods": {...}}`.
  - `schedule(seed, day, reputation) -> str|None`. About 1 in 3 days get an event, and never two days in a row. `cny` only falls in days 1–3 of an in-game "January" (in-game month = ((day−1)//30) % 12 + 1) and `midautumn` only in month 9. `reporter` needs rep ≥ 3.5. The result is deterministic.
  - The upcoming event is visible one day ahead (`snap.tomorrow_event`) on the ledger and calendar.
  - Effects through modifiers read by Shop/Economy:
    - `rain`: arrival ×1.5, stay ×1.5, `weather:"rain"`
    - `cny`: arrival ×1.6, tips ×2, `lion_dance` fx at 10:00 and 15:00
    - `inspector`: arrives at a random time 10:00–14:00 and stays 20 game minutes. Dirty tables cost a fine of 200 each, wrong serves cost 100 each, and a clean pass gives +0.2 rep (`inspector_result` fx).
    - `fourd`: an uncle group of 3 at 08:00, and one of them tips 500
    - `booking`: a party of 8 at 12:30 needing 2 adjacent tables (0+1 or 3+4), which the scene shows reserved from 12:00
    - `midautumn`: adds a `mooncake` food item at 250
    - `outage`: 13:00–14:00, iced drinks can't be made and patience drains ×1.3
    - `reporter`: 10:00–11:00, the mean satisfaction in that window ≥ 0.8 gives +0.5 rep
  - `snap.event = {"id","name","badge","weather"}` and `snap.mood == "event"` while CNY is active.
- [ ] **Step 1: Failing tests** (one per event effect, plus): the schedule is deterministic, about 33% ±5% of days over 300 have an event, there are never 2 in a row, and seasonal events never fall outside their months.
- [ ] **Step 2:** Run them and confirm they FAIL. **Step 3:** Implement. **Step 4:** Run them and confirm they PASS.
- [ ] **Step 5:** Commit `"events: scheduler and gameplay effects"`.

### Task 14: Event visuals, audio and calendar

**Files:** Create `js/scene/events.js`, `js/ui/calendar.js`; modify `js/audio/music.js`, `js/audio/sfx.js`, `js/ui/screens.js`

- CNY: lanterns and couplets (from the mockup), plus a lion dance troupe (a two-person lion made from primitives: red/gold head box with eyes and a fabric body, bobbing as it walks through) on `lion_dance` fx, with gong/drum sfx.
- Rain: rain particles in front of the open shopfront only. Clip the drops to `z > 7.4` and render them behind the interior, which fixes the issue seen in the mockup. Grey sky via `lighting.setTime(minute, "rain")` and the rain ambience.
- Inspector: a character with a clipboard and white shirt. Their result shows in a bubble.
- Booking: a "RESERVED" card on the tables. Outage: fans stop and the light dims. Mid-Autumn: lanterns plus a mooncake button. 4D: uncles holding newspapers. Reporter: a character with a camera that flashes.
- Calendar: a 7-day strip on the briefing and ledger showing known events (today and tomorrow) with badges.
- [ ] **Step 1:** Add a `?event=<id>` debug override (passed to `new_game` as a forced schedule for day 1) and screenshot each of the 8 events. Inspect them.
- [ ] **Step 2:** Run smoke with `?event=rain&speed=60` to the ledger. Expected: PASS with no errors.
- [ ] **Step 3:** Commit `"events: visuals, audio, calendar"`.

# Milestone 4: upgrades, stalls, staff

### Task 15: Upgrades, hawker stalls and hiring

**Files:** Create `engine/upgrades.py`, `engine/stalls.py`, `tests/test_upgrades.py`, `tests/test_stalls.py`; modify `engine/game.py`, `engine/staff.py`, `js/ui/screens.js` (ledger tabs: Stock · Prices · Upgrades · Staff · Stalls), `js/scene/shop.js`

**Interfaces:**
- Produces:
  - `UPGRADES`:
    - `extra_table_1` and `extra_table_2` (+1 table each, $30/$50)
    - `second_kettle` ($40, pour bar 30% faster)
    - `radio` ($25, +0.05 satisfaction, unlocks a radio music variant)
    - `bird_cages` ($20, uncles stay ×1.2 and are +0.05 happier)
    - `fridge` ($60, +40 ice and ice no longer wastes overnight)
    - `stall_slot_4` ($80)
    - `signboard` ($35, +0.2 rep once)
    - `tiles` ($45, +0.1 rep once)
  - `buy_upgrade {id}` returns errors `not_enough_money|owned|unknown`. Upgrades are saved.
  - `STALLS = {"chicken_rice": {"rent":300,"draw":1.15}, "char_kway_teow": {...}, "popiah": {...}, "satay": {...}}`. 3 slots start filled (the mockup's three). Rent is added at close, and `draw` multiplies arrivals. `rent_stall {slot, stall}` swaps a stall.
  - `hire` (max 3 helpers, wage 300/day) and `fire` (min 0).
  - Overnight: ice is set to 0 without a fridge, and bread loses 25%.
  - Kopitiam of the Year: the first close with reputation ≥ 5.0 sets `snap.milestone = "kopitiam_of_the_year"`, and the next day is a celebration day (banner, confetti fx, CNY-style music variant).
- [ ] **Step 1: Failing tests** for every upgrade effect, stall rent and draw, hire/fire limits, overnight spoilage and the milestone triggering exactly once.
- [ ] **Step 2:** Run them and confirm they FAIL. **Step 3:** Implement the engine, the ledger tabs and the scene additions (radio on the shelf, bird cages, extra tables in `layout.js` as `TABLES[6]` = [-3.2,6.0] and `TABLES[7]` = [3.8,6.0]). **Step 4:** Run `pytest` and the smoke test and confirm they PASS. Screenshot a fully upgraded shop by using a save with everything bought.
- [ ] **Step 5:** Commit `"progression: upgrades, stalls, hiring, milestone"`.

# Milestone 5: polish

### Task 16: Cheat-sheet, onboarding, layout and README

**Files:** modify `js/ui/*`, `css/style.css`, `README.md`
- Lingo cheat-sheet: toggled with `L` or a button, shown automatically on days 1–3 and off by default afterwards (the spec says this). Includes a table of Kopi/-O/-C, siew dai/ga dai/kosong and peng.
- Day 1 onboarding: three coach-mark tooltips (ticket → brew panel → dirty table).
- Responsiveness at 1024×768: the brew panel collapses into a bottom drawer and the rail scrolls sideways.
- Accessibility: all buttons are reachable by keyboard, with visible focus. Under `prefers-reduced-motion`, the fan speed and camera sway are reduced.
- README: how to play, the controls, running locally, running tests, the `?speed=`/`?event=` debug parameters, and deploying to GitHub Pages (static: just enable Pages on the branch).
- [ ] **Step 1:** Implement. **Step 2:** Run `pytest -v` and `node tests/e2e/smoke.mjs` and confirm they PASS. Take screenshots at 1440×860 and 1024×768 and inspect them. **Step 3:** Commit `"polish: cheat-sheet, onboarding, layout, docs"` and push.
