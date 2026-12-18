"""JSON-string boundary used by the browser (Pyodide)."""
from __future__ import annotations

import json

from .game import Game
from .events import EVENTS

_game: Game | None = None


def _dump(obj) -> str:
    return json.dumps(obj, separators=(",", ":"))


def new_game(seed: int, force_event: str | None = None) -> str:
    global _game
    _game = Game(seed=int(seed), force_event=force_event if force_event in EVENTS else None)
    return _dump(_game.snapshot())


def load(save_json: str) -> str:
    global _game
    try:
        _game = Game.from_save(json.loads(save_json))
    except (ValueError, TypeError, KeyError, AttributeError):
        return _dump({"ok": False, "error": "bad_save"})
    return _dump({"ok": True, "error": None, "snapshot": _game.snapshot()})


def save() -> str:
    return _dump(_game.to_save())


def step(dt: float) -> str:
    return _dump(_game.step(float(dt)))


def act(action_json: str) -> str:
    if _game is None:
        return _dump({"ok": False, "error": "no_game", "snapshot": None})
    try:
        action = json.loads(action_json)
    except (ValueError, TypeError):
        return _dump({"ok": False, "error": "bad_action", "snapshot": _game.snapshot()})
    return _dump(_game.act(action))
