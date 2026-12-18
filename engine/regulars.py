"""Named regular customers: fixed orders, 'the usual', dialogue and little stories."""
from __future__ import annotations

USUAL_AFTER = 3
SHOW_CHANCE = 0.8

REGULARS = [
    {"id": "uncle_lim", "name": "Uncle Lim", "kind": "uncle", "order": "Kopi-O kosong", "time": 400,
     "days": [0, 1, 2, 3, 4, 5, 6],
     "lines": {"greet": ["Morning, towkay! Same as always ah.", "Wah, today hot hot."],
               "usual": "Towkay! The usual ah!",
               "happy": ["Ah, this one correct. Shiok!", "Your kopi still the best in Tiong Bahru."],
               "angry": ["Aiyo, so slow! Last time your father faster."]},
     "story": [{"day": 3, "line": "My grandson start primary school today. Very proud!"},
               {"day": 8, "line": "I been drinking kopi here since 1968, you know or not?"},
               {"day": 15, "line": "Doctor say I must cut sugar. Lucky I always kosong!"}]},
    {"id": "auntie_mei", "name": "Auntie Mei", "kind": "auntie", "order": "Teh-C kosong", "time": 600,
     "days": [0, 2, 4, 5],
     "lines": {"greet": ["Towkay, your kaya toast today got or not?", "Market so crowded today."],
               "usual": "Same as always hor, towkay.",
               "happy": ["Very nice, very nice.", "Wah, just nice. Not too sweet."],
               "angry": ["Wait until my teh also cold already!"]},
     "story": [{"day": 4, "line": "My daughter getting married next month! You come ah."},
               {"day": 11, "line": "The wedding very nice. Next time I bring photos."}]},
    {"id": "ah_boy", "name": "Ah Boy", "kind": "student", "order": "Milo peng", "time": 930,
     "days": [0, 1, 2, 3, 4],
     "lines": {"greet": ["Uncle! After school very thirsty!", "Exam finish already! Hooray!"],
               "usual": "Uncle, the usual! Extra cold!",
               "happy": ["Shiok! Thank you uncle!", "Best Milo in the whole world."],
               "angry": ["Wait so long, my CCA starting already!"]},
     "story": [{"day": 5, "line": "I got 90 marks for maths! Mummy say can buy Milo."},
               {"day": 12, "line": "Next year I go secondary school already. Scary leh."}]},
    {"id": "mr_tan", "name": "Mr Tan", "kind": "office", "order": "Kopi-C siew dai peng", "time": 470,
     "days": [0, 1, 2, 3, 4],
     "lines": {"greet": ["Quick quick, towkay, I late for work.", "Morning. Boss very garang today."],
               "usual": "The usual, towkay. In a hurry!",
               "happy": ["Perfect. Can go work happy now.", "Good. Exactly how I like it."],
               "angry": ["No time already! I go first."]},
     "story": [{"day": 6, "line": "I got promoted! Now I'm assistant manager."},
               {"day": 13, "line": "Promotion means more work. Make it extra strong next time."}]},
    {"id": "madam_rose", "name": "Madam Rose", "kind": "auntie", "order": "Teh ga dai", "time": 780,
     "days": [1, 3, 5, 6],
     "lines": {"greet": ["Good afternoon, dear.", "Such lovely weather today."],
               "usual": "My usual please, darling.",
               "happy": ["Lovely, just lovely.", "You're a dear, towkay."],
               "angry": ["Hmph. Service has gone downhill."]},
     "story": [{"day": 7, "line": "I used to sing at the Cathay, you know. 1962!"},
               {"day": 14, "line": "My old band is playing again on Saturday. Imagine!"}]},
    {"id": "ah_seng", "name": "Ah Seng", "kind": "trishaw", "order": "Kopi peng", "time": 690,
     "days": [0, 1, 3, 4, 6],
     "lines": {"greet": ["Phew, pedal whole morning!", "Towkay, today many passengers!"],
               "usual": "Towkay, the usual one!",
               "happy": ["Ah, cold cold, very good!", "Now got energy to pedal again."],
               "angry": ["Wait so long, my passengers all run away!"]},
     "story": [{"day": 9, "line": "Government say trishaw business going down. Sian."},
               {"day": 16, "line": "I saving money to buy a taxi. One day!"}]},
    {"id": "uncle_kumar", "name": "Uncle Kumar", "kind": "uncle", "order": "Teh-O siew dai", "time": 840,
     "days": [0, 2, 3, 5, 6],
     "lines": {"greet": ["Vanakkam, towkay!", "Today I beat Uncle Lim at chess, sure one."],
               "usual": "My usual, my friend.",
               "happy": ["Perfect, just like my wife makes.", "Very good, very good."],
               "angry": ["Too long, my friend. Too long."]},
     "story": [{"day": 10, "line": "Forty years I work at the harbour. Now retired, so relaxing."},
               {"day": 17, "line": "Uncle Lim cheating at chess, I'm sure!"}]},
    {"id": "siti", "name": "Siti", "kind": "office", "order": "Yuan Yang peng", "time": 750,
     "days": [0, 1, 2, 4],
     "lines": {"greet": ["Lunch break! Finally.", "Hi towkay, so hot outside!"],
               "usual": "The usual, towkay, terima kasih!",
               "happy": ["Sedap! Thank you!", "This one really hits the spot."],
               "angry": ["My lunch break over already lah."]},
     "story": [{"day": 6, "line": "I'm learning to type at night class. Very fast now!"},
               {"day": 12, "line": "I passed my typing test! 60 words per minute!"}]},
]
BY_ID = {r["id"]: r for r in REGULARS}


class RegularBook:
    def __init__(self, correct: dict | None = None):
        self.correct = {r["id"]: 0 for r in REGULARS}
        if correct:
            self.correct.update({k: int(v) for k, v in correct.items() if k in self.correct})

    def due_today(self, day: int, rng) -> list[tuple[int, str]]:
        """[(minute, regular_id)] sorted by time. Weekday = (day - 1) % 7."""
        weekday = (day - 1) % 7
        out = []
        for r in REGULARS:
            if weekday in r["days"] and rng.random() < SHOW_CHANCE:
                out.append((r["time"] + rng.randint(-30, 30), r["id"]))
        return sorted(out)

    def is_usual(self, rid: str) -> bool:
        return self.correct.get(rid, 0) >= USUAL_AFTER

    def order_text(self, rid: str) -> str:
        return "The usual" if self.is_usual(rid) else BY_ID[rid]["order"]

    def record(self, rid: str, ok: bool) -> None:
        if ok and rid in self.correct:
            self.correct[rid] += 1

    def greeting(self, rid: str, day: int, rng) -> str:
        r = BY_ID[rid]
        for beat in r["story"]:
            if beat["day"] == day:
                return beat["line"]
        if self.is_usual(rid):
            return r["lines"]["usual"]
        return rng.choice(r["lines"]["greet"])

    def line(self, rid: str, kind: str, rng) -> str:
        return rng.choice(BY_ID[rid]["lines"][kind])

    def to_dict(self) -> dict:
        return dict(self.correct)
