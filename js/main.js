// We the Players: explore the US government, then play trivia, Bill to Law and Checks & Balances.
import { Classroom, creditsFor, creditCap, gradeLabel, fmtNum } from './classroom.js';
import { $, $$, esc, pick, shuffle, store, Sfx, buzz, confetti, gradePicker, show, muteButton } from './kit.js';
import { QUESTIONS, NODES, MAP, BILL_STEPS, CHECKS, BRANCHES, TIER_NAMES, tierForGrade } from './civics.js';

Classroom.init({ id: 'we-the-players', subject: 'civics', title: 'We the Players' });
const db = store('wetheplayers');
const state = {
  grade: db.get('grade', null),
  visited: db.get('visited', []),
  seen: db.get('seen', {}), // question id → times answered right
};
const save = () => Object.entries(state).forEach(([k, v]) => db.set(k, v));
const tier = () => tierForGrade(state.grade ?? 0);
const TIER_GRADES = { 1: 'K–5', 2: '6–8', 3: '9–10', 4: '11–12' };

/* ───────────── home ───────────── */

function renderHome() {
  const has = state.grade != null;
  $('[data-tier]').hidden = !has;
  $('[data-modes]').hidden = !has;
  if (!has) return;
  const t = tier();
  $('[data-tier]').innerHTML = `
    <div class="tier__seal">${'★'.repeat(t)}</div>
    <div><b>${TIER_NAMES[t]} level</b><span>Grades ${TIER_GRADES[t]} · up to ${fmtNum(creditCap(state.grade))} credits a round at ${gradeLabel(state.grade)}</span></div>`;
}
const gradeLabels = Object.fromEntries(Array.from({ length: 13 }, (_, g) => [g, TIER_NAMES[tierForGrade(g)]]));
gradePicker($('[data-grades]'), { selected: state.grade, labels: gradeLabels, onPick: g => { state.grade = g; save(); renderHome(); Sfx.tick(); } });
muteButton($('[data-mute]'));
Classroom.mount($('[data-classroom]'));
$$('[data-go]').forEach(b => b.addEventListener('click', () => { renderHome(); show(b.dataset.go); }));
$$('[data-open]').forEach(b => b.addEventListener('click', () => ({ explore: openMap, trivia: () => startQuiz('trivia'), bill: startBill, checks: startChecks })[b.dataset.open]()));

let again = null; // what "Play again" does
let started = 0;

/* ───────────── explore ───────────── */

function openMap() {
  const t = tier();
  $('[data-map]').innerHTML = MAP.map((row, r) => `
    <div class="map__row map__row--${row.length}">
      ${row.map(id => {
        const n = NODES[id];
        return `<button type="button" class="mnode${n.branch ? ` mnode--${n.branch.toLowerCase()}` : ''}${state.visited.includes(id) ? ' is-seen' : ''}" data-node-id="${id}">
          <span class="mnode__icon" aria-hidden="true">${n.icon}</span>
          <span class="mnode__name">${esc(n.name)}</span>
          ${n.branch && (r === 2) ? `<span class="mnode__branch">${n.branch} branch</span>` : ''}
        </button>`;
      }).join('')}
    </div>`).join('');
  $$('[data-node-id]').forEach(b => b.addEventListener('click', () => openNode(b.dataset.nodeId)));
  $('[data-node]').hidden = true;
  show('explore');
}

function openNode(id) {
  const n = NODES[id], t = tier();
  if (!state.visited.includes(id)) { state.visited.push(id); save(); }
  $$('[data-node-id]').forEach(b => b.classList.toggle('is-on', b.dataset.nodeId === id));
  $(`[data-node-id="${id}"]`).classList.add('is-seen');
  const open = n.facts.filter(f => f[0] <= t), locked = n.facts.filter(f => f[0] > t);
  const box = $('[data-node]');
  box.hidden = false;
  box.innerHTML = `
    <div class="node__head"><span aria-hidden="true">${n.icon}</span><div><h3>${esc(n.name)}</h3>${n.branch ? `<span class="node__branch">${n.branch} branch</span>` : ''}</div></div>
    <ul class="facts">${open.map(f => `<li>${esc(f[1])}</li>`).join('')}</ul>
    ${locked.length ? `<p class="locked">🔒 ${locked.length} more fact${locked.length > 1 ? 's' : ''} at the ${TIER_NAMES[locked[0][0]]} level.</p>` : ''}
    <button type="button" class="btn btn--red btn--block" data-quick>Quick check: 5 questions</button>`;
  $('[data-quick]').addEventListener('click', () => startQuiz('quick', id));
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  Sfx.tick();
}

