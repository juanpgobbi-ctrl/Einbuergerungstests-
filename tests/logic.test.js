const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../js/logic.js");

function seq(values) { let i = 0; return () => values[i++ % values.length]; }
const rand0 = () => 0;
function mkQuestions() {
  const qs = [];
  for (let n = 1; n <= 300; n++) qs.push({ id: "G" + n });
  for (const s of L.STATES) for (let n = 1; n <= 10; n++) qs.push({ id: s + "-" + n, s });
  return qs;
}
const ALL = mkQuestions();
const IDS = new Set(ALL.map(q => q.id));

test("active questions are 300 general plus 10 of the chosen state", () => {
  const act = L.activeQuestions(ALL, "BY");
  assert.equal(act.length, 310);
  assert.ok(act.some(q => q.id === "BY-1"));
  assert.ok(!act.some(q => q.id === "BE-1"));
});

test("wrong answers do not change the number of correct answers needed", () => {
  const s = L.blank();
  L.applyAnswer(s, "G1", false, 1);
  L.applyAnswer(s, "G1", false, 2);
  assert.equal(L.needOf(s, "G1"), 3);
  L.applyAnswer(s, "G1", true, 3);
  assert.equal(L.needOf(s, "G1"), 2);
  assert.deepEqual(s.stats, { answered: 3, correct: 1 });
});

test("a question is learned after exactly 3 correct answers", () => {
  const s = L.blank();
  for (let i = 0; i < 3; i++) L.applyAnswer(s, "G1", true, i);
  assert.equal(L.needOf(s, "G1"), 0);
  L.applyAnswer(s, "G1", true, 9);
  assert.equal(L.needOf(s, "G1"), 0);
});

test("round 1 shows every 3-star question once before any 2-star question", () => {
  const qs = ALL.slice(0, 5);
  const s = L.blank();
  const shown = [];
  for (let i = 0; i < 5; i++) {
    const q = L.pick(s, qs, "learn", shown, Math.random);
    L.markShown(s, "learn", q.id);
    shown.push(q.id);
    L.applyAnswer(s, q.id, true, i);
  }
  assert.equal(new Set(shown).size, 5, "all five asked once");
  assert.equal(L.roundInfo(s, qs, "learn").round, 2);
});

test("a question answered wrong stays in round 1 and returns after the others", () => {
  const qs = ALL.slice(0, 4);
  const s = L.blank();
  const order = [];
  const first = L.pick(s, qs, "learn", [], rand0);
  L.markShown(s, "learn", first.id); order.push(first.id);
  L.applyAnswer(s, first.id, false, 1);           // wrong: still needs 3
  for (let i = 0; i < 3; i++) {
    const q = L.pick(s, qs, "learn", order, rand0);
    assert.notEqual(q.id, first.id, "wrong question waits until the pass is over");
    L.markShown(s, "learn", q.id); order.push(q.id);
    L.applyAnswer(s, q.id, true, 2);
  }
  const again = L.pick(s, qs, "learn", order, rand0);
  assert.equal(again.id, first.id, "it comes back, still in round 1");
  assert.equal(L.roundInfo(s, qs, "learn").round, 1);
});

test("progress counts partial stars: one correct answer for all = one third", () => {
  const qs = L.activeQuestions(ALL, "BE");
  const s = L.blank();
  for (const q of qs) L.applyAnswer(s, q.id, true, 1);
  const p = L.progress(s, qs);
  assert.ok(Math.abs(p.pct - 1 / 3) < 1e-9);
  assert.equal(p.learned, 0);
});

test("the mistakes pool keeps questions that were wrong once, even after they are learned", () => {
  const s = L.blank();
  L.applyAnswer(s, "G7", false, 1);
  for (let i = 0; i < 3; i++) L.applyAnswer(s, "G7", true, 2);
  const pool = L.pool(s, ALL, "errors");
  assert.deepEqual(pool.map(q => q.id), ["G7"]);
  assert.equal(L.pick(s, ALL, "errors", [], rand0).id, "G7");
});

test("mock test has 30 general and 3 state questions of the chosen state", () => {
  const ids = L.mockTest(ALL, "HH", Math.random);
  assert.equal(ids.length, 33);
  assert.equal(ids.filter(id => id.startsWith("HH-")).length, 3);
  assert.equal(ids.filter(id => id.startsWith("G")).length, 30);
});

test("v1 progress migrates: penalties removed, Berlin ids renamed", () => {
  const v1 = { v: 1, updatedAt: 5, q: { G1: { need: 5, ok: 3, bad: 1 }, G2: { need: 4, ok: 1, bad: 1 }, B3: { need: 3, ok: 0, bad: 2 } }, settings: { lang: "es", mode: "dark" } };
  const s = L.sanitize(v1, IDS);
  assert.equal(s.q.G1.need, 0);
  assert.equal(s.q.G2.need, 2);
  assert.equal(s.q["BE-3"].bad, 2);
  assert.equal(s.settings.stateHint, "BE");
  assert.equal(s.settings.lang, "es");
});

test("sanitize drops unknown ids, prototype keys and bad numbers", () => {
  const evil = JSON.parse('{"v":2,"q":{"__proto__":{"need":0},"G1":{"need":"x","ok":-4,"bad":1e12},"nope":{"need":0,"ok":1,"bad":0}},"settings":{"lang":"<img>","state":"XX","mode":"evil"}}');
  const s = L.sanitize(evil, IDS);
  assert.deepEqual(Object.keys(s.q), ["G1"]);
  assert.deepEqual(s.q.G1, { need: 3, ok: 0, bad: 0 });
  assert.deepEqual(s.settings, {});
  assert.equal(({}).need, undefined);
  assert.equal(L.sanitize(null, IDS), null);
  assert.equal(L.sanitize({ q: [] }, IDS), null);
});

test("my mistakes cycles through every missed question, learned or not, once per pass", () => {
  const s = L.blank();
  const ids = ["G1", "G2", "G3", "G4", "G5"];
  for (const id of ids) L.applyAnswer(s, id, false, 1);
  for (const id of ids.slice(0, 4)) for (let i = 0; i < 3; i++) L.applyAnswer(s, id, true, 2); // G1–G4 learned, G5 still needs 3
  const shown = [];
  for (let i = 0; i < 5; i++) {
    const q = L.pick(s, ALL, "errors", shown, rand0);
    shown.push(q.id);
    L.markShown(s, "errors", q.id);
  }
  assert.deepEqual([...shown].sort(), ids);
});
