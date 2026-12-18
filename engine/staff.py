"""Helpers who clear dirty tables."""
from __future__ import annotations

HELPER_WAGE = 300
HELPER_CLEAR_MIN = 6
TOWKAY_CLEAR_SECONDS = 4.0
MAX_HELPERS = 3


class Staff:
    def __init__(self, helpers: int = 1):
        self.helpers = [{"id": i, "state": "idle", "table": None, "timer": 0.0} for i in range(helpers)]

    @property
    def count(self) -> int:
        return len(self.helpers)

    def hire(self) -> str | None:
        if self.count >= MAX_HELPERS:
            return "max_helpers"
        self.helpers.append({"id": self.count, "state": "idle", "table": None, "timer": 0.0})
        return None

    def fire(self) -> str | None:
        if not self.helpers:
            return "no_helpers"
        self.helpers.pop()
        return None

    def wages(self) -> int:
        return HELPER_WAGE * self.count

    def update(self, game_minutes: float, shop) -> list:
        fx = []
        claimed = {h["table"] for h in self.helpers if h["table"] is not None}
        for h in self.helpers:
            if h["table"] is None:
                for t in shop.tables:
                    if t.dirty and not t.party and t.id not in claimed:
                        h.update(state="walking", table=t.id, timer=HELPER_CLEAR_MIN)
                        claimed.add(t.id)
                        break
            if h["table"] is None:
                continue
            t = shop.tables[h["table"]]
            if not t.dirty:  # someone else (the towkay) cleared it
                h.update(state="idle", table=None)
                continue
            h["timer"] -= game_minutes
            h["state"] = "walking" if h["timer"] > HELPER_CLEAR_MIN / 2 else "clearing"
            if h["timer"] <= 1e-9:
                if shop.clear(t.id):
                    fx.append({"type": "table_cleared", "table": t.id, "by": "helper"})
                h.update(state="idle", table=None)
        return fx

    def snapshot(self) -> list:
        return [{"id": h["id"], "state": h["state"], "table": h["table"]} for h in self.helpers]
