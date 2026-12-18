"""Game facade: phases, step/act, snapshot, ledger, save/load."""
from __future__ import annotations

import random

from .clock import Clock, MAX_STEP
from .customers import Shop
from .economy import Economy, STOCK_COST
from .menu import DEFAULT_PRICES
from .menu import FOODS, Drink, drink_from_dict, ingredients, item_text
from .staff import Staff, TOWKAY_CLEAR_SECONDS, HELPER_WAGE, MAX_HELPERS
from .regulars import RegularBook, BY_ID as REGULAR_BY_ID
from .clock import LAST_ARRIVAL
from .menu import parse_lingo
from .events import EVENTS, schedule, describe, month_of, MONTH_NAMES
from .event_effects import EventRunner
from . import daystate
from .upgrades import UPGRADES, REP_BONUS, FRIDGE_ICE, POUR_SPEED, shop_mods, table_count
from .stalls import STALLS, START_STALLS, SLOTS, DISH_CUT, draw as stall_draw, rent as stall_rent

MILESTONE_REP = 5.0
BREAD_SPOIL = 0.25
SAVE_VERSION = 1
SAVE_KEYS = ("version", "seed", "day", "money", "stock", "prices", "reputation", "loan", "helpers")


def day_rng(seed: int, day: int) -> random.Random:
    return random.Random(int(seed) * 1000003 + int(day))


