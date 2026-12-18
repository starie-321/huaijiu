"""Special-event days: deterministic schedule and their definitions."""
from __future__ import annotations

import random

# In-game calendar: 5-day months, 60-day year, starting in November (month 11).
DAYS_PER_MONTH = 5
START_MONTH = 11
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
RANDOM_CHANCE = 0.5  # raw chance; with "never two in a row" about 1 day in 3 has an event

EVENTS = {
    "cny": {"name": "Chinese New Year", "color": "#d7322b", "music": "event_cny",
            "blurb": "Gong xi fa cai! Big crowds, double tips, and the lion dance visits at 10am and 3pm.",
            "mods": {"arrival": 1.6}, "tip_mult": 2.0, "season": (1, 1)},
    "midautumn": {"name": "Mid-Autumn Festival", "color": "#e9a10f",
                  "blurb": "Lanterns up! Sell mooncakes at the counter today.",
                  "mods": {"extra_foods": ("mooncake",)}, "season": (9, 3)},
    "rain": {"name": "Rainstorm", "color": "#2f6fb0", "weather": "rain", "weight": 3,
             "blurb": "Heavy rain! People come in to shelter and stay longer.",
             "mods": {"arrival": 1.5, "stay": 1.5}},
    "inspector": {"name": "Health inspector", "color": "#6a5acd", "weight": 2,
                  "blurb": "The inspector visits sometime between 10am and 2pm. Keep tables clean and orders right!",
                  "mods": {}},
    "fourd": {"name": "4D results day", "color": "#1f6b4f", "weight": 2,
              "blurb": "Uncles come at 8am to argue over the lottery numbers. Someone might strike it rich!",
              "mods": {}},
    "booking": {"name": "Wedding party booking", "color": "#c2185b", "weight": 2,
                "blurb": "A party of 8 is booked for 12:30. Tables 1 and 2 are reserved from noon.",
                "mods": {}},
    "outage": {"name": "Power cut", "color": "#555", "weight": 1.5,
               "blurb": "Power cut expected 1pm to 2pm: no fans, no iced drinks.",
               "mods": {}},
    "reporter": {"name": "Newspaper reporter", "color": "#8b5a34", "weight": 1.5, "min_rep": 3.5,
                 "blurb": "A reporter visits 10am to 11am. Perfect service means a big reputation boost!",
                 "mods": {}},
    "celebration": {"name": "Kopitiam of the Year!", "color": "#e9a10f", "music": "event_cny",
                    "blurb": "The whole neighbourhood comes to celebrate your award. Big crowds, generous tips!",
                    "mods": {"arrival": 1.3}, "tip_mult": 1.5},
}
RANDOM_IDS = [k for k, v in EVENTS.items() if "weight" in v]


def month_of(day: int) -> tuple[int, int]:
    """(month 1-12, day of month 1-5) for a game day (day 1 = 1 Nov)."""
    idx = (day - 1) // DAYS_PER_MONTH
    return (START_MONTH - 1 + idx) % 12 + 1, (day - 1) % DAYS_PER_MONTH + 1


def seasonal(day: int) -> str | None:
    m, dom = month_of(day)
    for eid, ev in EVENTS.items():
        if ev.get("season") == (m, dom):
            return eid
    return None


_chains: dict[int, list] = {}


def _raw(seed: int, day: int) -> str | None:
    r = random.Random(int(seed) * 7919 + int(day) * 31 + 17)
    if r.random() >= RANDOM_CHANCE:
        return None
    return r.choices(RANDOM_IDS, weights=[EVENTS[k]["weight"] for k in RANDOM_IDS])[0]


def _base(seed: int, day: int) -> str | None:
    """Schedule ignoring reputation: seasonal days fixed, never two event days in a row.
    Built as an exact chain from day 1 (cached per seed)."""
    chain = _chains.setdefault(int(seed), [None])  # index 0 unused
    while len(chain) <= day:
        d = len(chain)
        prev = chain[d - 1]
        s = seasonal(d)
        if s:
            cur = s
        elif prev is not None or seasonal(d + 1):
            cur = None
        else:
            cur = _raw(seed, d)
        chain.append(cur)
    if len(_chains) > 50:
        _chains.clear()
        return _base(seed, day)
    return chain[day]


def schedule(seed: int, day: int, reputation: float = 3.0) -> str | None:
    if day <= 1:
        return None  # the first day is always a normal day while the player learns the counter
    eid = _base(seed, day)
    if eid and reputation < EVENTS[eid].get("min_rep", 0):
        return "rain"
    return eid


def describe(eid: str | None) -> dict | None:
    if not eid:
        return None
    ev = EVENTS[eid]
    return {"id": eid, "name": ev["name"], "color": ev["color"], "blurb": ev["blurb"],
            "weather": ev.get("weather"), "music": ev.get("music"), "fans_off": False, "dim": False}
