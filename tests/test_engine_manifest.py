import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_bridge_lists_every_engine_file():
    src = (ROOT / "js" / "bridge.js").read_text()
    m = re.search(r"ENGINE_FILES\s*=\s*\[([^\]]*)\]", src)
    assert m, "ENGINE_FILES array not found"
    listed = re.findall(r'"([^"]+\.py)"', m.group(1))
    actual = sorted(p.name for p in (ROOT / "engine").glob("*.py"))
    assert listed == actual