class Game:
    def __init__(self, seed: int = 0, force_event: str | None = None):
        self.seed = int(seed)
        self.force_event = force_event
        self.day = 1
        self.phase = "briefing"
        self.econ = Economy()
        self.staff = Staff(helpers=1)
        self.upgrades: list[str] = []
        self.stalls: list = list(START_STALLS) + [None] * (SLOTS - len(START_STALLS))
        self.milestone_done = False
        self.milestone = None
        self.celebration_day = None
        self.regulars = RegularBook()
        self.paused = False
        self.ledger = None
        self._fx: list[dict] = []
        self._new_day_state()

    # ------------------------------------------------------------ setup
    def _new_day_state(self):
        self.rng = day_rng(self.seed, self.day)
        self.clock = Clock()
        self.shop = Shop(self.rng, n_tables=table_count(self.upgrades))
        self.towkay_busy = 0.0
        self.towkay_table = None
        self.reg_schedule = self.regulars.due_today(self.day, self.rng)
        eid = self.force_event or self._event_for(self.day)
        self.force_event = None
        self.events = EventRunner(self, eid)
        self.ev_state = self.events.s
        self.events.setup()
        self._refresh_mods()
        for h in self.staff.helpers:
            h.update(state="idle", table=None, timer=0.0)

    def _event_for(self, day: int):
        if day == self.celebration_day:
            return "celebration"
        return schedule(self.seed, day, self.econ.reputation)

    def _refresh_mods(self):
        """Shop mods = today's event mods + owned upgrades + hawker stall draw (rebuilt, never compounded)."""
        ev = EVENTS.get(self.events.id) if self.events.id else None
        mods = dict(ev.get("mods", {})) if ev else {}
        mods.update(shop_mods(self.upgrades))
        mult = mods.get("arrival", 1.0) * stall_draw(self.stalls)
        if abs(mult - 1.0) > 1e-12:
            mods["arrival"] = mult
        self.shop.mods = mods
        self.shop.stalls = [k for k in self.stalls if k]

    # ------------------------------------------------------------- step
    def step(self, dt_real: float) -> dict:
        if self.phase == "open" and not self.paused:
            dt = max(0.0, min(MAX_STEP, float(dt_real)))
            if self.towkay_busy > 0:
                self.towkay_busy = max(0.0, self.towkay_busy - dt)
                if self.towkay_busy == 0 and self.towkay_table is not None:
                    if self.shop.clear(self.towkay_table):
                        self._fx.append({"type": "table_cleared", "table": self.towkay_table, "by": "towkay"})
                    self.towkay_table = None
            gm = self.clock.advance(dt)
            self._spawn_regulars()
            self._fx += self.events.tick()
            fx = self.shop.update(gm, self.clock.minute, self.econ.reputation, self._can_make)
            fx += self.staff.update(gm, self.shop)
            self._absorb(fx)
            if self.clock.closed:
                self._close()
        return self.snapshot()

    def _can_make(self, item) -> bool:
        return self.events.can_make(item) and self.econ.can_make(item)

    def _spawn_regulars(self):
        while self.reg_schedule and self.reg_schedule[0][0] <= self.clock.minute:
            _, rid = self.reg_schedule.pop(0)
            if self.clock.minute >= LAST_ARRIVAL:
                continue
            r = REGULAR_BY_ID[rid]
            self.shop.spawn_regular(rid, r["kind"], r["name"], parse_lingo(r["order"]),
                                    self.regulars.order_text(rid),
                                    self.regulars.greeting(rid, self.day, self.rng))

    def _absorb(self, fx: list):
        for f in fx:
            if f["type"] == "customer_left_happy":
                self.econ.record_customer(f["satisfaction"])
            elif f["type"] == "customer_left_angry":
                self.econ.record_angry()
                if f.get("regular"):
                    self._fx.append({"type": "say", "customer_id": f["id"],
                                     "text": self.regulars.line(f["regular"], "angry", self.rng)})
        self._fx += fx

    def _close(self):
        self._absorb(self.shop.close())
        self.towkay_busy, self.towkay_table = 0.0, None
        dishes = self.shop.dishes
        self.ledger = self.econ.close_day(self.staff.wages(), stall_rent(self.stalls) + DISH_CUT * dishes)
        self.ledger["dishes"] = dishes
        self.ledger["spoiled"] = self._spoil()
        self.phase = "ledger"
        self._fx.append({"type": "day_closed", "day": self.day})
        if not self.milestone_done and self.econ.reputation >= MILESTONE_REP:
            self.milestone_done = True
            self.milestone = "kopitiam_of_the_year"
            self.celebration_day = self.day + 1
            self._fx.append({"type": "milestone", "id": self.milestone})

    def _spoil(self) -> dict:
        """Overnight: ice melts (unless there is a fridge) and a quarter of the bread goes stale."""
        st = self.econ.stock
        out = {"bread": int(st.get("bread", 0) * BREAD_SPOIL), "ice": 0}
        st["bread"] -= out["bread"]
        if "fridge" not in self.upgrades:
            out["ice"], st["ice"] = st.get("ice", 0), 0
        return out

    # -------------------------------------------------------------- act
    def act(self, action: dict) -> dict:
        err = self._act(action) if isinstance(action, dict) else "bad_action"
        return {"ok": err is None, "error": err, "snapshot": self.snapshot()}

    PHASES = {"start_day": ("briefing",), "serve": ("open",), "clear_table": ("open",),
              "pause": ("open",), "buy_stock": ("briefing", "ledger"),
              "set_price": ("briefing", "ledger"), "borrow": ("briefing", "ledger", "open"),
              "next_day": ("ledger",), "buy_upgrade": ("briefing", "ledger"),
              "hire": ("briefing", "ledger"), "fire": ("briefing", "ledger"),
              "rent_stall": ("briefing", "ledger")}

    def _act(self, a: dict):
        t = a.get("type")
        if t not in self.PHASES:
            return "unknown_action"
        if self.phase not in self.PHASES[t]:
            return "wrong_phase"
        return getattr(self, "_do_" + t)(a)

    def _do_start_day(self, a):
        self._refresh_mods()
        self.phase = "open"
        self.paused = False

    def _do_pause(self, a):
        self.paused = bool(a.get("value", not self.paused))

    def _parse_item(self, a):
        if a.get("food"):
            if a["food"] not in FOODS and a["food"] not in self.econ.prices:
                raise ValueError(a["food"])
            return a["food"]
        d = a.get("drink")
        if not isinstance(d, dict):
            raise ValueError("no item")
        return drink_from_dict(d)

    def _do_serve(self, a):
        try:
            item = self._parse_item(a)
        except (ValueError, KeyError, TypeError):
            return "bad_item"
        if self.towkay_busy > 0:
            return "towkay_busy"
        order = self.shop.orders.get(a.get("order_id"))
        if order is None:
            return "no_order"
        if order.item != item:
            # The player made something else (e.g. the selected customer just left and the panel
            # moved on): hand it to the longest-waiting customer who ordered exactly that.
            match = min((o for o in self.shop.orders.values() if o.item == item),
                        key=lambda o: o.created_minute, default=None)
            if match is not None:
                order = match
        if not self.events.can_make(item) or not self.econ.consume(item):
            return "out_of_stock"
        try:
            quality = float(a.get("quality", 1.0))
        except (TypeError, ValueError):
            quality = 0.0
        quality *= self.econ.price_factor(item)
        res, c = self.shop.serve(order.id, item, quality)
        self._fx += self.events.on_serve(c, res == "ok")
        if res == "wrong":
            self.econ.waste_paid(item)
            self._fx.append({"type": "served_wrong", "customer_id": c.id, "order_id": order.id,
                             "wanted": item_text(order.item)})
            return "wrong_item"
        if c.regular and item == c.fixed_order:
            self.regulars.record(c.regular, True)
            self._fx.append({"type": "say", "customer_id": c.id, "name": c.name,
                             "text": self.regulars.line(c.regular, "happy", self.rng)})
        cents = self.econ.charge(item, c.scores[-1])
        self._fx.append({"type": "served_ok", "customer_id": c.id, "order_id": order.id,
                         "cents": cents, "score": round(c.scores[-1], 2), "table": c.table,
                         "seat": c.seat, "kind": "drink" if isinstance(item, Drink) else "food",
                         "item": item.base if isinstance(item, Drink) else item,
                         "iced": isinstance(item, Drink) and item.temp == "iced",
                         "done": c.state == "served"})
        self._fx.append({"type": "coin", "cents": cents, "customer_id": c.id})
        return None

    def _do_clear_table(self, a):
        tid = a.get("table_id")
        if not isinstance(tid, int) or not (0 <= tid < len(self.shop.tables)):
            return "bad_table"
        t = self.shop.tables[tid]
        if not t.dirty or t.party:
            return "not_dirty"
        if self.towkay_busy > 0:
            return "towkay_busy"
        self.towkay_busy, self.towkay_table = TOWKAY_CLEAR_SECONDS, tid
        return None

    def _do_buy_stock(self, a):
        return self.econ.buy(a.get("item"), a.get("qty"))

    def _do_set_price(self, a):
        return self.econ.set_price(a.get("key"), a.get("cents"))

    def _do_borrow(self, a):
        return self.econ.borrow(a.get("cents"))

    def _do_buy_upgrade(self, a):
        uid = a.get("id")
        u = UPGRADES.get(uid) if isinstance(uid, str) else None
        if u is None:
            return "unknown"
        if uid in self.upgrades:
            return "owned"
        if u.get("needs") and u["needs"] not in self.upgrades:
            return "needs_" + u["needs"]
        if self.econ.money < u["cost"]:
            return "not_enough_money"
        self.econ.money -= u["cost"]
        self.upgrades.append(uid)
        if uid in REP_BONUS:
            self.econ.reputation = round(min(5.0, self.econ.reputation + REP_BONUS[uid]), 4)
        if uid == "fridge":
            self.econ.stock["ice"] = self.econ.stock.get("ice", 0) + FRIDGE_ICE
        if uid.startswith("extra_table"):
            self.shop.add_table()
        self._fx.append({"type": "upgrade_bought", "id": uid})
        return None

    def _do_hire(self, a):
        return self.staff.hire()

    def _do_fire(self, a):
        return self.staff.fire()

    def _do_rent_stall(self, a):
        slot, stall = a.get("slot"), a.get("stall")
        if not isinstance(slot, int) or not (0 <= slot < SLOTS):
            return "bad_slot"
        if slot == SLOTS - 1 and "stall_slot_4" not in self.upgrades:
            return "locked"
        if stall is not None and stall not in STALLS:
            return "unknown_stall"
        if stall is not None and stall in self.stalls and self.stalls[slot] != stall:
            return "in_use"
        self.stalls[slot] = stall
        return None

    def _do_next_day(self, a):
        self.day += 1
        self.ledger = None
        self.milestone = None
        self.phase = "briefing"
        self._new_day_state()

    # --------------------------------------------------------- snapshot
    def sold_out(self) -> list:
        """Ingredient keys at zero (UI greys out chips needing them)."""
        return sorted(k for k, v in self.econ.stock.items() if v <= 0)

    def snapshot(self) -> dict:
        s = self.shop
        fx, self._fx = self._fx, []
        mood = "ledger" if self.phase == "ledger" else self.clock.mood()
        return {
            "phase": self.phase, "day": self.day, "minute": round(self.clock.minute, 2),
            "clock_text": self.clock.text(), "mood": mood,
            "money": self.econ.money, "reputation": self.econ.reputation, "loan": self.econ.loan,
            "paused": self.paused, "towkay_busy": round(self.towkay_busy, 2),
            "towkay_table": self.towkay_table,
            "event": self.events.describe(),
            "tomorrow_event": describe(self._event_for(self.day + 1)),
            "calendar": self.calendar(),
            "tables": [{"id": t.id, "dirty": t.dirty, "party": list(t.party), "reserved": t.reserved}
                       for t in s.tables],
            "queue": [{"party_id": p, "size": len(s.parties.get(p, []))} for p in s.queue],
            "customers": [{"id": c.id, "kind": c.kind, "name": c.name, "state": c.state,
                           "table": c.table, "seat": c.seat, "patience": round(c.patience, 3),
                           "mood": c.mood, "regular": c.regular, "party": c.party_id,
                           "dish": c.dish, "dish_pending": c.dish_timer is not None,
                           "queue_pos": s.queue.index(c.party_id) if c.party_id in s.queue else None}
                          for c in s.customers.values()],
            "orders": [{"id": o.id, "customer_id": o.customer_id,
                        "item": "drink" if isinstance(o.item, Drink) else "food",
                        "drink": o.item.to_dict() if isinstance(o.item, Drink) else None,
                        "food": None if isinstance(o.item, Drink) else o.item,
                        "text": o.text or item_text(o.item),
                        "name": s.customers[o.customer_id].name,
                        "table": s.customers[o.customer_id].table,
                        "patience": round(s.customers[o.customer_id].patience, 3)}
                       for o in s.orders.values()],
            "helpers": self.staff.snapshot(),
            "stock": dict(self.econ.stock), "prices": dict(self.econ.prices),
            "sold_out": self.sold_out(), "stock_cost": dict(STOCK_COST),
            "price_defaults": dict(DEFAULT_PRICES), "helper_count": self.staff.count,
            "ledger": self.ledger, "fx": fx,
            "upgrades": list(self.upgrades), "pour_speed": POUR_SPEED if "second_kettle" in self.upgrades else 1.0,
            "stalls": {"slots": list(self.stalls), "unlocked": SLOTS if "stall_slot_4" in self.upgrades else SLOTS - 1},
            "milestone": self.milestone,
            "catalog": None if self.phase == "open" else {
                "upgrades": UPGRADES, "stalls": STALLS, "wage": HELPER_WAGE, "max_helpers": MAX_HELPERS},
        }

    def calendar(self) -> list:
        out = []
        for d in range(self.day, self.day + 7):
            m, dom = month_of(d)
            known = d <= self.day + 1
            eid = (self.events.id if d == self.day else self._event_for(d)) if known else None
            ev = describe(eid)
            out.append({"day": d, "month": MONTH_NAMES[m - 1], "dom": dom, "known": known,
                        "event": {"id": ev["id"], "name": ev["name"], "color": ev["color"]} if ev else None})
        return out

    # ------------------------------------------------------------- save
    def to_save(self) -> dict:
        return {"version": SAVE_VERSION, "seed": self.seed, "day": self.day,
                "money": self.econ.money, "stock": dict(self.econ.stock),
                "prices": dict(self.econ.prices), "reputation": self.econ.reputation,
                "loan": self.econ.loan, "helpers": self.staff.count,
                "regulars": self.regulars.to_dict(), "upgrades": list(self.upgrades),
                "stalls": list(self.stalls), "milestone": self.milestone_done,
                "celebration_day": self.celebration_day, "day_state": daystate.dump(self)}

    @classmethod
    def from_save(cls, d) -> "Game":
        if not isinstance(d, dict) or d.get("version") != SAVE_VERSION:
            raise ValueError("bad save version")
        missing = [k for k in SAVE_KEYS if k not in d]
        if missing:
            raise ValueError(f"save missing {missing}")
        g = cls(seed=int(d["seed"]))
        g.day = int(d["day"])
        g.econ.money = int(d["money"])
        g.econ.stock.update({k: int(v) for k, v in d["stock"].items()})
        g.econ.prices.update({k: int(v) for k, v in d["prices"].items()})
        g.econ.reputation = float(d["reputation"])
        g.econ.loan = int(d["loan"])
        g.staff = Staff(helpers=int(d["helpers"]))
        g.regulars = RegularBook(d.get("regulars") or {})
        g.upgrades = [u for u in (d.get("upgrades") or []) if u in UPGRADES]
        st = d.get("stalls")
        if isinstance(st, list) and len(st) == SLOTS and all(x is None or x in STALLS for x in st):
            g.stalls = list(st)
        g.milestone_done = bool(d.get("milestone", False))
        cd = d.get("celebration_day")
        g.celebration_day = cd if isinstance(cd, int) else None
        g._new_day_state()
        ds = d.get("day_state")
        if isinstance(ds, dict):
            try:
                daystate.load(g, ds)
            except (KeyError, TypeError, ValueError, IndexError, AttributeError):
                # unreadable day state: rebuild cleanly and replay the day from its morning
                return cls.from_save({k: v for k, v in d.items() if k != "day_state"})
        return g
