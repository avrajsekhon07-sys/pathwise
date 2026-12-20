import { CAREERS, CAREER_BY_ID, FAMILIES, STREAMS, SOURCES, DATA_STATUS, RIASEC, RIASEC_NAMES, STEPS } from "./data.js";
import { buildGraph, bestPath, reachableCareers } from "./graph.js";
import { QUIZ, recommend, scoreCareer, planB, interestVector, studentStreams, WEIGHTS, FACTOR_LABELS, fmt } from "./recommend.js";

const graph = buildGraph();
const app = document.getElementById("app");
document.getElementById("data-status").textContent = DATA_STATUS;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lakh = ([lo, hi]) => (hi === 0 ? "Free / paid stipend" : `₹${fmt(lo)}–${fmt(hi)} lakh`);
const lpa = ([lo, hi]) => `₹${fmt(lo)}–${fmt(hi)} LPA`;
const yrs = (y) => `${fmt(y)} yr${y === 1 ? "" : "s"}`;
const famColor = (c) => FAMILIES[c.family].color;
const FACTOR_COLORS = { interest: "#4b3fe0", budget: "#1f9d55", exams: "#ffb020", time: "#2bb3a3", govt: "#8e6bd8", location: "#e0569b" };

// ---------- profile (quiz answers) ----------
const store = {
  get() { try { return JSON.parse(localStorage.getItem("pathwise-profile")); } catch { return null; } },
  set(p) { try { localStorage.setItem("pathwise-profile", JSON.stringify(p)); } catch {} },
};
let profile = store.get();
const encode = (p) => btoa(unescape(encodeURIComponent(JSON.stringify(p)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decode = (s) => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))))); } catch { return null; } };

// ---------- router ----------
function route() {
  const [path, query] = (location.hash.slice(1) || "/").split("?");
  const parts = path.split("/").filter(Boolean);
  const params = new URLSearchParams(query || "");
  window.scrollTo(0, 0);
  if (parts[0] === "quiz") return renderQuiz();
  if (parts[0] === "results") {
    const shared = params.get("p") && decode(params.get("p"));
    if (shared) { profile = shared; store.set(profile); }
    return profile ? renderResults() : renderQuiz();
  }
  if (parts[0] === "career" && CAREER_BY_ID[parts[1]]) return renderCareer(parts[1]);
  if (parts[0] === "compare") return renderCompare(parts[1], parts[2]);
  if (parts[0] === "browse") return renderBrowse();
  renderHome();
}
window.addEventListener("hashchange", route);

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}

// ---------- home ----------
function heroMap() {
  const lines = [
    { c: "#ffb020", d: "M40 150 C 120 150, 140 60, 230 60 L 330 60", end: [330, 60], label: "Software Engineer" },
    { c: "#e5484d", d: "M40 150 C 120 150, 150 120, 230 120 L 330 120", end: [330, 120], label: "Doctor" },
    { c: "#8be0d4", d: "M40 150 C 120 150, 150 180, 230 180 L 330 180", end: [330, 180], label: "Designer" },
    { c: "#c5b8ff", d: "M40 150 C 120 150, 140 240, 230 240 L 330 240", end: [330, 240], label: "IAS Officer" },
  ];
  return `<svg class="hero-map" viewBox="0 0 440 290" role="img" aria-label="Career paths branching from Class 12">
    ${lines.map((l, i) => `<path d="${l.d}" fill="none" stroke="${l.c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="400" stroke-dashoffset="400"><animate attributeName="stroke-dashoffset" to="0" dur="1.2s" begin="${i * 0.2}s" fill="freeze"/></path>
      <circle cx="230" cy="${l.end[1]}" r="7" fill="#1b1747" stroke="${l.c}" stroke-width="4"/>
      <circle cx="${l.end[0]}" cy="${l.end[1]}" r="10" fill="${l.c}"/>
      <text x="${l.end[0] - 4}" y="${l.end[1] - 16}" fill="#fff" font-family="Inter" font-size="13" font-weight="600" text-anchor="middle">${l.label}</text>`).join("")}
    <circle cx="40" cy="150" r="14" fill="#fff"/><text x="40" y="186" fill="#d9d6ff" font-family="Inter" font-size="13" text-anchor="middle">Class 12</text>
  </svg>`;
}

