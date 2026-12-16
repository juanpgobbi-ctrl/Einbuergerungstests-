# Einbürgerungstest Trainer

Study app for the German citizenship test: all 460 official questions (300 general + 10 per Bundesland), 21 languages, progress stored only on the device. Not an official app.

## Structure
- `index.html`, `css/app.css`, `js/` — the app (no build step, no external requests; strict CSP)
- `data/questions.json` — official German questions (BAMF catalogue, Stand 07.05.2025) with solutions and explanations
- `data/i18n/<lang>.json` — translations of questions/answers and the "More info" tips per language
- `data/ui/<lang>.json` — interface strings (en and de are built into `js/langs.js`)
- `legal.html` — Impressum, privacy policy, licences
- `tools/` — data pipeline (`match_dataset.py` → `build_data.py` → `merge_translations.py`)

## Learning rules
- A question is learned after 3 correct answers; wrong answers change nothing.
- Rounds: every question needing 3 correct answers is asked once before any needing 2, then 1. Wrong ones come back in the same round after the others.
- "My mistakes" keeps every question ever answered wrong.
- Progress counts each correct answer (1/3 of a question).

## Run / test
    python -m http.server 8080
    node --test tests/logic.test.js
