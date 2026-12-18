"""Game facade: phases, step/act, snapshot, ledger, save/load."""
from __future__ import annotations

import random

from .clock import Clock, MAX_STEP
from .customers import Shop
from .economy import Economy, STOCK_COST
from .menu import DEFAULT_PRICES
from .menu import FOODS, Drink, drink_from_dict, ingredients, item_text
from .staff import Staff, TOWKAY_CLEAR_SECONDS
from .regulars import RegularBook, BY_ID as REGULAR_BY_ID
from .clock import LAST_ARRIVAL
from .menu import parse_lingo
from .events import schedule, describe, month_of, MONTH_NAMES
from .event_effects import EventRunner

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
        self.n_tables = 6
        self.regulars = RegularBook()
        self.paused = False
        self.ledger = None
        self._fx: list[dict] = []
        self._new_day_state()

    # ------------------------------------------------------------ setup
    def _new_day_state(self):
        self.rng = day_rng(self.seed, self.day)
        self.clock = Clock()
        self.shop = Shop(self.rng, n_tables=self.n_tables)
        self.towkay_busy = 0.0
        self.towkay_table = None
        self.reg_schedule = self.regulars.due_today(self.day, self.rng)
        eid = self.force_event if self.force_event else schedule(self.seed, self.day, self.econ.reputation)
        self.force_event = None
        self.events = EventRunner(self, eid)
        self.ev_state = self.events.s
        self.events.setup()
        for h in self.staff.helpers:
            h.update(state="idle", table=None, timer=0.0)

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
        self.ledger = self.econ.close_day(self.staff.wages())
        self.phase = "ledger"
        self._fx.append({"type": "day_closed", "day": self.day})

    # -------------------------------------------------------------- act
    def act(self, action: dict) -> dict:
        err = self._act(action) if isinstance(action, dict) else "bad_action"
        return {"ok": err is None, "error": err, "snapshot": self.snapshot()}

    PHASES = {"start_day": ("briefing",), "serve": ("open",), "clear_table": ("open",),
              "pause": ("open",), "buy_stock": ("briefing", "ledger"),
              "set_price": ("briefing", "ledger"), "borrow": ("briefing", "ledger", "open"),
              "next_day": ("ledger",)}

    def _act(self, a: dict):
        t = a.get("type")
        if t not in self.PHASES:
            return "unknown_action"
        if self.phase not in self.PHASES[t]:
            return "wrong_phase"
        return getattr(self, "_do_" + t)(a)

    def _do_start_day(self, a):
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
                         "cents": cents})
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

    def _do_next_day(self, a):
        self.day += 1
        self.ledger = None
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
            "tomorrow_event": describe(schedule(self.seed, self.day + 1, self.econ.reputation)),
            "calendar": self.calendar(),
            "tables": [{"id": t.id, "dirty": t.dirty, "party": list(t.party), "reserved": t.reserved}
                       for t in s.tables],
            "queue": [{"party_id": p, "size": len(s.parties.get(p, []))} for p in s.queue],
            "customers": [{"id": c.id, "kind": c.kind, "name": c.name, "state": c.state,
                           "table": c.table, "seat": c.seat, "patience": round(c.patience, 3),
                           "mood": c.mood, "regular": c.regular, "party": c.party_id,
                           "queue_pos": s.queue.index(c.party_id) if c.party_id in s.queue else None}
                          for c in s.customers.values()],
            "orders": [{"id": o.id, "customer_id": o.customer_id,
                        "item": "drink" if isinstance(o.item, Drink) else "food",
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
        }

    def calendar(self) -> list:
        out = []
        for d in range(self.day, self.day + 7):
            m, dom = month_of(d)
            known = d <= self.day + 1
            eid = (self.events.id if d == self.day else schedule(self.seed, d, self.econ.reputation)) if known else None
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
                "regulars": self.regulars.to_dict()}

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
        g._new_day_state()
        return g
