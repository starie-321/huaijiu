"""Money (cents), stock, prices, reputation and loans."""
from __future__ import annotations

from .menu import DEFAULT_PRICES, Drink, ingredients, price_of

START_MONEY = 2000
START_STOCK = {"coffee": 90, "tea": 75, "condensed": 85, "evaporated": 55, "sugar": 150,
               "milo": 28, "bread": 50, "kaya": 25, "eggs": 50, "ice": 80}
# cents per serving; a drink's ingredients cost about a third of its price, as in a real kopitiam
STOCK_COST = {"coffee": 8, "tea": 8, "condensed": 10, "evaporated": 10, "sugar": 2,
              "milo": 18, "bread": 8, "kaya": 12, "eggs": 12, "ice": 3}
LOAN_STEP = 1000
LOAN_MAX = 5000
LOAN_INTEREST = 0.10
SAT_BASELINE = 0.55  # mean satisfaction that neither gains nor loses reputation
SAT_WEIGHT = 1.0
ANGRY_PENALTY = 0.6  # reputation lost per day at 100% angry customers


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


def _new_day() -> dict:
    return {"sales": 0, "tips": 0, "wastage": 0, "angry": 0, "served": 0,
            "satisfaction": [], "fines": 0, "bonus_rep": 0.0, "items": 0}


class Economy:
    def __init__(self):
        self.money = START_MONEY
        self.stock = dict(START_STOCK)
        self.prices = dict(DEFAULT_PRICES)
        self.reputation = 3.0
        self.loan = 0
        self.tip_mult = 1.0
        self.day = _new_day()

    # ---------------------------------------------------------- stock
    def can_make(self, item) -> bool:
        if item not in self.prices and not isinstance(item, Drink):
            return False
        return all(self.stock.get(k, 0) >= n for k, n in ingredients(item).items())

    def consume(self, item) -> bool:
        if not self.can_make(item):
            return False
        for k, n in ingredients(item).items():
            self.stock[k] -= n
        return True

    def waste(self, item) -> None:
        for k, n in ingredients(item).items():
            self.stock[k] = max(0, self.stock.get(k, 0) - n)
            self.day["wastage"] += STOCK_COST.get(k, 0) * n

    def waste_paid(self, item) -> None:
        """Record wastage for an item whose stock was already consumed."""
        for k, n in ingredients(item).items():
            self.day["wastage"] += STOCK_COST.get(k, 0) * n

    def buy(self, item: str, qty: int) -> str | None:
        if item not in STOCK_COST:
            return "unknown_item"
        if not isinstance(qty, int) or qty <= 0:
            return "bad_qty"
        cost = STOCK_COST[item] * qty
        if cost > self.money:
            return "not_enough_money"
        self.money -= cost
        self.stock[item] = self.stock.get(item, 0) + qty
        return None

    # ---------------------------------------------------------- sales
    def price_factor(self, item) -> float:
        key = item.base if isinstance(item, Drink) else item
        ratio = self.prices[key] / DEFAULT_PRICES.get(key, self.prices[key])
        return round(_clamp(1.4 - 0.4 * ratio, 0.6, 1.0), 4)

    def charge(self, item, satisfaction: float) -> int:
        price = price_of(item, self.prices)
        tip = 0
        if satisfaction >= 0.8:
            tip = int(round((10 + (satisfaction - 0.8) * 50) * self.tip_mult))
        self.money += price + tip
        self.day["sales"] += price
        self.day["tips"] += tip
        self.day["items"] += 1
        return price + tip

    def add_tip(self, cents: int) -> None:
        self.money += cents
        self.day["tips"] += cents

    def record_customer(self, satisfaction: float) -> None:
        self.day["served"] += 1
        self.day["satisfaction"].append(satisfaction)

    def record_angry(self) -> None:
        self.day["angry"] += 1

    def fine(self, cents: int) -> None:
        self.money -= cents
        self.day["fines"] += cents

    def set_price(self, key: str, cents: int) -> str | None:
        if key not in DEFAULT_PRICES:
            return "unknown_item"
        d = DEFAULT_PRICES[key]
        if not isinstance(cents, int) or not (d * 0.5 <= cents <= d * 2):
            return "out_of_range"
        self.prices[key] = cents
        return None

    def borrow(self, cents: int) -> str | None:
        if not isinstance(cents, int) or cents <= 0 or cents % LOAN_STEP:
            return "bad_amount"
        principal_out = round(self.loan / (1 + LOAN_INTEREST))
        if principal_out + cents > LOAN_MAX:
            return "loan_limit"
        self.money += cents
        self.loan += int(round(cents * (1 + LOAN_INTEREST)))
        return None

    # ---------------------------------------------------------- close
    def close_day(self, wages: int, income: int = 0) -> dict:
        d = self.day
        self.money += income - wages
        profit = d["sales"] + d["tips"] + income - wages - d["fines"]
        repaid = min(self.loan, max(0, profit) // 4)
        self.loan -= repaid
        self.money -= repaid
        sats = d["satisfaction"]
        mean = sum(sats) / len(sats) if sats else 0.0
        total = d["angry"] + d["served"]
        angry_share = d["angry"] / total if total else 0.0
        change = _clamp((mean - SAT_BASELINE) * SAT_WEIGHT, -0.3, 0.3) - ANGRY_PENALTY * angry_share + d["bonus_rep"]
        if self.loan > 0:
            change -= 0.1
        change = round(change, 4)
        self.reputation = round(_clamp(self.reputation + change, 1.0, 5.0), 4)
        summary = {"sales": d["sales"], "tips": d["tips"], "income": income, "wages": wages,
                   "fines": d["fines"], "wastage": d["wastage"], "served": d["served"],
                   "angry": d["angry"], "items": d["items"], "loan_repaid": repaid,
                   "profit": profit, "satisfaction": round(mean, 3),
                   "rep_change": change, "reputation": self.reputation}
        self.day = _new_day()
        return summary