function renderHome() {
  const exams = new Set(Object.values(STEPS).map((s) => s.exam).filter(Boolean));
  app.innerHTML = `
    <section class="hero">
      <div>
        <h1>See every path <em>before</em> you take it.</h1>
        <p>46 careers after Class 10 and 12, with the real years, cost, entrance exams, salary, and a Plan B for each.</p>
        <div class="actions">
          <a class="btn" href="#/quiz">Find my path · 2 min</a>
          <a class="btn btn-ghost" href="#/browse">Browse careers</a>
        </div>
      </div>
      ${heroMap()}
    </section>
    <div class="stats">
      <div class="stat"><b>${CAREERS.length}</b><span>careers mapped</span></div>
      <div class="stat"><b>${Object.keys(STEPS).length}</b><span>courses and steps</span></div>
      <div class="stat"><b>${exams.size}</b><span>entrance exams</span></div>
      <div class="stat"><b>₹0</b><span>free, no sign-up</span></div>
    </div>
    <h2 class="section-title">How it works</h2>
    <div class="steps-how">
      <div><b>1 · Tell us about you</b><p>Your stream, what you enjoy, your budget and how you feel about tough exams.</p></div>
      <div><b>2 · See your best matches</b><p>Every match shows exactly why: interest, budget, years, exams, job type.</p></div>
      <div><b>3 · Explore the whole road</b><p>The cheapest and fastest route, what it costs, what it pays, and your Plan B.</p></div>
    </div>`;
}

// ---------- quiz ----------
const Q_EXTRA = [
  { key: "budget", kicker: "Money", q: "What's the total budget for your studies?", opts: [["low", "Under ₹2 lakh", "💰"], ["mid", "₹2–5 lakh", "💰💰"], ["high", "₹5–15 lakh", "💰💰💰"], ["any", "₹15 lakh+ or loan is fine", "🏦"]] },
  { key: "years", kicker: "Time", q: "How many years are you willing to study after Class 12?", opts: [["short", "3–4 years", "⏱️"], ["medium", "5–6 years", "📅"], ["long", "7+ years is fine", "🎓"]] },
  { key: "govt", kicker: "Job type", q: "How important is a government job?", opts: [["yes", "Very important", "🏛️"], ["any", "Doesn't matter", "🤷"], ["private", "I prefer private", "🏢"]] },
  { key: "location", kicker: "Location", q: "Where do you want to work?", opts: [["punjab", "Stay in my state", "🏡"], ["india", "Anywhere in India", "🇮🇳"], ["abroad", "Open to abroad", "🌍"]] },
  { key: "exams", kicker: "Exams", q: "How do you feel about tough entrance exams (JEE, NEET, UPSC…)?", opts: [["yes", "Bring it on", "💪"], ["some", "Some is okay", "🙂"], ["avoid", "Prefer to avoid", "😅"]] },
];

let draft = null;
function quizSteps() {
  const s = [{ type: "stage" }];
  if (draft.stage !== "10") s.push({ type: "stream" });
  QUIZ.interests.forEach((_, i) => s.push({ type: "interest", i }));
  Q_EXTRA.forEach((q) => s.push({ type: "extra", q }));
  return s;
}

