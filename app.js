"use strict";

const EXAMPLES_OK = [
  "I love my new phone, thank you so much!",
  "I really miss home.",
  "This is unacceptable; the bus driver shouted at us for no reason!",
  "The train leaves at six in the morning.",
  "That was a great match, we played so well!",
  "I feel so lonely tonight.",
];
const EXAMPLES_HARD = [
  "I am not happy at all.",
  "I finally passed my exam!",
];
const CLASSES = ["happy", "sad", "angry", "neutral"];
const recent = [];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- tabs ---------- */
function showView(name) {
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== `view-${name}`));
  document.body.classList.toggle("on-try", name === "try");
  document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === name)));
  if (name === "results") loadResults();
  window.history.replaceState(null, "", `#${name}`);
}
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));

/* ---------- examples ---------- */
function fillExamples(listId, items) {
  $(listId).innerHTML = items.map((t) => `<li><button type="button">${esc(t)}</button></li>`).join("");
  $(listId).querySelectorAll("button").forEach((btn) =>
    btn.addEventListener("click", () => { $("input").value = btn.textContent; analyse(); }));
}
fillExamples("examples-ok", EXAMPLES_OK);
fillExamples("examples-hard", EXAMPLES_HARD);

/* ---------- prediction ---------- */
async function analyse() {
  const text = $("input").value.trim();
  const err = $("error");
  err.hidden = true;
  if (!text) { err.textContent = "Type a sentence first, then press Read emotion."; err.hidden = false; return; }
  $("go").disabled = true;
  try {
    const res = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "The server could not read that sentence.");
    render(data);
    remember(text, data.label);
  } catch (e) {
    err.textContent = e.message.includes("fetch") ? "Cannot reach the server. Make sure `python run.py` is still running." : e.message;
    err.hidden = false;
  } finally {
    $("go").disabled = false;
  }
}

function render(d) {
  document.body.dataset.emotion = d.label;
  $("empty").hidden = true;
  $("result").hidden = false;
  $("r-label").textContent = d.label;
  $("r-conf").textContent = `Relative confidence ${(d.confidence * 100).toFixed(0)}%`;

  const order = CLASSES.slice().sort((a, b) => d.probabilities[b] - d.probabilities[a]);
  $("bars").innerHTML = order.map((c) => `
    <div class="bar-row ${c === d.label ? "winner" : ""}">
      <span class="name">${cap(c)}</span>
      <span class="track"><span class="fill ${c}" style="width:${(d.probabilities[c] * 100).toFixed(1)}%"></span></span>
      <span class="pct">${(d.probabilities[c] * 100).toFixed(0)}%</span>
    </div>`).join("");

  const max = Math.max(0.0001, ...d.tokens.map((t) => Math.abs(t.score)));
  const color = getComputedStyle(document.documentElement).getPropertyValue(`--${d.label}`).trim();
  if (!d.tokens.length) {
    $("tokens").textContent = "No words were left after cleaning, so the model fell back on its default.";
  } else {
    $("tokens").innerHTML = d.tokens.map((t) => {
      const sc = t.score / max;
      const title = `${t.token}: ${t.score >= 0 ? "supports" : "works against"} ${d.label} (${t.score.toFixed(2)})`;
      if (sc > 0.05) return `<span class="tok" title="${esc(title)}" style="background:color-mix(in srgb, ${color} ${Math.round(18 + 52 * sc)}%, transparent)">${esc(t.token)}</span>`;
      if (sc < -0.05) return `<span class="tok against" title="${esc(title)}">${esc(t.token)}</span>`;
      return `<span class="tok" title="${esc(title)}">${esc(t.token)}</span>`;
    }).join(" ");
  }
  $("r-model").textContent = `Model: ${d.model}. Confidence is a relative score for each class, not a guarantee.`;
}

function remember(text, label) {
  recent.unshift({ text, label });
  if (recent.length > 8) recent.pop();
  $("history-wrap").hidden = false;
  $("history").innerHTML = recent.map((h, i) =>
    `<li><button type="button" data-i="${i}"><span class="pill ${h.label}">${h.label}</span><span>${esc(h.text)}</span></button></li>`).join("");
  $("history").querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => { $("input").value = recent[b.dataset.i].text; analyse(); }));
}

$("go").addEventListener("click", analyse);
$("clear").addEventListener("click", () => {
  $("input").value = ""; $("input").focus();
  $("result").hidden = true; $("empty").hidden = false; document.body.dataset.emotion = "none";
});
$("input").addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") analyse(); });

/* ---------- results page ---------- */
let resultsLoaded = false;
async function loadResults() {
  if (resultsLoaded) return;
  const box = $("results-body");
  try {
    const res = await fetch("/api/results");
    const r = await res.json();
    if (!res.ok) throw new Error(r.error);
    box.innerHTML = buildResults(r);
    resultsLoaded = true;
  } catch (e) {
    box.innerHTML = `<p class="error">${esc(e.message || "Could not load results.")}</p>`;
  }
}

