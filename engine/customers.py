"""Tables, parties and customers: arrival, seating, ordering, patience, leaving."""
from __future__ import annotations

from dataclasses import dataclass, field

from .clock import arrival_rate
from .menu import FOODS, Drink, random_drink
from .stalls import STALLS, DISH_CHANCE, COOK_MIN

KINDS = {
    # patience_min: game minutes until patience runs out (1 real second = 1.5 game minutes)
    "office": {"patience_min": 65, "stay": (10, 20)},
    "uncle": {"patience_min": 145, "stay": (30, 60)},
    "auntie": {"patience_min": 100, "stay": (25, 45), "party": (2, 3)},
    "student": {"patience_min": 80, "stay": (15, 30), "party": (1, 2)},
    "trishaw": {"patience_min": 110, "stay": (15, 25)},
}
NAMES = {
    "office": ["Office guy", "Clerk", "Bank teller", "Salesman"],
    "uncle": ["Uncle", "Ah Pek", "Lao Uncle"],
    "auntie": ["Auntie", "Ah Soh", "Makcik"],
    "student": ["Student", "Ah Boy", "Ah Girl"],
    "trishaw": ["Trishaw uncle", "Lorry driver"],
}
MAX_QUEUE = 4
WALK_MIN = 3.5  # game minutes to walk between the door and a seat (matches the 3D walk)
FOOD_CHANCE = 0.3
WRONG_PENALTY = 0.2


def kind_weights(minute: float) -> dict:
    if minute < 600:
        return {"office": 4, "uncle": 3, "auntie": 2, "student": 1, "trishaw": 2}
    if minute < 840:
        return {"office": 4, "uncle": 2, "auntie": 2, "student": 1, "trishaw": 2}
    return {"office": 1, "uncle": 3, "auntie": 3, "student": 4, "trishaw": 1}


@dataclass
class Customer:
    id: int
    kind: str
    name: str
    party_id: int
    state: str = "queued"  # queued|walking_in|seated|served|leaving
    table: int | None = None
    seat: int | None = None
    patience: float = 1.0
    patience_min: float = 5.0
    timer: float = 0.0
    stay: float = 10.0
    scores: list = field(default_factory=list)
    mood: str = ""  # happy|angry once leaving
    regular: str | None = None
    order_text: str | None = None
    fixed_order: object = None
    greeting: str | None = None
    tip_bonus: int = 0
    dish: str | None = None          # hawker-stall dish ordered, if any
    dish_timer: float | None = None  # game minutes until it arrives; None once delivered

    @property
    def satisfaction(self) -> float:
        return sum(self.scores) / len(self.scores) if self.scores else 0.0


@dataclass
class Order:
    id: int
    customer_id: int
    item: object  # Drink | food str
    created_minute: float
    text: str | None = None


@dataclass
class Table:
    id: int
    dirty: bool = False
    party: list = field(default_factory=list)
    reserved: bool = False
    used: bool = False  # someone was served here since it was last cleared