/* ───────────── quiz ───────────── */

let Q = null;
function pickQuestions(kind, nodeId) {
  const t = tier();
  const topics = nodeId ? [...NODES[nodeId].topics, ...(NODES[nodeId].related || [])] : null;
  const pool = QUESTIONS.filter(q => q.tier <= t && (!topics || topics.includes(q.topic)));
  const n = kind === 'trivia' ? 10 : 5;
  // Favor the current tier and questions not yet answered right; own-topic first in quick checks.
  const score = q => (q.tier === t ? 2 : 0) + (state.seen[q.id] ? 0 : 1.5) + (topics && NODES[nodeId].topics.includes(q.topic) ? 2 : 0) + Math.random() * 2;
  return pool.sort((a, b) => score(b) - score(a)).slice(0, n);
}

function startQuiz(kind, nodeId) {
  if (state.grade == null) return;
  const qs = shuffle(pickQuestions(kind, nodeId)).map(q => ({ ...q, choices: shuffle([q.a, ...q.w]) }));
  Q = { kind, nodeId, qs, i: 0, right: 0, log: [] };
  again = () => startQuiz(kind, nodeId);
  started = performance.now();
  show('quiz');
  askQ();
}

function askQ() {
  const q = Q.qs[Q.i];
  $('[data-pips]').innerHTML = Q.qs.map((_, i) => `<span class="${i < Q.i ? (Q.log[i] ? 'ok' : 'no') : i === Q.i ? 'now' : ''}"></span>`).join('');
  $('[data-q-topic]').textContent = `${Q.kind === 'quick' ? `Quick check · ${NODES[Q.nodeId].name}` : 'Trivia Run'} · ${Q.i + 1} of ${Q.qs.length}`;
  $('[data-q]').textContent = q.q;
  $('[data-choices]').innerHTML = q.choices.map((c, i) => `<button type="button" class="choice" data-c="${i}">${esc(c)}</button>`).join('');
  $$('[data-c]').forEach(b => b.addEventListener('click', () => answerQ(+b.dataset.c, b)));
  $('[data-feedback]').innerHTML = '';
  $('[data-feedback]').className = 'feedback';
  $('[data-next]').hidden = true;
  Q.locked = false;
}

function answerQ(i, btn) {
  if (Q.locked) return;
  Q.locked = true;
  const q = Q.qs[Q.i], ok = q.choices[i] === q.a;
  if (ok) { Q.right++; state.seen[q.id] = (state.seen[q.id] || 0) + 1; save(); }
  Q.log.push(ok);
  $$('[data-c]').forEach(b => { b.disabled = true; if (q.choices[+b.dataset.c] === q.a) b.classList.add('is-right'); });
  if (!ok) btn.classList.add('is-wrong');
  const fb = $('[data-feedback]');
  fb.className = `feedback feedback--${ok ? 'ok' : 'no'}`;
  fb.innerHTML = `<b>${ok ? pick(['Correct!', 'Exactly right.', 'Well argued!', 'Sustained!']) : `The answer is: ${esc(q.a)}`}</b><p>${esc(q.why)}</p>`;
  ok ? Sfx.good(Q.right) : Sfx.bad();
  buzz(ok ? 12 : [30, 40, 30]);
  const nx = $('[data-next]');
  nx.hidden = false;
  nx.textContent = Q.i + 1 < Q.qs.length ? 'Next question' : 'See results';
  nx.focus();
}

$('[data-next]').addEventListener('click', () => {
  Q.i++;
  if (Q.i < Q.qs.length) askQ();
  else results({
    title: Q.kind === 'quick' ? `${NODES[Q.nodeId].name}: checked!` : 'Trivia Run complete',
    sub: `${TIER_NAMES[tier()]} level · ${gradeLabel(state.grade)}`,
    correct: Q.right, total: Q.qs.length, half: Q.kind === 'quick', mode: Q.kind,
    review: Q.qs.map((q, i) => ({ ok: Q.log[i], q: q.q, a: q.a })),
  });
});

$$('[data-quit]').forEach(b => b.addEventListener('click', () => {
  if (!confirm("Leave now? Rounds you don't finish don't earn credits.")) return;
  renderHome();
  show('home');
}));

/* ───────────── Bill to Law ───────────── */

