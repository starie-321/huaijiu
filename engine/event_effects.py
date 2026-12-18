"""What each special event does during the day."""
from __future__ import annotations

from .events import EVENTS, describe

INSPECT_MIN = 20
DIRTY_FINE = 200
WRONG_FINE = 100
LION_TIMES = (600, 900)
OUTAGE = (780, 840)
REPORTER = (600, 660)
BOOKING_RESERVE, BOOKING_ARRIVE = 720, 750
FOURD_AT = 480
MOONCAKE_PRICE = 250


class EventRunner:
    def __init__(self, game, eid: str | None):
        self.g = game
        self.id = eid
        self.s = {}

    # -------------------------------------------------------------- setup
    def setup(self):
        g = self.g
        g.econ.tip_mult = 1.0
        g.econ.prices.pop("mooncake", None)
        if not self.id:
            return
        ev = EVENTS[self.id]
        g.shop.mods.update(ev.get("mods", {}))
        g.econ.tip_mult = ev.get("tip_mult", 1.0)
        if self.id == "inspector":
            self.s["inspector_at"] = g.rng.randint(600, 840)
        elif self.id == "midautumn":
            g.econ.prices["mooncake"] = MOONCAKE_PRICE
        elif self.id == "reporter":
            self.s["scores"] = []

    # --------------------------------------------------------------- tick
    def outage_active(self) -> bool:
        return self.id == "outage" and OUTAGE[0] <= self.g.clock.minute < OUTAGE[1]

    def can_make(self, item) -> bool:
        if self.outage_active() and getattr(item, "temp", None) == "iced":
            return False
        return True

    def tick(self) -> list:
        g, s, m, fx = self.g, self.s, self.g.clock.minute, []
        if self.id == "cny":
            for t in LION_TIMES:
                if m >= t and t not in s.setdefault("lions", []):
                    s["lions"].append(t)
                    fx.append({"type": "lion_dance", "at": t})
        elif self.id == "inspector":
            at = s["inspector_at"]
            if m >= at and not s.get("started"):
                s.update(started=True, wrong=0)
                fx.append({"type": "inspector_arrived"})
            if s.get("started") and not s.get("done") and m >= at + INSPECT_MIN:
                dirty = sum(1 for t in g.shop.tables if t.dirty)
                fine = dirty * DIRTY_FINE + s["wrong"] * WRONG_FINE
                s["done"] = True
                if fine:
                    g.econ.fine(fine)
                else:
                    g.econ.day["bonus_rep"] += 0.2
                fx.append({"type": "inspector_result", "passed": fine == 0, "fine": fine, "dirty": dirty})
        elif self.id == "fourd":
            if m >= FOURD_AT and not s.get("fourd_spawned"):
                pid = g.shop.spawn_party("uncle", 3, ["4D Uncle", "Ah Pek", "Lucky Uncle"], force=True)
                if pid:
                    s["fourd_spawned"] = True
                    lucky = g.shop.customers[g.shop.parties[pid][-1]]
                    lucky.tip_bonus = 500
                    fx.append({"type": "say", "customer_id": lucky.id, "name": lucky.name,
                               "text": "Last night I dream number 4-1-6-8. Sure win one!"})
        elif self.id == "booking":
            if m >= BOOKING_RESERVE and not s.get("reserved"):
                s["reserved"] = True
                for t in g.shop.tables[:2]:
                    t.reserved = True
                fx.append({"type": "tables_reserved", "tables": [0, 1]})
            if m >= BOOKING_ARRIVE and not s.get("booking_party"):
                names = ["Groom", "Bride", "Mother-in-law", "Father-in-law", "Best man", "Auntie", "Cousin", "Uncle"]
                pid = g.shop.spawn_party("auntie", 8, names, force=True)
                s["booking_party"] = pid
                for cid in g.shop.parties.get(pid, []):
                    g.shop.customers[cid].patience_min *= 2
        elif self.id == "outage":
            active = self.outage_active()
            g.shop.mods["drain"] = 1.3 if active else 1.0
            if active and not s.get("outage_fx"):
                s["outage_fx"] = True
                fx.append({"type": "power_cut"})
        elif self.id == "reporter":
            if REPORTER[0] <= m < REPORTER[1] and not s.get("arrived"):
                s["arrived"] = True
                fx.append({"type": "reporter_arrived"})
            if s.get("arrived") and not s.get("done") and int(m) % 12 == 0 and m < REPORTER[1]:
                if s.get("last_flash") != int(m):
                    s["last_flash"] = int(m)
                    fx.append({"type": "reporter_flash"})
            if m >= REPORTER[1] and not s.get("done"):
                s["done"] = True
                sc = s["scores"]
                passed = len(sc) >= 1 and sum(sc) / len(sc) >= 0.8
                if passed:
                    g.econ.day["bonus_rep"] += 0.5
                fx.append({"type": "reporter_result", "passed": passed, "served": len(sc)})
        if self.id == "booking" and s.get("booking_party") and not s.get("booking_done"):
            members = [g.shop.customers[c] for c in g.shop.parties.get(s["booking_party"], []) if c in g.shop.customers]
            if members and all(c.table is not None for c in members):
                s["booking_done"] = True
        return fx

    # -------------------------------------------------------------- serve
    def on_serve(self, c, ok: bool) -> list:
        fx, s, m = [], self.s, self.g.clock.minute
        if self.id == "inspector" and s.get("started") and not s.get("done") and not ok:
            s["wrong"] += 1
        if self.id == "reporter" and ok and REPORTER[0] <= m < REPORTER[1]:
            s["scores"].append(c.scores[-1])
        if ok and getattr(c, "tip_bonus", 0):
            self.g.econ.add_tip(c.tip_bonus)
            fx.append({"type": "coin", "cents": c.tip_bonus, "customer_id": c.id, "big_tip": True})
            fx.append({"type": "say", "customer_id": c.id, "name": c.name, "text": "Huat ah! I strike 4D! Here, tip for you!"})
            c.tip_bonus = 0
        return fx

    def describe(self) -> dict | None:
        d = describe(self.id)
        if not d:
            return d
        if self.id == "outage":
            d["fans_off"] = d["dim"] = self.outage_active()
        s = self.s
        d["visitor"] = ("inspector" if s.get("started") and not s.get("done") else
                        "reporter" if s.get("arrived") and not s.get("done") else None)
        return d
