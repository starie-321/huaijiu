from engine.menu import FOOD_NAMES, parse_lingo

FOOD_BY_NAME = {v: k for k, v in FOOD_NAMES.items()}


def bot_item(order: dict) -> dict:
    text = order["text"]
    if text in FOOD_BY_NAME:
        return {"drink": None, "food": FOOD_BY_NAME[text]}
    return {"drink": parse_lingo(text).to_dict(), "food": None}


def play_day(g, serve_ratio=1.0, dt=0.5, restock=True):
    """Bot plays one day. Serves orders perfectly (every Nth skipped by ratio)."""
    from engine.economy import START_STOCK
    if g.phase == "ledger":
        g.act({"type": "next_day"})
    if restock:
        for item, n in START_STOCK.items():
            short = n - g.econ.stock.get(item, 0)
            if short > 0:
                g.act({"type": "buy_stock", "item": item, "qty": short})
    g.act({"type": "start_day"})
    seen, k = set(), 0
    while g.phase == "open":
        s = g.step(dt)
        for o in s["orders"]:
            if o["id"] in seen:
                continue
            seen.add(o["id"])
            k += 1
            if serve_ratio < 1.0 and (k % 10) >= serve_ratio * 10:
                continue
            g.act({"type": "serve", "order_id": o["id"], **bot_item(o), "quality": 1.0})
    return g.ledger