let B = null;
function startBill() {
  if (state.grade == null) return;
  const set = BILL_STEPS[tier()];
  let order;
  do order = shuffle(set.steps.map((_, i) => i)); while (order.every((v, i) => v === i));
  B = { set, order, placed: [], checked: false };
  again = startBill;
  started = performance.now();
  $('[data-bill-intro]').textContent = set.intro;
  $('[data-bill-feedback]').innerHTML = '';
  $('[data-bill-check]').hidden = false;
  $('[data-bill-done]').hidden = true;
  drawBill();
  show('bill');
}

function drawBill() {
  const { set, order, placed, checked } = B;
  $('[data-slots]').innerHTML = set.steps.map((_, i) => {
    const s = placed[i];
    const cls = s == null ? 'empty' : checked ? (s === i ? 'ok' : 'no') : 'filled';
    return `<li class="slot slot--${cls}">${s == null ? `<span class="slot__n">${i + 1}</span>` : `<button type="button" data-unplace="${i}" ${checked ? 'disabled' : ''}><span class="slot__n">${i + 1}</span>${esc(set.steps[s])}</button>`}
      ${checked && s !== i ? `<span class="slot__fix">✓ ${esc(set.steps[i])}</span>` : ''}</li>`;
  }).join('');
  $('[data-pool]').innerHTML = order.filter(i => !placed.includes(i)).map(i => `<button type="button" class="step" data-place="${i}">${esc(set.steps[i])}</button>`).join('');
  $$('[data-place]').forEach(b => b.addEventListener('click', () => {
    const slot = B.placed.findIndex((v, i) => v == null && i < set.steps.length);
    B.placed[slot === -1 ? B.placed.length : slot] = +b.dataset.place;
    Sfx.tick();
    drawBill();
  }));
  $$('[data-unplace]').forEach(b => b.addEventListener('click', () => { B.placed[+b.dataset.unplace] = null; drawBill(); }));
  $('[data-bill-check]').disabled = set.steps.some((_, i) => B.placed[i] == null);
}

$('[data-bill-check]').addEventListener('click', () => {
  B.checked = true;
  const right = B.set.steps.filter((_, i) => B.placed[i] === i).length;
  B.right = right;
  drawBill();
  const all = right === B.set.steps.length;
  $('[data-bill-feedback]').className = `feedback feedback--${all ? 'ok' : 'no'}`;
  $('[data-bill-feedback]').innerHTML = all ? '<b>Signed, sealed, enacted!</b> Every step is in the right place.' : `<b>${right} of ${B.set.steps.length} steps in place.</b> The correct step is shown under each one that's out of order.`;
  all ? Sfx.win() : Sfx.bad();
  $('[data-bill-check]').hidden = true;
  $('[data-bill-done]').hidden = false;
});
$('[data-bill-done]').addEventListener('click', () => results({
  title: B.right === B.set.steps.length ? 'The bill is law!' : 'Back to committee',
  sub: `Bill to Law · ${TIER_NAMES[tier()]} level`,
  correct: B.right, total: B.set.steps.length, half: true, mode: 'bill', review: [],
}));

/* ───────────── Checks & Balances ───────────── */

let C = null;
function startChecks() {
  if (state.grade == null) return;
  const t = tier();
  const items = shuffle(CHECKS.filter(c => c[3] <= t)).slice(0, 8);
  C = { t, items, i: 0, points: 0, log: [] };
  again = startChecks;
  started = performance.now();
  show('checks');
  askC();
}

const branchBtn = (b, attr) => `<button type="button" class="branch branch--${b.toLowerCase()}" ${attr}="${b}">${{ Legislative: '🏛️', Executive: '⭐', Judicial: '⚖️' }[b]} ${b}</button>`;

function askC() {
  const [power] = C.items[C.i];
  C.stage = 1;
  C.pts = 0;
  $('[data-cpips]').innerHTML = C.items.map((_, i) => `<span class="${i < C.i ? (C.log[i] >= 1 ? 'ok' : C.log[i] > 0 ? 'half' : 'no') : i === C.i ? 'now' : ''}"></span>`).join('');
  $('[data-power]').textContent = power;
  $('[data-holder]').innerHTML = BRANCHES.map(b => branchBtn(b, 'data-h')).join('');
  $('[data-step2]').hidden = true;
  $('[data-cfeedback]').innerHTML = '';
  $('[data-cfeedback]').className = 'feedback';
  $('[data-cnext]').hidden = true;
  $$('[data-h]').forEach(b => b.addEventListener('click', () => pickHolder(b)));
}

