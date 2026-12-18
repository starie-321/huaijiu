from engine.clock import Clock, arrival_rate, DAY_END, REAL_SECONDS_PER_DAY, GAME_MIN_PER_SEC


def test_full_day_takes_REAL_SECONDS_PER_DAY():
    c = Clock()
    for _ in range(REAL_SECONDS_PER_DAY * 2 - 1):
        c.advance(0.5)
    assert not c.closed
    c.advance(0.5)
    assert c.closed and c.minute == DAY_END


def test_dt_is_clamped():
    c = Clock()
    c.advance(100.0)
    assert c.minute == 360 + GAME_MIN_PER_SEC
    c.advance(-5)
    assert c.minute == 360 + GAME_MIN_PER_SEC


def test_text_and_mood():
    c = Clock()
    c.minute = 462
    assert c.text() == "7:42 AM" and c.mood() == "rush"
    c.minute = 600
    assert c.mood() == "morning"
    c.minute = 1000
    assert c.mood() == "evening"
    c.minute = 780
    assert c.text() == "1:00 PM"


def test_rates():
    assert arrival_rate(480, 3.0) > arrival_rate(600, 3.0) > 0
    assert arrival_rate(1070, 5.0) == 0
    assert arrival_rate(480, 5.0) > arrival_rate(480, 1.0)
