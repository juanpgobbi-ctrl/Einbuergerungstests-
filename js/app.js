/* Einbürgerungstest trainer: UI layer. Logic lives in logic.js, languages in langs.js. */
(function () {
  "use strict";
  const L = window.EBTLogic, G = window.EBTLangs;
  const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
  const IMG_BILD = ["Bild 1", "Bild 2", "Bild 3", "Bild 4"];

  let ALL = [], byId = {}, validIds = new Set();
  let state = null, ui = G.UI.en, tr = {}, trLang = null;
  let mode = "learn", view = "q", cur = null, order = [0, 1, 2, 3], picked = null;
  let recent = [], streak = 0, test = null, result = null;
  let infoOpen = false, showTr = false, resetAsk = false, animateNext = true, warnKey = null, canStore = true;
  let onbLang = null, onbState = null;

  const $ = id => document.getElementById(id);
  const S = () => state.settings;
  const active = () => L.activeQuestions(ALL, S().state);

  /* ---------- text helpers ---------- */
  function t(k, v) {
    let s = (ui && ui[k]) || G.UI.en[k] || k;
    if (v) for (const x in v) s = s.split("{" + x + "}").join(String(v[x]));
    return s;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const isRtl = lang => G.RTL.includes(lang);
  const dirAttr = lang => (isRtl(lang) ? ' dir="rtl"' : ' dir="ltr"');
  function label(q) { return q.s ? G.STATE_NAMES[q.s] + " " + q.n : "Aufgabe " + q.n; }

  let toastT = null;
  function toast(s) { const el = $("toast"); el.textContent = s; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1800); }
  function setWarn(k) { warnKey = k; const w = $("warn"); w.hidden = !k; if (k) w.textContent = t(k); }

  /* ---------- persistence (device only) ---------- */
  function loadLocal() {
    try {
      const raw = localStorage.getItem(L.STORE_KEY) || localStorage.getItem(L.LEGACY_KEY);
      return raw ? L.sanitize(JSON.parse(raw), validIds) : null;
    } catch (e) { return null; }
  }
  function persist() {
    if (!canStore) return;
    try { localStorage.setItem(L.STORE_KEY, JSON.stringify(state)); }
    catch (e) { canStore = false; setWarn("noStore"); }
  }
  function today() {
    const d = new Date().toLocaleDateString("sv");
    if (!state.day || state.day.d !== d) state.day = { d, ok: 0, n: 0 };
    return state.day;
  }

  /* ---------- languages ---------- */
  async function fetchJson(url) {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(url + " " + r.status);
    return r.json();
  }
  function cleanStrings(obj) {
    const out = {};
    if (obj && typeof obj === "object") for (const k of Object.keys(G.UI.en)) if (typeof obj[k] === "string") out[k] = obj[k];
    return out;
  }
  async function loadLanguage(lang) {
    ui = G.UI[lang] || G.UI.en;
    tr = {}; trLang = lang;
    if (!G.UI[lang]) {
      try { ui = Object.assign({}, G.UI.en, cleanStrings(await fetchJson("data/ui/" + lang + ".json"))); } catch (e) { ui = G.UI.en; }
    }
    if (lang !== "de") {
      try { const d = await fetchJson("data/i18n/" + lang + ".json"); if (trLang === lang && d && typeof d === "object") tr = d; } catch (e) { tr = {}; }
    }
  }
  function trOf(q) {
    const r = Object.prototype.hasOwnProperty.call(tr, q.id) ? tr[q.id] : null;
    if (!r) return null;
    const a = Array.isArray(r.a) && r.a.length === 4 && r.a.every(x => typeof x === "string" && x) ? r.a : null;
    return { q: typeof r.q === "string" ? r.q : null, a, x: typeof r.x === "string" ? r.x : null, i: typeof r.i === "string" ? r.i : null };
  }

  /* ---------- chrome ---------- */
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h9M8.5 3v2M11 5c-1 4-4 7-7 8.5M6.5 9c1.2 2 3 3.6 5 4.5"/><path d="M13 21l4-9 4 9M14.4 18h5.2"/></svg>';

  function fillSelect(sel, items, value) {
    sel.textContent = "";
    for (const it of items) {
      const o = document.createElement("option");
      o.value = it.code; o.textContent = it.name; if (it.code === value) o.selected = true;
      sel.appendChild(o);
    }
  }
  function applyChrome() {
    const s = S(), dark = s.mode === "dark";
    document.documentElement.setAttribute("data-mode", dark ? "dark" : "light");
    document.documentElement.lang = s.lang;
    $("mode").innerHTML = dark ? SUN : MOON;
    $("mode").setAttribute("aria-label", t(dark ? "light" : "dark")); $("mode").title = t(dark ? "light" : "dark");
    fillSelect($("lang"), G.LANGS, s.lang);
    $("lang").setAttribute("aria-label", t("language"));
    fillSelect($("opt-state"), L.STATES.map(c => ({ code: c, name: G.STATE_NAMES[c] })), s.state);
    document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
    $("opt-shuffle").checked = s.shuffle;
    if (warnKey) setWarn(warnKey);
    renderReset();
  }
  function renderReset() {
    const a = $("reset-area");
    if (resetAsk) {
      a.innerHTML = `<span>${esc(t("resetQ"))}</span><button class="btn danger" id="reset-yes">${esc(t("resetYes"))}</button><button class="btn ghost" id="reset-no">${esc(t("cancel"))}</button>`;
      $("reset-no").onclick = () => { resetAsk = false; renderReset(); };
      $("reset-yes").onclick = () => {
        const keep = S(); state = L.blank(); state.settings = keep; state.updatedAt = Date.now();
        recent = []; streak = 0; resetAsk = false; persist(); renderReset(); setMode("learn"); renderStats();
      };
    } else {
      a.innerHTML = `<button class="btn danger" id="reset">${esc(t("reset"))}</button>`;
      $("reset").onclick = () => { resetAsk = true; renderReset(); };
    }
  }

  function renderStats() {
    const qs = active(), p = L.progress(state, qs), d = today();
    $("s-done").textContent = p.learned; $("s-of").textContent = "/" + qs.length;
    $("s-today").textContent = d.ok + "/" + d.n;
    $("s-total").textContent = state.stats.answered;
    const pct100 = p.pct * 100;
    $("ringpct").textContent = (pct100 > 0 && pct100 < 10 ? pct100.toFixed(1) : Math.round(pct100)) + "%";
    $("ringval").style.strokeDashoffset = (213.6 * (1 - p.pct)).toFixed(1);
    const ri = L.roundInfo(state, qs, "learn");
    $("round").innerHTML = ri ? `<b>${esc(t("round", { r: ri.round }))}</b><span>${esc(t("roundLeft", { n: ri.left }))}</span>` : "";
    $("statechip").textContent = G.STATE_NAMES[S().state] || "";
    $("cnt-learn").textContent = L.pool(state, qs, "learn").length;
    $("cnt-errors").textContent = L.pool(state, qs, "errors").length;
    const rows = qs.filter(q => state.q[q.id] && state.q[q.id].bad > 0)
      .sort((a, b) => state.q[b.id].bad - state.q[a.id].bad || L.needOf(state, b.id) - L.needOf(state, a.id)).slice(0, 40);
    $("errtbody").innerHTML = rows.length
      ? rows.map(q => `<tr><td class="n">${esc(label(q))}</td><td>${esc(q.q)}<br><span class="hint">✔ ${esc(q.a[q.c])}</span></td><td class="n">${state.q[q.id].bad}</td></tr>`).join("")
      : `<tr><td colspan="3" class="hint">${esc(t("none"))}</td></tr>`;
  }

  /* ---------- info popover ---------- */
  function infoPop(txt) {
    const paras = [], items = [];
    for (const l of txt.split("\n")) { if (l.startsWith("• ")) items.push(l.slice(2)); else if (l.trim()) paras.push(l); }
    const d = dirAttr(S().lang);
    return `<div class="pop" id="pop" role="dialog" aria-label="${esc(t("info"))}"${d}>
      <div class="pop-h"><span>${esc(t("info"))}</span><button class="pop-x" id="pop-x" aria-label="${esc(t("close"))}">×</button></div>
      ${paras.map(p => `<p>${esc(p)}</p>`).join("")}
      ${items.length ? `<ul>${items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <small>${esc(t("unofficial"))}</small></div>`;
  }
  document.addEventListener("click", e => { if (infoOpen && !e.target.closest(".pop,.info-btn")) { infoOpen = false; render(); } });

  /* ---------- rendering ---------- */
  function renderOnboarding() {
    const card = $("card");
    card.innerHTML = `<div class="onb">
      <h1>${esc(t("welcome"))}</h1>
      <div><h2>${esc(t("chooseLang"))}</h2><div class="grid" id="onb-langs">${G.LANGS.map(l => `<button class="pickb" data-lang="${esc(l.code)}" aria-pressed="${l.code === onbLang}"${dirAttr(l.code)}>${esc(l.name)}</button>`).join("")}</div></div>
      <div><h2>${esc(t("chooseState"))}</h2><p class="note">${esc(t("stateH"))}</p></div>
      <div class="grid" id="onb-states">${L.STATES.map(c => `<button class="pickb" data-state="${c}" aria-pressed="${c === onbState}">${esc(G.STATE_NAMES[c])}</button>`).join("")}</div>
      <p class="note">${esc(t("rule"))}</p>
      <p class="note">${esc(t("disclaimer"))}</p>
      <div class="foot"><button class="btn" id="onb-go" ${onbState ? "" : "disabled"}>${esc(t("start"))}</button></div></div>`;
    card.querySelectorAll("[data-lang]").forEach(b => b.onclick = async () => {
      onbLang = b.dataset.lang; S().lang = onbLang; await loadLanguage(onbLang); applyChrome(); renderOnboarding();
    });
    card.querySelectorAll("[data-state]").forEach(b => b.onclick = () => { onbState = b.dataset.state; renderOnboarding(); });
    $("onb-go").onclick = () => {
      if (!onbState) return;
      S().state = onbState; delete S().stateHint; persist();
      document.body.classList.remove("onboarding"); applyChrome(); renderStats(); setMode("learn");
    };
  }

  function answersHtml(q, trq, done) {
    const isImg = q.a.join() === IMG_BILD.join();
    return order.map((ai, k) => {
      const cls = !done ? "" : ai === q.c ? "right" : ai === picked ? "wrong" : "dim";
      const line = showTr && trq && trq.a && !isImg ? `<span class="tr"${dirAttr(S().lang)}>${esc(trq.a[ai])}</span>` : "";
      return `<li><button class="ans ${cls}" data-ai="${ai}" id="ans-${k}" ${done ? "disabled" : ""}><span class="k">${k + 1}</span><span lang="de">${esc(q.a[ai])}${line}</span></button></li>`;
    }).join("");
  }

  function renderQuestion() {
    const card = $("card"), q = cur, lang = S().lang, done = picked !== null, ok = done && picked === q.c;
    const need = L.needOf(state, q.id), last = test && test.i === 32, trq = lang !== "de" ? trOf(q) : null;
    const tip = trq && trq.i;
    const trAvailable = !!(trq && trq.q);
    const trBtn = lang === "de" ? "" : `<button class="trbtn" id="trbtn" aria-pressed="${showTr}" ${trAvailable ? "" : "disabled"} title="${esc(trAvailable ? "" : t("trMissing"))}">${GLOBE}${esc(t(showTr ? "hideTr" : "translate"))}</button>`;
    const dots = `<span class="dots" title="${esc(t("toGo", { n: need }))}">${"<i></i>".repeat(need)}<span>${need}</span></span>`;
    card.innerHTML = `
      <div class="meta">${test ? `<span class="chip">${esc(t("mockN", { i: test.i + 1 }))}</span>` : ""}<span class="chip ${q.s ? "land" : ""}">${esc(label(q))}</span>${dots}</div>
      <p class="qtext" lang="de">${esc(q.q)}</p>
      ${showTr && trq && trq.q ? `<span class="tr"${dirAttr(lang)}>${esc(trq.q)}</span>` : ""}
      ${trBtn ? `<div>${trBtn}</div>` : ""}
      ${q.img ? `<div class="fig"><img src="${esc(q.img)}" alt="${esc(label(q))}" width="600" height="600" loading="eager">${q.credit ? `<span class="credit">${esc(q.credit)}</span>` : ""}</div>` : ""}
      <ol class="answers">${answersHtml(q, trq, done)}</ol>
      ${done ? `<div class="fb ${ok ? "ok" : "bad"}"><div class="fbh"><strong>${esc(t(ok ? (need === 0 ? "mastered1" : "correct") : "wrong"))}</strong>${tip ? `<button class="info-btn" id="info" aria-expanded="${infoOpen}" aria-controls="pop"><i>i</i>${esc(t("info"))}</button>` : ""}</div>
        ${q.x ? `<span lang="de">${esc(q.x)}</span>` : ""}${showTr && trq && trq.x ? `<span class="tr"${dirAttr(lang)}>${esc(trq.x)}</span>` : ""}
        ${infoOpen && tip ? infoPop(tip) : ""}</div>
      <div class="foot"><button class="btn" id="next">${esc(t(last ? "seeResult" : "next"))}</button></div>` : ""}`;
    if ($("trbtn") && trAvailable) $("trbtn").onclick = () => { showTr = !showTr; render(); };
    if (!done) card.querySelectorAll(".ans").forEach(b => b.onclick = () => answer(+b.dataset.ai));
    else {
      $("next").onclick = next;
      if ($("info")) $("info").onclick = e => { e.stopPropagation(); infoOpen = !infoOpen; render(); };
      if (infoOpen && $("pop-x")) { $("pop-x").onclick = () => { infoOpen = false; render(); }; $("pop-x").focus({ preventScroll: true }); }
      else $("next").focus({ preventScroll: true });
    }
  }

  function render() {
    const card = $("card");
    if (view === "onboarding") renderOnboarding();
    else if (view === "empty") {
      card.innerHTML = mode === "errors"
        ? `<div class="empty"><p class="result">${esc(t("noMist"))}</p><p class="hint">${esc(t("noMistH"))}</p><button class="btn" id="go">${esc(t("goPractice"))}</button></div>`
        : `<div class="empty"><p class="result">${esc(t("allDone", { n: active().length }))}</p><p class="hint">${esc(t("allDoneH"))}</p><button class="btn" id="go">${esc(t("mock"))}</button></div>`;
      $("go").onclick = () => setMode(mode === "errors" ? "learn" : "test");
    } else if (view === "result") {
      const r = result, pass = r.ok >= 17, wrong = r.log.filter(l => !l.ok).map(l => byId[l.id]);
      card.innerHTML = `<div class="empty"><p class="result ${pass ? "pass" : "fail"}">${r.ok} / 33</p><p>${esc(t(pass ? "passed" : "failed"))} · <span class="hint">${esc(t("min17"))}</span></p>
        ${wrong.length ? `<div class="tbl wide-left"><table><thead><tr><th>${esc(t("no"))}</th><th>${esc(t("missed"))}</th></tr></thead><tbody>${wrong.map(q => `<tr><td class="n">${esc(label(q))}</td><td>${esc(q.q)}<br><span class="hint">✔ ${esc(q.a[q.c])}</span></td></tr>`).join("")}</tbody></table></div>` : ""}
        <div class="actions center"><button class="btn" id="again">${esc(t("again"))}</button><button class="btn ghost" id="back">${esc(t("back"))}</button></div></div>`;
      $("again").onclick = () => setMode("test"); $("back").onclick = () => setMode("learn");
    } else renderQuestion();
    if (animateNext) { card.classList.remove("enter"); void card.offsetWidth; card.classList.add("enter"); }
    animateNext = false;
  }

  /* ---------- flow ---------- */
  function showQuestion(q) {
    infoOpen = false; showTr = false; cur = q; picked = null;
    order = S().shuffle ? L.shuffled(4, Math.random) : [0, 1, 2, 3];
    if (q && q.img) order = [0, 1, 2, 3]; // answers refer to labels in the picture
    view = q ? "q" : "empty"; animateNext = true; render();
  }
  function nextQuestion() {
    const q = L.pick(state, active(), mode, recent, Math.random);
    if (q) { L.markShown(state, mode, q.id); persist(); }
    showQuestion(q);
  }
  function answer(ai) {
    if (picked !== null || !cur) return;
    const q = cur, ok = ai === q.c; picked = ai;
    L.applyAnswer(state, q.id, ok, Date.now());
    const d = today(); d.n++; if (ok) d.ok++;
    streak = ok ? streak + 1 : 0;
    if (test) { test.ok += ok ? 1 : 0; test.log.push({ id: q.id, ok }); }
    recent.push(q.id); if (recent.length > 20) recent.shift();
    render(); persist(); renderStats();
    if (ok && streak > 0 && streak % 10 === 0) toast(t("streak", { n: streak }));
  }
  function next() {
    if (test) {
      test.i++;
      if (test.i >= 33) { result = test; test = null; cur = null; view = "result"; animateNext = true; render(); return; }
      showQuestion(byId[test.ids[test.i]]);
    } else nextQuestion();
    const top = $("card").getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 12, behavior: "instant" });
  }
  function setMode(m) {
    mode = m; test = null;
    ["learn", "errors", "test"].forEach(k => $("tab-" + k).setAttribute("aria-pressed", String(k === m)));
    if (m === "test") {
      test = { ids: L.mockTest(ALL, S().state, Math.random), i: 0, ok: 0, log: [] };
      showQuestion(byId[test.ids[0]]);
    } else nextQuestion();
  }

  /* ---------- events ---------- */
  function bind() {
    $("tab-learn").onclick = () => setMode("learn");
    $("tab-errors").onclick = () => setMode("errors");
    $("tab-test").onclick = () => setMode("test");
    $("mode").onclick = () => { S().mode = S().mode === "dark" ? "light" : "dark"; persist(); applyChrome(); };
    $("lang").onchange = async e => {
      const v = e.target.value; if (!G.LANGS.some(l => l.code === v)) return;
      S().lang = v; persist(); await loadLanguage(v); applyChrome(); renderStats(); render();
    };
    $("opt-state").onchange = e => {
      const v = e.target.value; if (!L.STATES.includes(v)) return;
      S().state = v; persist(); applyChrome(); renderStats(); setMode("learn"); toast(t("stateChanged"));
    };
    $("opt-shuffle").onchange = e => { S().shuffle = e.target.checked; persist(); };
    $("exp").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: "application/json" }));
      a.download = "einbuergerungstest-progress-" + new Date().toISOString().slice(0, 10) + ".json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast(t("exported"));
    };
    $("imp").onchange = async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        if (f.size > MAX_IMPORT_BYTES) throw new Error("too big");
        const s = L.sanitize(JSON.parse(await f.text()), validIds);
        if (!s) throw new Error("bad");
        s.settings = Object.assign({}, S(), s.settings, { lang: S().lang, state: s.settings.state || S().state });
        state = s; persist(); await loadLanguage(S().lang); applyChrome(); renderStats(); setMode("learn"); toast(t("imported"));
      } catch (err) { toast(t("badFile")); }
    };
    document.addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (infoOpen && e.key === "Escape") { infoOpen = false; render(); return; }
      if (view !== "q") return;
      if ((e.key === "t" || e.key === "T") && $("trbtn") && !$("trbtn").disabled) { $("trbtn").click(); return; }
      if (picked !== null && (e.key === "i" || e.key === "I") && $("info")) { $("info").click(); return; }
      if (picked === null && /^[1-4]$/.test(e.key)) { const b = $("ans-" + (+e.key - 1)); if (b) b.click(); }
      else if (picked !== null && e.key === "Enter" && $("next")) { e.preventDefault(); $("next").click(); }
    });
  }

  /* ---------- boot ---------- */
  function ensureSettings() {
    const nav = (navigator.language || "en").slice(0, 2);
    const known = G.LANGS.some(l => l.code === nav) ? nav : "en";
    state.settings = Object.assign({ shuffle: true, lang: known, mode: "light" }, state.settings || {});
    if (!G.LANGS.some(l => l.code === state.settings.lang)) state.settings.lang = "en";
  }
  async function start() {
    try {
      ALL = await fetchJson("data/questions.json");
      ALL.forEach(q => { byId[q.id] = q; validIds.add(q.id); });
    } catch (e) { $("card").innerHTML = `<div class="empty"><p class="hint">Error: data</p></div>`; return; }
    try { localStorage.setItem("ebt-probe", "1"); canStore = localStorage.getItem("ebt-probe") === "1"; localStorage.removeItem("ebt-probe"); } catch (e) { canStore = false; }
    if (!canStore) setWarn("noStore");
    state = loadLocal() || L.blank(); ensureSettings();
    await loadLanguage(S().lang);
    bind(); applyChrome();
    if (!S().state) {
      onbLang = S().lang; onbState = S().stateHint || null;
      document.body.classList.add("onboarding"); view = "onboarding"; render(); return;
    }
    persist(); renderStats(); setMode("learn");
  }
  start();
})();
