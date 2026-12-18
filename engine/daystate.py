"""Serialise the live state of a day in progress (or its ledger) so a reload resumes exactly where it was."""
from __future__ import annotations

from dataclasses import asdict, fields

from .clock import DAY_END
from .customers import Customer, Order, Table
from .menu import Drink, drink_from_dict


def _item_out(item):
    if item is None:
        return None
    return {"drink": item.to_dict()} if isinstance(item, Drink) else {"food": item}


def _item_in(d):
    if d is None:
        return None
    return drink_from_dict(d["drink"]) if "drink" in d else d["food"]


def _mods_out(mods: dict) -> dict:
    return {k: list(v) if isinstance(v, tuple) else v for k, v in mods.items()}


def _mods_in(mods: dict) -> dict:
    return {k: tuple(v) if k == "extra_foods" else v for k, v in mods.items()}


def dump(g) -> dict | None:
    if g.phase == "ledger":
        return {"phase": "ledger", "ledger": g.ledger, "milestone": g.milestone}
    if g.phase != "open":
        return None
    s = g.shop
    customers = []
    for c in s.customers.values():
        d = asdict(c)
        d["fixed_order"] = _item_out(c.fixed_order)
        customers.append(d)
    st = g.rng.getstate()
    return {
        "phase": "open", "event": g.events.id, "ev_state": g.events.s,
        "rng": [st[0], list(st[1]), st[2]], "minute": g.clock.minute,
        "towkay_busy": g.towkay_busy, "towkay_table": g.towkay_table,
        "reg_schedule": [list(x) for x in g.reg_schedule],
        "econ_day": g.econ.day, "tip_mult": g.econ.tip_mult, "prices": dict(g.econ.prices),
        "helpers": [dict(h) for h in g.staff.helpers],
        "shop": {"tables": [asdict(t) for t in s.tables], "queue": list(s.queue),
                 "parties": [[pid, list(m)] for pid, m in s.parties.items()],
                 "customers": customers,
                 "orders": [{**asdict(o), "item": _item_out(o.item)} for o in s.orders.values()],
                 "mods": _mods_out(s.mods), "next": s._next, "minute": s.minute, "dishes": s.dishes},
    }


def load(g, d: dict) -> None:
    """Apply a dump() onto a game already rebuilt for the same day. Raises on bad data."""
    from .event_effects import EventRunner
    if d["phase"] == "ledger":
        if not isinstance(d["ledger"], dict):
            raise ValueError("bad ledger")
        g.phase, g.ledger, g.milestone = "ledger", d["ledger"], d.get("milestone")
        g.clock.minute = DAY_END
        return
    if d["phase"] != "open":
        raise ValueError("bad phase")
    rng = d["rng"]
    g.rng.setstate((rng[0], tuple(rng[1]), rng[2]))
    g.events = EventRunner(g, d["event"])
    g.events.s = g.ev_state = dict(d["ev_state"])
    g.clock.minute = float(d["minute"])
    g.towkay_busy, g.towkay_table = float(d["towkay_busy"]), d["towkay_table"]
    g.reg_schedule = [tuple(x) for x in d["reg_schedule"]]
    g.econ.day = dict(d["econ_day"])
    g.econ.tip_mult = float(d["tip_mult"])
    g.econ.prices = {k: int(v) for k, v in d["prices"].items()}
    g.staff.helpers = [dict(h) for h in d["helpers"]]
    sd, s = d["shop"], g.shop
    names = {f.name for f in fields(Customer)}
    s.tables = [Table(**t) for t in sd["tables"]]
    s.queue = list(sd["queue"])
    s.parties = {int(pid): list(m) for pid, m in sd["parties"]}
    s.customers = {}
    for c in sd["customers"]:
        c = {k: v for k, v in c.items() if k in names}
        c["fixed_order"] = _item_in(c.get("fixed_order"))
        s.customers[c["id"]] = Customer(**c)
    s.orders = {o["id"]: Order(**{**o, "item": _item_in(o["item"])}) for o in sd["orders"]}
    s.mods = _mods_in(sd["mods"])
    s._next, s.minute = int(sd["next"]), float(sd["minute"])
    s.dishes = int(sd.get("dishes", 0))
    g.phase, g.paused = "open", True