function renderQuiz(step = 0) {
  if (step === 0 && !draft) draft = { interests: [] };
  const steps = quizSteps();
  const cur = steps[step];
  const pct = Math.round((step / steps.length) * 100);
  const choice = (val, label, icon, selected, sub = "") =>
    `<button class="choice ${selected ? "selected" : ""}" data-v="${esc(val)}"><span class="ico">${icon}</span><span>${esc(label)}${sub ? `<br><small>${esc(sub)}</small>` : ""}</span></button>`;
  let body = "";
  if (cur.type === "stage") {
    body = `<span class="kicker">Step 1</span><h2>Where are you right now?</h2><div class="choices">
      ${choice("10", "In Class 10", "📘", draft.stage === "10", "Choosing a stream")}
      ${choice("11", "In Class 11 or 12", "📗", draft.stage === "11")}
      ${choice("12", "Finished Class 12", "🎓", draft.stage === "12")}</div>`;
  } else if (cur.type === "stream") {
    body = `<span class="kicker">Your stream</span><h2>Which stream are you in?</h2><div class="choices">
      ${Object.entries(STREAMS).map(([k, v]) => choice(k, v, { PCM: "📐", PCB: "🧫", PCMB: "🔭", COM: "📒", ARTS: "📚" }[k], draft.stream === k)).join("")}</div>`;
  } else if (cur.type === "interest") {
    const it = QUIZ.interests[cur.i];
    body = `<span class="kicker">Interests · ${cur.i + 1} of ${QUIZ.interests.length}</span>
      <span class="big-icon">${it.icon}</span><h2>Would you enjoy ${esc(it.q.charAt(0).toLowerCase() + it.q.slice(1))}?</h2>
      <div class="choices row">
        ${choice("1", "Yes", "😍", draft.interests[cur.i] === 1)}
        ${choice("0.5", "Maybe", "🤔", draft.interests[cur.i] === 0.5)}
        ${choice("0", "No", "🙅", draft.interests[cur.i] === 0)}</div>`;
  } else {
    const q = cur.q;
    body = `<span class="kicker">${q.kicker}</span><h2>${esc(q.q)}</h2><div class="choices">
      ${q.opts.map(([v, l, i]) => choice(v, l, i, draft[q.key] === v)).join("")}</div>`;
  }
  app.innerHTML = `<section class="quiz">
    <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%"></div></div>
    ${body}
    <div class="quiz-nav">
      <button class="linkbtn" id="back">${step === 0 ? "" : "← Back"}</button>
      <span class="linkbtn" aria-hidden="true">${step + 1} / ${steps.length}</span>
    </div></section>`;
  app.querySelector("#back").onclick = () => step > 0 && renderQuiz(step - 1);
  app.querySelectorAll(".choice").forEach((b) => b.onclick = () => {
    const v = b.dataset.v;
    if (cur.type === "stage") { draft.stage = v; if (v === "10") delete draft.stream; }
    else if (cur.type === "stream") draft.stream = v;
    else if (cur.type === "interest") draft.interests[cur.i] = Number(v);
    else draft[cur.q.key] = v;
    b.classList.add("selected");
    const next = step + 1;
    setTimeout(() => {
      if (next < quizSteps().length) renderQuiz(next);
      else { profile = draft; draft = null; store.set(profile); location.hash = "#/results"; }
    }, 160);
  });
}

// ---------- results ----------
function breakdownBar(r) {
  return `<div class="breakdown" title="Why this score">${r.breakdown.map((b) => `<div style="width:${(b.points * 100).toFixed(1)}%;background:${FACTOR_COLORS[b.key]}" title="${b.label}: ${Math.round(b.fit * 100)}%"></div>`).join("")}</div>`;
}
const legend = () => `<div class="legend">${Object.keys(WEIGHTS).map((k) => `<span><i style="background:${FACTOR_COLORS[k]}"></i>${FACTOR_LABELS[k]}</span>`).join("")}</div>`;

function careerCard(c, extra = "") {
  return `<a class="card" href="#/career/${c.id}" style="--fam:${famColor(c)}">
    <div class="head"><span class="emoji">${c.icon}</span><div><h3>${esc(c.name)}</h3><span class="fam">${FAMILIES[c.family].name}</span></div>${extra}</div>`;
}

