"""Day clock: 06:00-18:00 in game minutes, ~13 real minutes per day."""

DAY_START = 360
DAY_END = 1080
REAL_SECONDS_PER_DAY = 800  # slow enough to watch customers, waiters and hawkers at work
MAX_STEP = 1.0
GAME_MIN_PER_SEC = (DAY_END - DAY_START) / REAL_SECONDS_PER_DAY
RUSHES = ((420, 540), (720, 810), (900, 960))
LAST_ARRIVAL = 1065


def in_rush(minute: float) -> bool:
    return any(a <= minute < b for a, b in RUSHES)


class Clock:
    def __init__(self, minute: float = DAY_START):
        self.minute = float(minute)

    def advance(self, dt_real: float) -> float:
        dt = max(0.0, min(MAX_STEP, float(dt_real)))
        before = self.minute
        self.minute = min(DAY_END, self.minute + dt * GAME_MIN_PER_SEC)
        return self.minute - before

    @property
    def closed(self) -> bool:
        return self.minute >= DAY_END

    def text(self) -> str:
        m = int(self.minute)
        h, mm = divmod(m, 60)
        return f"{(h + 11) % 12 + 1}:{mm:02d} {'AM' if h < 12 else 'PM'}"

    def mood(self) -> str:
        if in_rush(self.minute):
            return "rush"
        return "morning" if self.minute < 720 else "evening"


def arrival_rate(minute: float, reputation: float) -> float:
    if minute >= LAST_ARRIVAL:
        return 0.0
    # parties per game minute; tuned so a player taking ~9 real seconds per drink at the prep station keeps up
    base = 0.072 if in_rush(minute) else 0.024
    return base * (0.6 + 0.2 * reputation)
