"""Build the app's data files from the official catalogue and the matched dataset.

Inputs
  <src>/bamf-catalogue.json   official text, BAMF Gesamtfragenkatalog (Stand 07.05.2025)
  <src>/img/<num>.webp        question images, named by official number
  <matched>                   output of tools/match_dataset.py (solutions + dataset translations)
  legacy/questions-v1.json    the app's former 310 questions (explanations, English, tips)

Outputs
  data/questions.json         German base for all 460 questions
  data/i18n/<lang>.json       per-language question text, answers and tips
  img/<id>.webp               question images
  tools/work/source.json      compact source for translators

Usage: python -I tools/build_data.py <src dir> <matched.json>
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from state_facts import ORDER, explain  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATASET_LANGS = ["en", "tr", "ru", "fr", "ar", "uk", "hi"]


def qid(num: str) -> str:
    return num if "-" in num else "G" + num


def legacy_id(num: str) -> str:
    return "B" + num.split("-")[1] if num.startswith("BE-") else qid(num)


def load_json(path: Path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


def main(src: Path, matched_path: Path) -> None:
    cat = load_json(src / "bamf-catalogue.json")["questions"]
    matched = load_json(matched_path)["matched"]
    legacy = {q["id"]: q for q in load_json(ROOT / "legacy" / "questions-v1.json")}

    questions, work = [], []
    i18n: dict[str, dict] = {lang: {} for lang in DATASET_LANGS + ["es", "ro"]}
    (ROOT / "img").mkdir(exist_ok=True)

    for x in cat:
        num, m = x["num"], matched[x["num"]]
        state = x.get("stateCode")
        n = int(num.split("-")[1]) if state else int(num)
        c = m["c"]
        old = legacy.get(legacy_id(num))
        if old and old["c"] != c:
            raise SystemExit(f"solution conflict for {num}: legacy {old['c']} vs matched {c}")
        if old:
            x_de, x_en = old.get("x", ""), old.get("en", {}).get("x", "")
        elif state:
            x_de, x_en = explain(state, n, x["question"], x["answers"], c)
        else:
            raise SystemExit(f"general question {num} has no legacy explanation")

        entry = {"id": qid(num), "n": n, "s": state, "q": x["question"], "a": x["answers"], "c": c, "x": x_de}
        if x.get("images"):
            img = src / "img" / f"{num}.webp"
            if not img.exists():
                raise SystemExit(f"missing image for {num}")
            shutil.copyfile(img, ROOT / "img" / f"{qid(num)}.webp")
            entry["img"] = f"img/{qid(num)}.webp"
            if x.get("credit"):
                entry["credit"] = x["credit"]
        questions.append(entry)

        # Translations: keep the reviewed legacy English where it exists, else the dataset.
        for lang in DATASET_LANGS:
            t = m["tr"].get(lang)
            rec = {"q": t["q"], "a": t["a"]} if t else {}
            if lang == "en":
                if old:
                    rec = {"q": old["en"]["q"], "a": old["en"]["a"]}
                rec["x"] = x_en
            if entry["a"] == ["Bild 1", "Bild 2", "Bild 3", "Bild 4"] and rec.get("a"):
                rec["a"] = [str(k) for k in range(1, 5)]
            tip = (old or {}).get("i", {}).get(lang)
            if tip:
                rec["i"] = tip
            if rec:
                i18n[lang][entry["id"]] = rec
        for lang in ("es", "ro"):
            tip = (old or {}).get("i", {}).get(lang)
            if tip:
                i18n[lang][entry["id"]] = {"i": tip}

        work.append({"id": entry["id"], "de": {"q": entry["q"], "a": entry["a"], "x": x_de},
                     "en": {"q": i18n["en"][entry["id"]]["q"], "a": i18n["en"][entry["id"]]["a"], "x": x_en},
                     "correct": c, "image": bool(entry.get("img"))})

    check(questions)
    write_json(ROOT / "data" / "questions.json", questions)
    for lang, d in i18n.items():
        write_json(ROOT / "data" / "i18n" / f"{lang}.json", d)
    (ROOT / "tools" / "work").mkdir(parents=True, exist_ok=True)
    with open(ROOT / "tools" / "work" / "source.json", "w", encoding="utf-8") as f:
        json.dump(work, f, ensure_ascii=False, indent=1)
    print(f"{len(questions)} questions, {sum(1 for q in questions if q.get('img'))} images")
    for lang, d in i18n.items():
        print(lang, len(d), "entries,", sum(1 for v in d.values() if "i" in v), "tips")


def check(questions: list[dict]) -> None:
    gen = [q for q in questions if not q["s"]]
    assert len(gen) == 300, len(gen)
    for code in ORDER:
        assert sum(1 for q in questions if q["s"] == code) == 10, code
    for q in questions:
        assert len(q["a"]) == 4 and q["c"] in range(4) and q["x"], q["id"]
    assert len({q["id"] for q in questions}) == 460


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(Path(sys.argv[1]), Path(sys.argv[2]))