function buildResults(r) {
  const best = r.models.find((m) => m.best);
  const base = r.models.find((m) => m.name === "Lexicon baseline");
  const ds = r.dataset;
  const maxF1 = Math.max(...r.models.map((m) => m.f1));

  const rows = r.models.map((m) => `
    <tr class="${m.best ? "best" : ""}">
      <td>${esc(m.name)}</td><td>${esc(m.features)}</td>
      <td>${m.param ? esc(m.param) : "none"}</td>
      <td>${m.accuracy.toFixed(1)}</td><td>${m.precision.toFixed(1)}</td><td>${m.recall.toFixed(1)}</td>
      <td>${m.f1.toFixed(1)}<span class="macro-bar" style="width:${(m.f1 / maxF1) * 90}px"></span></td>
      <td>${m.custom_accuracy.toFixed(0)}</td>
    </tr>`).join("");

  const cm = r.best.confusion_matrix;
  const cmRows = cm.map((row, i) => {
    const total = row.reduce((a, b) => a + b, 0) || 1;
    return `<tr><th class="row">Actual: ${cap(r.classes[i])}</th>${row.map((v, j) => {
      const a = (v / total);
      const bg = i === j ? `rgba(58,106,168,${0.15 + 0.6 * a})` : `rgba(184,58,42,${Math.min(0.55, a * 1.6)})`;
      return `<td class="cell" style="background:${bg}">${v}</td>`;
    }).join("")}</tr>`;
  }).join("");

  const pc = best.per_class;
  const pcRows = r.classes.map((c) => `<tr><td>${cap(c)}</td><td></td><td>${pc[c].precision.toFixed(1)}</td><td>${pc[c].recall.toFixed(1)}</td><td>${pc[c].f1.toFixed(1)}</td><td>${pc[c].support}</td></tr>`).join("");

  const counts = r.classes.map((c) => `<td>${ds.class_counts.train[c]}</td>`).join("");
  const words = r.classes.map((c) => `<div class="words"><h3>${esc(c)}</h3><p>${r.best.top_words[c].map(esc).join(", ")}</p></div>`).join("");

  const cs = r.custom_set;
  const csRows = cs.rows.map((x) => `<tr><td style="white-space:normal">${esc(x.text)}</td><td>${cap(x.label)}</td>
    <td class="${x.prediction === x.label ? "ok" : "bad"}">${cap(x.prediction)}</td>
    <td class="${x.lexicon === x.label ? "ok" : "bad"}">${cap(x.lexicon)}</td></tr>`).join("");

  return `
    <p class="stat-line">Best model on validation macro-F1: <strong>${esc(best.name)} with ${esc(best.features)}</strong>
      reaches <strong>${best.f1.toFixed(1)}%</strong> macro-F1 on the test set, against <strong>${base.f1.toFixed(1)}%</strong> for the lexicon baseline.</p>
    <p class="small">Trained ${esc(r.generated_at)}. Macro-F1 is the main metric because the classes are unequal in size.</p>

    <div class="card">
      <h2>Performance comparison on the test set (macro-averaged)</h2>
      <table><thead><tr><th>Model</th><th>Features</th><th>Tuned value</th><th>Accuracy %</th><th>Precision %</th><th>Recall %</th><th>F1 %</th><th>Own set acc. %</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p class="small">Tuned values were chosen on the validation split. The shaded row is the model used on the Try it page. "Own set" is accuracy on the 50 sentences written for this project.</p>
    </div>

    <div class="card">
      <h2>Confusion matrix of the best model (test set)</h2>
      <table class="cm"><thead><tr><th></th>${r.classes.map((c) => `<th>Predicted: ${cap(c)}</th>`).join("")}</tr></thead><tbody>${cmRows}</tbody></table>
      <p class="small">Blue cells are correct predictions; red cells are mistakes. Shading is relative to each row's total.</p>
    </div>

    <div class="card">
      <h2>Per-class scores of the best model</h2>
      <table><thead><tr><th>Class</th><th></th><th>Precision %</th><th>Recall %</th><th>F1 %</th><th>Test sentences</th></tr></thead><tbody>${pcRows}</tbody></table>
    </div>

    <div class="card">
      <h2>Words the best model relies on most</h2>
      <div class="cols">${words}</div>
    </div>

    <div class="card">
      <h2>Dataset after mapping to four classes</h2>
      <table><thead><tr><th>Split</th><th></th><th>Sentences kept</th></tr></thead><tbody>
        <tr><td>Train</td><td></td><td>${ds.kept.train}</td></tr>
        <tr><td>Validation</td><td></td><td>${ds.kept.validation}</td></tr>
        <tr><td>Test</td><td></td><td>${ds.kept.test}</td></tr></tbody></table>
      <p class="small" style="margin-top:.8rem">Training counts by class:</p>
      <table><thead><tr>${r.classes.map((c) => `<th>${cap(c)}</th>`).join("")}</tr></thead><tbody><tr>${counts}</tr></tbody></table>
    </div>

    <div class="card">
      <h2>The ${ds.own_sentences} sentences written for this project</h2>
      <p class="stat-line">Best model: <strong>${cs.accuracy.toFixed(0)}%</strong> accuracy. Lexicon baseline: <strong>${cs.baseline_accuracy.toFixed(0)}%</strong>.</p>
      <p class="small">These short, clear sentences suit a word list well, so the baseline does much better here than on the Reddit test set.
      The lexicon used was: ${esc(r.lexicon_source)}.</p>
      <table><thead><tr><th>Sentence</th><th>Written as</th><th>Best model</th><th>Lexicon</th></tr></thead><tbody>${csRows}</tbody></table>
    </div>`;
}

/* ---------- start ---------- */
const start = location.hash.replace("#", "");
if (["try", "results", "about"].includes(start)) showView(start);
