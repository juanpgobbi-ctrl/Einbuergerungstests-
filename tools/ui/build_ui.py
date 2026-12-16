"""Build data/ui/<lang>.json from tools/ui/<lang>.txt (one string per line, in ui.en.json key order)."""
import json, re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PH = re.compile(r"\{[a-z]+\}")
en = json.load(open(ROOT / "tools" / "work" / "ui.en.json", encoding="utf-8")) if (ROOT / "tools" / "work" / "ui.en.json").exists() else json.load(open(HERE / "en.json", encoding="utf-8"))
keys = list(en)
sys.stdout.reconfigure(encoding="utf-8")
for f in sorted(HERE.glob("*.txt")):
    lines = [l for l in f.read_text(encoding="utf-8").splitlines() if l.strip()]
    assert len(lines) == len(keys), (f.stem, len(lines))
    out = dict(zip(keys, lines))
    for k in keys:
        assert sorted(PH.findall(out[k])) == sorted(PH.findall(en[k])), (f.stem, k, out[k])
    (ROOT / "data" / "ui").mkdir(exist_ok=True)
    json.dump(out, open(ROOT / "data" / "ui" / f"{f.stem}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f.stem, len(out))