class Shop:
    def __init__(self, rng, n_tables: int = 6, seats: int = 4):
        self.rng = rng
        self.seats = seats
        self.tables = [Table(i) for i in range(n_tables)]
        self.queue: list[int] = []
        self.parties: dict[int, list[int]] = {}
        self.customers: dict[int, Customer] = {}
        self.orders: dict[int, Order] = {}
        self.mods: dict = {}
        self.stalls: list = []  # stall kinds open today (dishes customers can order)
        self.dishes = 0         # stall dishes delivered today
        self._next = 1
        self._fx: list[dict] = []
        self.minute = 0.0

    # ------------------------------------------------------------ helpers
    def _id(self) -> int:
        self._next += 1
        return self._next

    def add_table(self) -> None:
        self.tables.append(Table(len(self.tables)))

    def spawn_party(self, kind: str | None = None, size: int | None = None,
                    names: list | None = None, force: bool = False) -> int | None:
        if kind is None:
            w = kind_weights(self.minute)
            kind = self.rng.choices(list(w), weights=list(w.values()))[0]
        spec = KINDS[kind]
        if size is None:
            lo, hi = spec.get("party", (1, 1))
            size = self.rng.randint(lo, hi)
        if len(self.queue) >= MAX_QUEUE and not force:
            return None
        pid = self._id()
        members = []
        for i in range(size):
            cid = self._id()
            name = names[i] if names and i < len(names) else self.rng.choice(NAMES[kind])
            pm = spec["patience_min"] * self.mods.get("patience", 1.0)
            stay = self.rng.uniform(*spec["stay"]) * self.mods.get("stay", 1.0)
            stay *= self.mods.get("kind_stay", {}).get(kind, 1.0)
            c = Customer(cid, kind, name, pid, patience_min=pm, stay=stay)
            self.customers[cid] = c
            members.append(cid)
            self._fx.append({"type": "customer_arrived", "id": cid})
        self.parties[pid] = members
        self.queue.append(pid)
        return pid

    def spawn_regular(self, rid: str, kind: str, name: str, item, text: str, greeting: str) -> int | None:
        pid = self.spawn_party(kind, 1, [name])
        if pid is None:
            return None
        c = self.customers[self.parties[pid][0]]
        c.regular, c.fixed_order, c.order_text, c.greeting = rid, item, text, greeting
        c.patience_min *= 1.3  # regulars are a bit more forgiving
        return pid

    def _members(self, pid):
        return [self.customers[c] for c in self.parties.get(pid, []) if c in self.customers]

    def _free_table(self, size: int, pid: int):
        """An empty clean table first; otherwise share a clean table (kopitiam style)."""
        usable = [t for t in self.tables if not t.dirty and not t.reserved]
        for t in usable:
            if not t.party and size <= self.seats:
                return t
        for t in usable:
            if self.seats - len(t.party) >= size:
                return t
        return None

    def _free_seats(self, t):
        taken = {self.customers[c].seat for c in t.party if c in self.customers}
        return [i for i in range(self.seats) if i not in taken]

    def _seat_queue(self):
        for pid in list(self.queue):
            members = self._members(pid)
            if not members:
                self.queue.remove(pid)
                continue
            if len(members) > self.seats:
                self._seat_big(pid, members)
                continue
            t = self._free_table(len(members), pid)
            if t is None:
                continue
            self.queue.remove(pid)
            for seat, c in zip(self._free_seats(t), members):
                c.state, c.table, c.seat, c.timer = "walking_in", t.id, seat, WALK_MIN
                t.party.append(c.id)

    def _seat_big(self, pid, members):
        """A booked group bigger than one table uses the reserved tables once they are free."""
        tabs = [t for t in self.tables if t.reserved and not t.party and not t.dirty]
        if len(tabs) * self.seats < len(members):
            return
        self.queue.remove(pid)
        for i, c in enumerate(members):
            t = tabs[i // self.seats]
            c.state, c.table, c.seat, c.timer = "walking_in", t.id, i % self.seats, WALK_MIN
            t.party.append(c.id)
        for t in tabs:
            t.reserved = False

    def _place_orders(self, c: Customer, can_make):
        items = []
        if c.fixed_order is not None and can_make(c.fixed_order):
            items.append(c.fixed_order)
        else:
            for _ in range(12):
                d = random_drink(self.rng)
                if can_make(d):
                    items.append(d)
                    break
            foods = [f for f in FOODS + tuple(self.mods.get("extra_foods", ())) if can_make(f)]
            if foods and (not items or self.rng.random() < FOOD_CHANCE):
                items.append(self.rng.choice(foods))
        if not items:
            self._fx.append({"type": "sold_out", "id": c.id})
            self._leave(c, "angry")
            return
        for i, item in enumerate(items):
            text = c.order_text if i == 0 and c.order_text and item == c.fixed_order else None
            o = Order(self._id(), c.id, item, self.minute, text)
            self.orders[o.id] = o
            self._fx.append({"type": "order_placed", "id": o.id, "customer_id": c.id})
        if self.stalls and self.rng.random() < DISH_CHANCE:
            w = [STALLS[k]["draw"] for k in self.stalls]
            c.dish = self.rng.choices(self.stalls, weights=w)[0]
            c.dish_timer = self.rng.uniform(*COOK_MIN)
            self._fx.append({"type": "dish_ordered", "customer_id": c.id, "stall": c.dish, "table": c.table})
        if c.greeting:
            self._fx.append({"type": "say", "customer_id": c.id, "name": c.name, "text": c.greeting})

    def _leave(self, c: Customer, mood: str):
        c.state, c.mood, c.timer = "leaving", mood, WALK_MIN
        for oid in [o.id for o in self.orders.values() if o.customer_id == c.id]:
            del self.orders[oid]
        if c.party_id in self.queue and all(m.state == "leaving" for m in self._members(c.party_id)):
            self.queue.remove(c.party_id)
        if c.table is not None:
            t = self.tables[c.table]
            if c.id in t.party:
                t.party.remove(c.id)
            if c.scores:
                t.used = True
            if not t.party and t.used:
                t.used, t.dirty = False, True
                self._fx.append({"type": "table_dirty", "table": t.id})
        self._fx.append({"type": f"customer_left_{mood}", "id": c.id, "kind": c.kind,
                         "satisfaction": c.satisfaction, "regular": c.regular})

    # ------------------------------------------------------------- public
    def update(self, game_minutes: float, minute: float, reputation: float, can_make) -> list:
        self.minute = minute
        rate = arrival_rate(minute, reputation) * self.mods.get("arrival", 1.0)
        if game_minutes > 0 and self.rng.random() < rate * game_minutes:
            self.spawn_party()
        self._seat_queue()
        drain = self.mods.get("drain", 1.0)
        for c in list(self.customers.values()):
            if c.state in ("queued", "seated"):
                c.patience -= game_minutes * drain / c.patience_min
                if c.patience <= 0:
                    c.patience = 0.0
                    self._leave(c, "angry")
            elif c.state == "walking_in":
                c.timer -= game_minutes
                if c.timer <= 0:
                    c.state = "seated"
                    self._place_orders(c, can_make)
            elif c.state == "served" and c.dish_timer is None:
                c.timer -= game_minutes
                if c.timer <= 0:
                    self._leave(c, "happy")
            if c.dish_timer is not None and c.state in ("seated", "served"):
                c.dish_timer -= game_minutes
                if c.dish_timer <= 0:
                    c.dish_timer = None
                    self.dishes += 1
                    self._fx.append({"type": "dish_delivered", "customer_id": c.id, "stall": c.dish, "table": c.table})
            elif c.state == "leaving":
                c.timer -= game_minutes
                if c.timer <= 0:
                    del self.customers[c.id]
                    members = self.parties.get(c.party_id, [])
                    if not any(m in self.customers for m in members):
                        self.parties.pop(c.party_id, None)
        fx, self._fx = self._fx, []
        return fx

    def serve(self, order_id: int, item, quality: float):
        o = self.orders.get(order_id)
        if o is None:
            return ("no_order", None)
        c = self.customers[o.customer_id]
        if o.item != item:
            c.patience = max(0.0, c.patience - WRONG_PENALTY)
            return ("wrong", c)
        score = max(0.0, min(1.0, quality)) * (0.5 + 0.5 * c.patience)
        score += self.mods.get("sat_bonus", 0.0) + self.mods.get("kind_sat", {}).get(c.kind, 0.0)
        c.scores.append(min(1.0, score))
        del self.orders[order_id]
        if not any(x.customer_id == c.id for x in self.orders.values()):
            c.state, c.timer = "served", c.stay
        return ("ok", c)

    def clear(self, table_id: int) -> bool:
        if not (0 <= table_id < len(self.tables)):
            return False
        t = self.tables[table_id]
        if t.dirty and not t.party:
            t.dirty = False
            return True
        return False

    def close(self) -> list:
        """End of day: everyone leaves. Served customers happy, others neutral."""
        for c in list(self.customers.values()):
            if c.state == "served":
                self._leave(c, "happy")
            elif c.state != "leaving":
                self._leave(c, "neutral")
        self.queue.clear()
        fx, self._fx = self._fx, []
        return fx