function renderResults() {
  const recs = recommend(graph, profile, 9);
  const vec = interestVector(profile.interests);
  const who = profile.stage === "10" ? "Class 10 · any stream" : STREAMS[profile.stream] || "";
  app.innerHTML = `
    <div class="results-head">
      <div><h1>Your best-matching paths</h1><p>${esc(who)} · ranked by interest, budget, time, exams, job type and location</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-small" id="retake">Retake quiz</button><button class="btn btn-small" id="share">Share my results</button></div>
    </div>
    <div class="profile-card"><b>Your interest profile</b>
      <div class="riasec-bars">${RIASEC.map((t, i) => `<div><div class="bar"><div style="height:${Math.max(6, vec[i] * 100)}%"></div></div><span>${RIASEC_NAMES[t]}</span></div>`).join("")}</div>
    </div>
    <div class="grid">${recs.map((r) => `${careerCard(r.career, `<div class="match">${Math.round(r.score * 100)}%<small>match</small></div>`)}
      <div class="chips"><span class="chip">⏱ ${yrs(r.path.years)}</span><span class="chip">💰 ${lakh(r.path.cost)}</span><span class="chip">📈 ${lpa(r.career.start)}</span>${r.path.exams.map((e) => `<span class="chip exam">${esc(e)}</span>`).join("")}</div>
      ${breakdownBar(r)}
      <ul class="reasons">${r.reasons.slice(0, 2).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></a>`).join("")}
    </div>
    ${legend()}`;
  app.querySelector("#retake").onclick = () => { draft = null; location.hash = "#/quiz"; };
  app.querySelector("#share").onclick = async () => {
    const url = `${location.origin}${location.pathname}#/results?p=${encode(profile)}`;
    try {
      if (navigator.share) await navigator.share({ title: "My Pathwise results", url });
      else { await navigator.clipboard.writeText(url); toast("Link copied: send it to your parents!"); }
    } catch { /* user cancelled share */ }
  };
}

// ---------- career detail ----------
let detailMetric = "cost";
let detailStream = null;
let planBExam = null;

function renderCareer(id) {
  const c = CAREER_BY_ID[id];
  const eligibleStreams = Object.keys(STREAMS).filter((s) => bestPath(graph, [s], id));
  const mine = profile?.stage !== "10" && profile?.stream;
  if (!detailStream || !eligibleStreams.includes(detailStream)) detailStream = mine && eligibleStreams.includes(mine) ? mine : null;
  const streams = detailStream ? [detailStream] : eligibleStreams;
  const path = bestPath(graph, streams, id, detailMetric);
  const other = bestPath(graph, streams, id, detailMetric === "cost" ? "years" : "cost");
  const exams = [...new Set(path.exams)];
  if (!exams.includes(planBExam)) planBExam = exams[0] || null;
  const scored = profile ? scoreCareer(graph, c, profile) : null;
  const firstStep = path.steps[0];
  const opens = reachableCareers(graph, `step:${firstStep.id}`);
  const maxSal = 60;
  const fam = famColor(c);

  app.innerHTML = `
    <a class="back" href="${profile ? "#/results" : "#/browse"}">← Back</a>
    <div class="detail-head" style="--fam:${fam}"><span class="emoji">${c.icon}</span>
      <div><h1>${esc(c.name)}</h1><p>${FAMILIES[c.family].name} · ${c.govt === true ? "Government" : c.govt === "mixed" ? "Government or private" : "Mostly private sector"}</p></div>
      ${scored?.eligible ? `<div class="match">${Math.round(scored.score * 100)}%<small>your match</small></div>` : ""}
    </div>

    <div class="panel"><h2>A day in this job</h2><p style="margin:0">${esc(c.day)}</p></div>

    <div class="panel" style="--fam:${fam}">
      <h2>Your route</h2>
      <p class="sub">Pathwise searches every route in the career graph (Dijkstra's algorithm) and shows the best one.</p>
      <div class="controls">
        <div class="toggle" id="metric"><button data-m="cost" class="${detailMetric === "cost" ? "on" : ""}">Cheapest</button><button data-m="years" class="${detailMetric === "years" ? "on" : ""}">Fastest</button></div>
        <div class="toggle" id="streams"><button data-s="" class="${!detailStream ? "on" : ""}">Best stream</button>${eligibleStreams.map((s) => `<button data-s="${s}" class="${detailStream === s ? "on" : ""}">${s === "ARTS" ? "Arts" : s === "COM" ? "Commerce" : s}</button>`).join("")}</div>
      </div>
      <div class="metro">
        <div class="station"><b>Class 12 · ${esc(STREAMS[path.stream])}</b><span class="meta">Start here</span></div>
        ${path.steps.map((s, i) => `<div class="station" style="animation-delay:${(i + 1) * 0.08}s"><b>${esc(s.name)}</b><span class="meta">${yrs(s.years)} · ${lakh(s.cost)}${s.exam ? ` · <span class="chip exam">${esc(s.exam)}</span>` : ""}</span></div>`).join("")}
        <div class="station end" style="animation-delay:${(path.steps.length + 1) * 0.08}s"><b>${c.icon} ${esc(c.name)}</b><span class="meta">Starting salary ${lpa(c.start)}</span></div>
      </div>
      <div class="totals"><span>Total time <b>${yrs(path.years)}</b></span><span>Total cost <b>${lakh(path.cost)}</b></span><span>Exams <b>${exams.length ? exams.map(esc).join(", ") : "None required"}</b></span></div>
      ${other && other.ids.join() !== path.ids.join() ? `<p class="sub" style="margin:12px 0 0">The ${detailMetric === "cost" ? "fastest" : "cheapest"} route is different: ${other.steps.map((s) => esc(s.name)).join(" → ")} (${yrs(other.years)}, ${lakh(other.cost)}).</p>` : ""}
    </div>

    <div class="panel">
      <h2>Money</h2>
      <div class="facts" style="margin-bottom:16px">
        <div class="fact"><span>Course cost</span><b>${lakh(path.cost)}</b></div>
        <div class="fact"><span>Starting salary</span><b>${lpa(c.start)}</b></div>
        <div class="fact"><span>Competition</span><b class="dots">${"●".repeat(c.competition)}${"○".repeat(5 - c.competition)}</b></div>
      </div>
      <div class="salary">
        ${[["Starting", c.start], ["After ~5 years", c.five]].map(([l, r]) => `<div class="salary-row"><span>${l}</span><div class="salary-track"><div class="salary-fill" style="left:${(r[0] / maxSal) * 100}%;width:${Math.max(((Math.min(r[1], maxSal) - r[0]) / maxSal) * 100, 12)}%">${lpa(r)}</div></div></div>`).join("")}
      </div>
      <p class="sub" style="margin:12px 0 0">${path.cost[1] > 0 ? `At the starting salary, the course cost is roughly <b>${fmt(path.cost[0] / c.start[1])}–${fmt(path.cost[1] / c.start[0])} years</b> of income.` : "This route pays you during training."}</p>
    </div>

    ${scored?.eligible ? `<div class="panel"><h2>Why this score?</h2><p class="sub">Each factor's share of your ${Math.round(scored.score * 100)}% match.</p>
      ${scored.breakdown.map((b) => `<div class="salary-row" style="margin-bottom:8px"><span>${b.label}</span><div class="salary-track"><div class="salary-fill" style="left:0;width:${Math.max(b.fit * 100, 4)}%;min-width:0;background:${FACTOR_COLORS[b.key]}">${Math.round(b.fit * 100)}%</div></div></div>`).join("")}
      <p class="sub" style="margin:8px 0 0">Weights: ${Object.entries(WEIGHTS).map(([k, w]) => `${FACTOR_LABELS[k]} ${Math.round(w * 100)}%`).join(" · ")}</p></div>` : ""}

    <div class="panel">
      <h2>Plan B</h2>
      ${exams.length ? `<p class="sub">If an exam doesn't work out, Pathwise searches the graph again without it (breadth-first search) and ranks what's still open by similarity.</p>
        <div class="toggle" id="planb">${exams.map((e) => `<button data-e="${esc(e)}" class="${planBExam === e ? "on" : ""}">If ${esc(e)} doesn't work out</button>`).join("")}</div>
        <div class="planb-alts">${planB(graph, { ...(profile || {}), stage: detailStream ? "11" : "10", stream: detailStream }, id, planBExam).map((a) => `
          <a class="alt" href="#/career/${a.career.id}" style="--fam:${famColor(a.career)}"><span class="e">${a.career.icon}</span><span><b>${esc(a.career.name)}</b><small>${Math.round(a.similarity * 100)}% similar · ${yrs(a.path.years)} · ${lakh(a.path.cost)}</small></span></a>`).join("")}</div>`
        : `<p class="sub" style="margin:0">This route has no make-or-break entrance exam, so your main risk is low. Similar careers are in the same family on the browse page.</p>`}
    </div>

    <div class="panel">
      <h2>Keeps doors open</h2>
      <p class="sub">After <b>${esc(firstStep.name)}</b>, you can still reach <b>${opens.length}</b> career${opens.length === 1 ? "" : "s"} on the map:</p>
      <div class="chips">${opens.map((oid) => `<a class="chip" style="text-decoration:none" href="#/career/${oid}">${CAREER_BY_ID[oid].icon} ${esc(CAREER_BY_ID[oid].name)}</a>`).join("")}</div>
    </div>

    <div class="controls"><a class="btn" href="#/compare/${id}">Compare with another career</a></div>
    <p class="sources">Sources: ${c.src.map((s) => `<a href="${SOURCES[s].url}" target="_blank" rel="noopener">${esc(SOURCES[s].name)}</a>`).join(" · ")}</p>`;

  app.querySelectorAll("#metric button").forEach((b) => b.onclick = () => { detailMetric = b.dataset.m; renderCareer(id); });
  app.querySelectorAll("#streams button").forEach((b) => b.onclick = () => { detailStream = b.dataset.s || null; renderCareer(id); });
  app.querySelectorAll("#planb button").forEach((b) => b.onclick = () => { planBExam = b.dataset.e; renderCareer(id); });
}

// ---------- compare ----------
function renderCompare(a, b) {
  a = CAREER_BY_ID[a] ? a : "doctor";
  b = CAREER_BY_ID[b] ? b : CAREERS.find((c) => c.id !== a && c.family === CAREER_BY_ID[a].family)?.id || "software";
  const opts = (sel) => Object.entries(FAMILIES).map(([fk, f]) => `<optgroup label="${f.name}">${CAREERS.filter((c) => c.family === fk).map((c) => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${c.icon} ${esc(c.name)}</option>`).join("")}</optgroup>`).join("");
  const streams = profile && profile.stage !== "10" && profile.stream ? [profile.stream] : Object.keys(STREAMS);
  const info = [a, b].map((id) => {
    const c = CAREER_BY_ID[id];
    const p = bestPath(graph, streams, id, "cost") || bestPath(graph, Object.keys(STREAMS), id, "cost");
    const s = profile ? scoreCareer(graph, c, profile) : null;
    return { c, p, s };
  });
  const rows = [
    ["Your match", (x) => (x.s?.eligible ? Math.round(x.s.score * 100) : -1), (x) => (x.s?.eligible ? `${Math.round(x.s.score * 100)}%` : profile ? "Not open from your stream" : "Take the quiz"), "high"],
    ["Cheapest route", null, (x) => x.p.steps.map((s) => esc(s.name)).join(" → ")],
    ["Total time", (x) => x.p.years, (x) => yrs(x.p.years), "low"],
    ["Total cost", (x) => x.p.cost[0] + x.p.cost[1], (x) => lakh(x.p.cost), "low"],
    ["Entrance exams", (x) => x.c.competition, (x) => (x.p.exams.length ? x.p.exams.map(esc).join(", ") : "None"), "low"],
    ["Starting salary", (x) => x.c.start[0] + x.c.start[1], (x) => lpa(x.c.start), "high"],
    ["After ~5 years", (x) => x.c.five[0] + x.c.five[1], (x) => lpa(x.c.five), "high"],
    ["Competition", (x) => x.c.competition, (x) => `<span class="dots">${"●".repeat(x.c.competition)}${"○".repeat(5 - x.c.competition)}</span>`, "low"],
    ["Job type", null, (x) => (x.c.govt === true ? "Government" : x.c.govt === "mixed" ? "Govt or private" : "Private")],
    ["A day in the job", null, (x) => esc(x.c.day)],
  ];
  app.innerHTML = `<h1>Compare careers</h1>
    <div class="compare-pick"><select id="ca" aria-label="First career">${opts(a)}</select><select id="cb" aria-label="Second career">${opts(b)}</select></div>
    <div class="panel table-wrap"><table class="ctable">
      <thead><tr><th></th>${info.map((x) => `<th style="color:var(--ink);font-weight:700"><a href="#/career/${x.c.id}" style="color:inherit;text-decoration:none">${x.c.icon} ${esc(x.c.name)}</a></th>`).join("")}</tr></thead>
      <tbody>${rows.map(([label, val, show, better]) => {
        let win = -1;
        if (val) {
          const [va, vb] = info.map(val);
          if (va !== vb && va >= 0 && vb >= 0) win = (better === "high" ? va > vb : va < vb) ? 0 : 1;
        }
        return `<tr><th>${label}</th>${info.map((x, i) => `<td class="${i === win ? "win" : ""}">${show(x)}</td>`).join("")}</tr>`;
      }).join("")}</tbody></table></div>
    <p class="sources">Green marks the better value in each row (cheaper, shorter, higher pay, or easier entry).</p>`;
  const go = () => { location.hash = `#/compare/${app.querySelector("#ca").value}/${app.querySelector("#cb").value}`; };
  app.querySelector("#ca").onchange = go;
  app.querySelector("#cb").onchange = go;
}

