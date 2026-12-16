"""Merge translator output (tools/work/out/<lang>/) into the app's data.

  part-*.json -> data/i18n/<lang>.json   (q, a, i per question id; validated)
  ui.json     -> data/ui/<lang>.json     (interface strings; placeholders checked)

Run after tools/build_data.py. Usage: python -I tools/merge_translations.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tools" / "work" / "out"
MAX_LEN = 1200
PLACEHOLDER = re.compile(r"\{[a-z]+\}")


def load(path: Path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def good_str(s) -> bool:
    return isinstance(s, str) and 0 < len(s.strip()) and len(s) <= MAX_LEN


def merge_lang(lang: str, ids: set[str]) -> tuple[int, int, int]:
    target = ROOT / "data" / "i18n" / f"{lang}.json"
    data = load(target) if target.exists() else {}
    n_q = n_i = bad = 0
    for part in sorted((OUT / lang).glob("part-*.json")):
        try:
            chunk = load(part)
        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            print(f"  ! {part.name} unreadable: {e}")
            bad += 1
            continue
        for qid, rec in chunk.items():
            if qid not in ids or not isinstance(rec, dict):
                bad += 1
                continue
            cur = dict(data.get(qid, {}))
            if good_str(rec.get("q")) and isinstance(rec.get("a"), list) and len(rec["a"]) == 4 and all(good_str(a) for a in rec["a"]):
                cur["q"], cur["a"] = rec["q"], rec["a"]
                n_q += 1
            if good_str(rec.get("i")):
                cur["i"] = rec["i"]
                n_i += 1
            if cur:
                data[qid] = cur
    with open(target, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    return n_q, n_i, bad


def merge_ui(lang: str, en: dict) -> int:
    src = OUT / lang / "ui.json"
    if not src.exists():
        return 0
    try:
        raw = load(src)
    except (json.JSONDecodeError, UnicodeDecodeError):
        print(f"  ! {lang}/ui.json unreadable")
        return 0
    clean = {k: v for k, v in raw.items()
             if k in en and good_str(v) and sorted(PLACEHOLDER.findall(v)) == sorted(PLACEHOLDER.findall(en[k]))}
    dest = ROOT / "data" / "ui" / f"{lang}.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():  # hand-written strings (tools/ui) win; agents only fill gaps
        clean = {**clean, **load(dest)}
    with open(dest, "w", encoding="utf-8") as f:
        json.dump(clean, f, ensure_ascii=False, separators=(",", ":"))
    return len(clean)


def main() -> None:
    ids = {q["id"] for q in load(ROOT / "data" / "questions.json")}
    en = load(ROOT / "tools" / "work" / "ui.en.json")
    for d in sorted(p for p in OUT.iterdir() if p.is_dir()):
        n_q, n_i, bad = merge_lang(d.name, ids)
        n_ui = merge_ui(d.name, en)
        print(f"{d.name}: q/a {n_q}, tips {n_i}, ui {n_ui}/{len(en)}, rejected {bad}")
    for f in sorted((ROOT / "data" / "i18n").glob("*.json")):
        d = load(f)
        full = sum(1 for v in d.values() if v.get("q") and v.get("a") and None not in v["a"])
        print(f"  {f.stem}: translated {full}/460, tips {sum(1 for v in d.values() if v.get('i'))}/460")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
