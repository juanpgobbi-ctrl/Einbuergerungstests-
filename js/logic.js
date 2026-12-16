/* Pure learning logic: no DOM, no storage. Loaded by the app and by the tests. */
(function (root) {
  "use strict";

  const NEED0 = 3;                // correct answers needed to learn a question
  const STORE_KEY = "ebt-progress-v2";
  const LEGACY_KEY = "ebt-progress-v1";
  const MAX_COUNT = 1e6;
  const STATES = ["BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH"];
  const MODES = ["learn", "errors"];

  function blank() {
    return { v: 2, updatedAt: 0, q: {}, settings: {}, stats: { answered: 0, correct: 0 }, day: null, rounds: {} };
  }

  function needOf(state, id) {
    const r = state.q[id];
    return r ? r.need : NEED0;
  }

  function rec(state, id) {
    if (!Object.prototype.hasOwnProperty.call(state.q, id)) state.q[id] = { need: NEED0, ok: 0, bad: 0 };
    return state.q[id];
  }

  /** Correct answers count down `need`; wrong answers are only recorded. */
  function applyAnswer(state, id, correct, now) {
    const r = rec(state, id);
    if (correct) { r.ok++; r.need = Math.max(0, r.need - 1); }
    else { r.bad++; r.lastBad = now; }
    state.stats.answered++;
    if (correct) state.stats.correct++;
    state.updatedAt = now;
  }

  /** The questions of the test for one federal state: 300 general + 10 of the state. */
  function activeQuestions(all, stateCode) {
    return all.filter(q => !q.s || q.s === stateCode);
  }

  function pool(state, questions, mode) {
    if (mode === "errors") return questions.filter(q => state.q[q.id] && state.q[q.id].bad > 0);
    return questions.filter(q => needOf(state, q.id) > 0);
  }

  /** Current round tier: the highest number of correct answers still needed (3, 2 or 1). */
  function tierOf(state, list) {
    let t = -1;
    for (const q of list) t = Math.max(t, needOf(state, q.id));
    return t;
  }

  function roundInfo(state, questions, mode) {
    const list = pool(state, questions, mode);
    if (!list.length) return null;
    const tier = tierOf(state, list);
    const left = list.filter(q => needOf(state, q.id) === tier).length;
    return { tier, round: NEED0 - tier + 1, left };
  }

  /**
   * Rounds: every question still needing 3 correct answers is asked once before
   * any question needing 2, then 1. Inside a round each question is shown once
   * per pass; questions answered wrong stay in the round and come back in the
   * next pass, after all the others.
   */
  function pick(state, questions, mode, recent, rand) {
    const list = pool(state, questions, mode);
    if (!list.length) return null;
    // "My mistakes" reviews every question ever missed, learned or not: no tiers there.
    const isErr = mode === "errors";
    const tier = isErr ? 0 : tierOf(state, list);
    const inTier = isErr ? list : list.filter(q => needOf(state, q.id) === tier);
    const key = mode === "errors" ? "errors" : "learn";
    let r = state.rounds[key];
    if (!r || r.tier !== tier) r = state.rounds[key] = { tier, seen: [] };
    const seen = new Set(r.seen);
    let cand = inTier.filter(q => !seen.has(q.id));
    if (!cand.length) { r.seen = []; cand = inTier; }
    const avoid = new Set(recent.slice(-Math.min(6, cand.length - 1)));
    const fresh = cand.filter(q => !avoid.has(q.id));
    const src = fresh.length ? fresh : cand;
    return src[Math.floor(rand() * src.length)];
  }

  function markShown(state, mode, id) {
    const r = state.rounds[mode === "errors" ? "errors" : "learn"];
    if (r && !r.seen.includes(id)) r.seen.push(id);
  }

  /** Progress counts every correct answer on the way: 1 of 3 stars = one third of a question. */
  function progress(state, questions) {
    if (!questions.length) return { pct: 0, learned: 0, stars: 0 };
    let stars = 0, learned = 0;
    for (const q of questions) {
      const need = needOf(state, q.id);
      stars += NEED0 - need;
      if (need === 0) learned++;
    }
    return { pct: stars / (NEED0 * questions.length), learned, stars };
  }

  function shuffled(n, rand) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function mockTest(all, stateCode, rand) {
    const g = all.filter(q => !q.s), b = all.filter(q => q.s === stateCode);
    const chosen = [...shuffled(g.length, rand).slice(0, 30).map(i => g[i]), ...shuffled(b.length, rand).slice(0, 3).map(i => b[i])];
    return shuffled(chosen.length, rand).map(i => chosen[i].id);
  }

  /* ---------- validation and migration of stored / imported progress ---------- */

  function isCount(n) { return Number.isInteger(n) && n >= 0 && n <= MAX_COUNT; }

  function legacyId(id) {
    const m = /^B(\d{1,2})$/.exec(id);
    return m ? "BE-" + m[1] : id;
  }

  /**
   * Build a clean state from untrusted data (localStorage or an imported file).
   * Only known question ids and well-formed numbers survive. v1 data (old penalty
   * system) is converted: a question is learned after 3 correct answers.
   */
  function sanitize(raw, validIds) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    if (!raw.q || typeof raw.q !== "object" || Array.isArray(raw.q)) return null;
    const v1 = raw.v !== 2;
    const out = blank();
    for (const key of Object.keys(raw.q)) {
      const id = v1 ? legacyId(key) : key;
      if (!validIds.has(id)) continue;
      const r = raw.q[key];
      if (!r || typeof r !== "object") continue;
      const ok = isCount(r.ok) ? r.ok : 0, bad = isCount(r.bad) ? r.bad : 0;
      let need = v1 ? Math.max(0, NEED0 - ok) : (Number.isInteger(r.need) && r.need >= 0 && r.need <= NEED0 ? r.need : NEED0);
      const clean = { need, ok, bad };
      if (isCount(r.lastBad) || (Number.isFinite(r.lastBad) && r.lastBad > 0)) clean.lastBad = Math.floor(r.lastBad);
      out.q[id] = clean;
    }
    const s = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
    out.settings = {};
    if (typeof s.lang === "string" && /^[a-z]{2}$/.test(s.lang)) out.settings.lang = s.lang;
    if (s.mode === "dark" || s.mode === "light") out.settings.mode = s.mode;
    if (typeof s.shuffle === "boolean") out.settings.shuffle = s.shuffle;
    if (typeof s.state === "string" && STATES.includes(s.state)) out.settings.state = s.state;
    if (v1 && !out.settings.state && Object.keys(raw.q).some(k => /^B\d/.test(k))) out.settings.stateHint = "BE";
    const st = raw.stats || {};
    if (isCount(st.answered) && isCount(st.correct) && st.correct <= st.answered) out.stats = { answered: st.answered, correct: st.correct };
    else {
      let a = 0, c = 0;
      for (const r of Object.values(out.q)) { a += r.ok + r.bad; c += r.ok; }
      out.stats = { answered: a, correct: c };
    }
    const d = raw.day;
    if (d && typeof d.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.d) && isCount(d.ok) && isCount(d.n)) out.day = { d: d.d, ok: d.ok, n: d.n };
    if (!v1 && raw.rounds && typeof raw.rounds === "object") {
      for (const m of MODES) {
        const r = raw.rounds[m];
        if (r && Number.isInteger(r.tier) && Array.isArray(r.seen)) {
          out.rounds[m] = { tier: r.tier, seen: r.seen.filter(id => typeof id === "string" && validIds.has(id)).slice(0, 500) };
        }
      }
    }
    out.updatedAt = Number.isFinite(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : 0;
    return out;
  }

  const api = { NEED0, STORE_KEY, LEGACY_KEY, STATES, blank, needOf, applyAnswer, activeQuestions, pool, tierOf, roundInfo, pick, markShown, progress, shuffled, mockTest, sanitize };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.EBTLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