// ---------- browse ----------
let browseFamily = "";
let browseQuery = "";
function renderBrowse() {
  app.innerHTML = `<h1>All ${CAREERS.length} careers</h1>
    <input type="search" id="q" placeholder="Search careers, courses or exams (e.g. NEET, design, bank)" value="${esc(browseQuery)}" aria-label="Search careers" />
    <div class="filters" id="fams"><button data-f="" class="${!browseFamily ? "on" : ""}">All</button>${Object.entries(FAMILIES).map(([k, f]) => `<button data-f="${k}" style="--fam:${f.color}" class="${browseFamily === k ? "on" : ""}">${f.name}</button>`).join("")}</div>
    <div class="grid" id="list"></div>`;
  const draw = () => {
    const q = browseQuery.trim().toLowerCase();
    const list = CAREERS.filter((c) => (!browseFamily || c.family === browseFamily) && (!q || [c.name, c.day, ...c.routes.flat().map((s) => `${STEPS[s].name} ${STEPS[s].exam || ""}`)].join(" ").toLowerCase().includes(q)));
    app.querySelector("#list").innerHTML = list.length ? list.map((c) => {
      const p = bestPath(graph, Object.keys(STREAMS), c.id, "cost");
      return `${careerCard(c)}<div class="chips"><span class="chip">⏱ ${yrs(p.years)}</span><span class="chip">💰 ${lakh(p.cost)}</span><span class="chip">📈 ${lpa(c.start)}</span></div><p class="reasons" style="margin:0">${esc(c.day)}</p></a>`;
    }).join("") : `<p>No careers match “${esc(browseQuery)}”.</p>`;
  };
  draw();
  app.querySelector("#q").oninput = (e) => { browseQuery = e.target.value; draw(); };
  app.querySelectorAll("#fams button").forEach((b) => b.onclick = () => { browseFamily = b.dataset.f; renderBrowse(); });
}

route();