function pickHolder(btn) {
  if (C.stage !== 1) return;
  const [, holder, target] = C.items[C.i];
  const ok = btn.dataset.h === holder;
  $$('[data-h]').forEach(b => { b.disabled = true; if (b.dataset.h === holder) b.classList.add('is-right'); });
  if (!ok) btn.classList.add('is-wrong');
  ok ? Sfx.good(C.i) : Sfx.bad();
  if (C.t === 1) { C.pts = ok ? 1 : 0; return finishC(ok, holder, target); }
  C.pts = ok ? 0.5 : 0;
  C.stage = 2;
  $('[data-step2]').hidden = false;
  $('[data-target]').innerHTML = BRANCHES.filter(b => b !== holder).map(b => branchBtn(b, 'data-t')).join('');
  $$('[data-t]').forEach(b => b.addEventListener('click', () => pickTarget(b)));
}

function pickTarget(btn) {
  if (C.stage !== 2) return;
  C.stage = 3;
  const [, holder, target] = C.items[C.i];
  const ok = btn.dataset.t === target;
  $$('[data-t]').forEach(b => { b.disabled = true; if (b.dataset.t === target) b.classList.add('is-right'); });
  if (!ok) btn.classList.add('is-wrong');
  if (ok) C.pts += 0.5;
  ok ? Sfx.good(C.i) : Sfx.bad();
  finishC(C.pts === 1, holder, target);
}

function finishC(ok, holder, target) {
  C.stage = 3;
  C.points += C.pts;
  C.log.push(C.pts);
  const fb = $('[data-cfeedback]');
  fb.className = `feedback feedback--${ok ? 'ok' : 'no'}`;
  fb.innerHTML = `<b>${ok ? 'Balanced!' : C.pts > 0 ? 'Half right.' : 'Not quite.'}</b><p>The <b>${holder}</b> branch holds this power${C.t > 1 ? `, and it checks the <b>${target}</b> branch` : ''}.</p>`;
  buzz(ok ? 12 : [30, 40, 30]);
  const nx = $('[data-cnext]');
  nx.hidden = false;
  nx.textContent = C.i + 1 < C.items.length ? 'Next power' : 'See results';
  nx.focus();
}

$('[data-cnext]').addEventListener('click', () => {
  C.i++;
  if (C.i < C.items.length) askC();
  else results({
    title: C.points === C.items.length ? 'Perfectly balanced!' : 'Checks & Balances complete',
    sub: `${TIER_NAMES[C.t]} level · ${gradeLabel(state.grade)}`,
    correct: C.points, total: C.items.length, half: false, mode: 'checks',
    review: C.items.map((c, i) => ({ ok: C.log[i] >= 1, q: c[0], a: C.t > 1 ? `${c[1]} checks ${c[2]}` : c[1] })),
  });
});

/* ───────────── results ───────────── */

function results({ title, sub, correct, total, half, mode, review }) {
  const full = creditsFor({ grade: state.grade, correct, answered: total, target: total });
  const credits = half ? Math.round(full / 2) : full;
  const s = Classroom.record({ grade: state.grade, correct: Math.round(correct), answered: total, target: total, seconds: (performance.now() - started) / 1000, mode, credits });
  $('[data-r-title]').textContent = title;
  $('[data-r-sub]').textContent = sub;
  $('[data-r-score]').textContent = `${+correct.toFixed(1)}/${total}`;
  $('[data-r-credits]').textContent = `+${fmtNum(s.credits)}`;
  $('[data-r-note]').textContent = correct / total < 0.5
    ? 'Get at least half right to earn credits. Try the Explore map to brush up.'
    : half ? `Quick checks and Bill to Law earn half a round of credits; Trivia Runs and Checks & Balances earn a full round (up to ${fmtNum(creditCap(state.grade))}).` : `A perfect round earns ${fmtNum(creditCap(state.grade))} credits at this grade.`;
  $('[data-r-review]').innerHTML = review.length ? `<h3>Review</h3>${review.map(r => `<div class="rv ${r.ok ? 'ok' : 'no'}"><span>${r.ok ? '✓' : '✗'}</span><div><p>${esc(r.q)}</p><b>${esc(r.a)}</b></div></div>`).join('')}` : '';
  show('results');
  if (correct / total >= 0.8) { Sfx.win(); confetti({ colors: ['#ff5c7a', '#ffffff', '#5b8cff', '#ffd35e'] }); }
}
$('[data-again]').addEventListener('click', () => again?.());

renderHome();
show('home');
