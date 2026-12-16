"""Match the official BAMF catalogue (bamf-catalogue.json) to the MIT dataset
(question.json, leben-in-deutschland-app) and emit, per official question, the
solution index and translations re-ordered to the official answer order.

Usage: python -I tools/match_dataset.py <dir with bamf-catalogue.json + question.json> <out.json>
"""
import json, re, sys, unicodedata
from difflib import SequenceMatcher
from itertools import permutations

CONFUSABLES = str.maketrans({"е": "e", "а": "a", "о": "o", "р": "p", "с": "c"})


STOP = {"die", "der", "den", "dem", "des", "eine", "ein", "einer", "eines", "einem", "sie", "er", "ihre", "ihr", "ihrem", "ihren", "seine", "sein"}


def tokens(s):
    s = unicodedata.normalize("NFKC", s).translate(CONFUSABLES).lower()
    s = s.replace("„", '"').replace("“", '"')
    out = []
    for w in re.findall(r"[0-9a-zäöüß]+", s):
        if w in STOP:
            continue
        w = re.sub(r"(innen|in)$", "", w) if len(w) > 5 else w  # Richterin -> Richter
        w = re.sub(r"(es|en|e|s|n)$", "", w) if len(w) > 4 else w
        out.append(w)
    return out


def norm(s):
    return " ".join(sorted(set(tokens(s))))


def sim(a, b):
    return SequenceMatcher(None, norm(a), norm(b)).ratio()


def best_perm(off, theirs):
    """Return (score, perm) where perm[i] = index in theirs for official answer i."""
    best = (-1, None)
    for p in permutations(range(4)):
        sc = min(sim(off[i], theirs[p[i]]) for i in range(4))
        if sc > best[0]:
            best = (sc, p)
    return best


# Reviewed by hand: the dataset differs from the official answer set here.
# num -> (dataset num, official solution index, official answer indices whose dataset translation is wrong)
FORCE = {"14": ("81", 1, [1]), "220": ("66", 3, [3]), "MV-9": ("MV-8", 3, [0]), "MV-10": ("MV-9", 1, [2])}


def main(src, out):
    cat = json.load(open(src + "/bamf-catalogue.json", encoding="utf-8"))["questions"]
    ds = json.load(open(src + "/question.json", encoding="utf-8"))
    result, problems = {}, []
    for x in cat:
        is_img = x["answers"] == ["Bild 1", "Bild 2", "Bild 3", "Bild 4"]
        cands = [y for y in ds if (x["part"] == "general") == ("-" not in y["num"])
                 and (x["part"] == "general" or y["num"].split("-")[0] == x["stateCode"])]
        scored = []
        for y in cands:
            qs = sim(x["question"], y["question"])
            if is_img:
                scored.append((qs, qs, (0, 1, 2, 3), y))
                continue
            if qs < 0.55:
                continue
            ps, perm = best_perm(x["answers"], [y[k] for k in "abcd"])
            scored.append((qs * 0.4 + ps * 0.6, ps, perm, y))
        scored.sort(key=lambda t: -t[0])
        if x["num"] in FORCE:
            dnum, sol, bad = FORCE[x["num"]]
            y = next(d for d in ds if d["num"] == dnum)
            _, perm = best_perm(x["answers"], [y[k] for k in "abcd"])
            tr = {lang: {"q": t["question"], "a": [None if i in bad else t["abcd"[perm[i]]] for i in range(4)]}
                  for lang, t in y["translation"].items()}
            result[x["num"]] = {"c": sol, "score": 0, "dsNum": dnum, "dsImage": y.get("image"), "tr": tr, "forced": True}
            continue
        if not scored or scored[0][1] < 0.8 or (len(scored) > 1 and scored[1][0] > scored[0][0] - 0.02 and scored[1][3]["solution"] != scored[0][3]["solution"]):
            problems.append((x["num"], x["question"], [(round(s[0], 2), s[3]["num"], s[3]["question"]) for s in scored[:3]]))
            continue
        score, ps, perm, y = scored[0]
        inv = {perm[i]: i for i in range(4)}
        sol = inv["abcd".index(y["solution"])]
        tr = {}
        for lang, t in y["translation"].items():
            tr[lang] = {"q": t["question"], "a": [t["abcd"[perm[i]]] for i in range(4)]}
        result[x["num"]] = {"c": sol, "score": round(score, 3), "dsNum": y["num"],
                            "dsImage": y.get("image"), "tr": tr}
    json.dump({"matched": result, "problems": problems}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("matched", len(result), "problems", len(problems))
    for p in problems:
        print(p)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1], sys.argv[2])
