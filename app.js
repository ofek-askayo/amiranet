'use strict';
/* Amiranet prep app: practice, full exam simulation, vocabulary, experimental, notes. All state lives in localStorage. */

const KEY = 'amiranet.v1';
const DAY = 864e5;
const S = Object.assign({ seen: {}, vocab: {}, notes: [], history: [], usedExam: [], exam: null, writings: [] },
  JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const D = {};
const $app = document.getElementById('app');
let tick = null;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const perm = n => shuffle([...Array(n).keys()]);
const fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const TYPES = { sc: 'השלמת משפטים', rs: 'ניסוח מחדש', rc: 'הבנת הנקרא', gr: 'דקדוק בהקשר' };
const SECTIONS = [['sc', 4, 4], ['sc', 4, 4], ['rc', 5, 15], ['rs', 3, 6], ['rs', 3, 6], ['sc', 4, 4]];
const show = html => { clearInterval(tick); $app.innerHTML = html; window.scrollTo(0, 0); };
const hdr = (title, back = 'home') => `<div class="top"><button class="back" onclick="A.${back}()">→ חזרה</button><b>${title}</b><span></span></div>`;

function markSeen(id, ok) { S.seen[id] = { n: (S.seen[id]?.n || 0) + 1, last: Date.now(), ok }; }

/* ---------- selection: unseen first, then old mistakes, then old successes; vary skill and topic ---------- */
function priority(id) {
  const s = S.seen[id], age = s ? Date.now() - s.last : 0;
  if (!s) return 0;
  if (!s.ok && age > 2 * DAY) return 1;
  if (s.ok && age > 7 * DAY) return 2;
  return s.ok ? 4 : 3;
}
function pickVaried(list, n) {
  const ranked = shuffle(list).sort((a, b) => priority(a.id) - priority(b.id));
  const out = [];
  while (out.length < n && ranked.length) {
    const prev = out[out.length - 1];
    let k = prev ? ranked.findIndex(q => q.skill !== prev.skill && q.topic !== prev.topic) : 0;
    if (k < 0 || k > 6) k = 0;
    out.push(ranked.splice(k, 1)[0]);
  }
  return out;
}
const practicePool = t => (D[t] || []).filter(q => q.pool !== 'exam');

/* ---------- home ---------- */
function home() {
  const open = S.exam && !S.exam.done;
  const last = S.history[S.history.length - 1];
  show(`<h1>הכנה לאמירנט</h1>
  <p class="mute">${last ? `מבחן אחרון: <b>${last.score}</b> (הערכה) · ` : ''}מבחנים חדשים במאגר: <b>${freshExams()}</b></p>
  ${open ? `<div class="card"><b>יש מבחן פתוח.</b><div class="row"><button class="btn" onclick="A.resume()">להמשיך</button><button class="btn ghost" onclick="A.dropExam()">לבטל אותו</button></div></div>` : ''}
  <div class="grid">
    <button class="tile" onclick="A.practiceMenu()"><span class="ic">✏️</span><b>תרגול</b><small>קצר, עם הסבר אחרי כל שאלה</small></button>
    <button class="tile" onclick="A.examIntro()"><span class="ic">🎯</span><b>מבחן מלא</b><small>זמן אמיתי, ציון בסוף</small></button>
    <button class="tile" onclick="A.vocab()"><span class="ic">📚</span><b>מילים</b><small>כרטיסיות וחידון</small></button>
    <button class="tile" onclick="A.tips()"><span class="ic">💡</span><b>שיטות ודגשים</b><small>איך פותרים כל סוג</small></button>
    <button class="tile" onclick="A.notes()"><span class="ic">📝</span><b>הדגשים שלי</b><small>מה לשפר באפליקציה</small></button>
    <button class="tile" onclick="A.stats()"><span class="ic">📊</span><b>התקדמות</b><small>מה תרגלתי, מה נשאר</small></button>
    <button class="tile wide" onclick="A.expMenu()"><span class="ic">🧪</span><b>פרקים ניסיוניים</b><small>דקדוק, יצירת מילים, חיבור קצר (כמעט לא נספרים)</small></button>
  </div>`);
}

/* ---------- practice ---------- */
let P = null;
function practiceMenu() {
  const c = t => practicePool(t).filter(q => !S.seen[q.id]).length;
  const rcNew = practicePool('rc').filter(p => !p.qs.some((_, i) => S.seen[p.id + '.' + i])).length;
  show(`${hdr('תרגול')}
  <div class="card"><h3>השלמת משפטים</h3><p class="mute">${c('sc')} חדשות</p>
    <div class="row"><button class="btn" onclick="A.practice('sc',5)">5 שאלות</button><button class="btn sec" onclick="A.practice('sc',10)">10 שאלות</button></div></div>
  <div class="card"><h3>ניסוח מחדש</h3><p class="mute">${c('rs')} חדשות</p>
    <div class="row"><button class="btn" onclick="A.practice('rs',3)">3 שאלות</button><button class="btn sec" onclick="A.practice('rs',6)">6 שאלות</button></div></div>
  <div class="card"><h3>הבנת הנקרא</h3><p class="mute">${rcNew} קטעים חדשים</p>
    <button class="btn" onclick="A.practice('rc',1)">קטע אחד ו-5 שאלות</button></div>
  <div class="card"><h3>מעורב</h3><p class="mute">השלמה וניסוח מחדש יחד</p>
    <button class="btn" onclick="A.practice('mix',8)">8 שאלות</button></div>
  <label class="row mute"><input type="checkbox" id="pace" ${S.pace ? 'checked' : ''} onchange="A.setPace(this.checked)"> להציג שעון בקצב המבחן (דקה להשלמה, 2 דקות לניסוח מחדש)</label>`);
}
function practice(type, n) {
  let items;
  if (type === 'rc') {
    const ps = practicePool('rc').sort((a, b) => Math.min(...a.qs.map((_, i) => priority(a.id + '.' + i))) - Math.min(...b.qs.map((_, i) => priority(b.id + '.' + i))) || Math.random() - .5);
    if (!ps.length) return alert('אין עדיין קטעים');
    const p = ps[0];
    items = p.qs.map((q, i) => ({ ...q, id: p.id + '.' + i, t: 'rc', passage: p }));
  } else if (type === 'mix') {
    items = shuffle([...pickVaried(practicePool('sc'), Math.ceil(n * .6)).map(q => ({ ...q, t: 'sc' })), ...pickVaried(practicePool('rs'), Math.floor(n * .4)).map(q => ({ ...q, t: 'rs' }))]);
  } else if (type === 'gr') {
    items = pickVaried(D.exp.grammar, n).map(q => ({ ...q, t: 'gr' }));
  } else {
    items = pickVaried(practicePool(type), n).map(q => ({ ...q, t: type }));
  }
  P = { type, items: items.map(q => ({ q, order: perm(q.o.length) })), i: 0, picked: null, right: 0 };
  practiceQ();
}
function practiceQ() {
  const it = P.items[P.i], q = it.q, done = P.picked !== null;
  const ok = done && it.order[P.picked] === q.a;
  const opts = it.order.map((oi, k) => {
    let cls = '';
    if (done) cls = oi === q.a ? 'ok' : (k === P.picked ? 'bad' : '');
    return `<button class="opt ${cls}" ${done ? 'disabled' : ''} onclick="A.pick(${k})"><span class="n">(${k + 1})</span><span>${esc(q.o[oi])}</span></button>`;
  }).join('');
  const sec = { sc: 60, rs: 120, rc: 180, gr: 60 }[q.t];
  show(`${hdr(`${TYPES[q.t]} · ${P.i + 1}/${P.items.length}`, 'practiceMenu')}
  ${S.pace && !done ? `<p class="mute">זמן בקצב המבחן: <span class="clock" id="pclock">${fmt(sec * 1000)}</span></p>` : ''}
  ${q.t === 'rc' ? passageHtml(q.passage) : ''}
  ${stemHtml(q, done ? q.o[it.order[P.picked]] : null)}
  ${opts}
  ${done ? `<div class="fb ${ok ? 'ok' : 'bad'}"><b>${ok ? '✔ נכון!' : '✘ לא נכון.'}</b> התשובה הנכונה:<div class="en">${esc(q.o[q.a])}</div><p>${esc(q.ex || '')}</p></div>
    ${q.tip ? `<div class="tip">💡 ${esc(q.tip)}</div>` : ''}
    <button class="btn block" onclick="A.nextP()">${P.i + 1 < P.items.length ? 'לשאלה הבאה' : 'לסיכום'}</button>` : ''}`);
  if (S.pace && !done) { const end = Date.now() + sec * 1000; tick = setInterval(() => { const el = document.getElementById('pclock'); if (!el) return; const left = end - Date.now(); el.textContent = fmt(left); el.classList.toggle('low', left < 15000); }, 500); }
}
function stemHtml(q, filled) {
  if (q.t === 'sc') {
    const blank = filled ? `<u><b>${esc(filled)}</b></u>` : '_______';
    return `<div class="card en">${esc(q.q).replace('____', blank)}</div>`;
  }
  if (q.t === 'rs') return `<div class="card"><p class="mute">בחרי את המשפט שהכי קרוב במשמעות למשפט:</p><p class="en">${esc(q.q)}</p></div>`;
  return `<div class="card en">${esc(q.q).replace('____', filled ? `<u><b>${esc(filled)}</b></u>` : '_______')}</div>`;
}
function passageHtml(p) {
  return `<details open class="card"><summary><b>הקטע</b> <span class="mute">(לחצי כדי להסתיר)</span></summary>
  <div class="passage en">${p.title ? `<b>${esc(p.title)}</b>` : ''}${p.text.map((t, i) => `<p><small>(${i + 1})</small> ${esc(t)}</p>`).join('')}</div></details>`;
}
function pick(k) {
  if (P.picked !== null) return;
  P.picked = k;
  const it = P.items[P.i], ok = it.order[k] === it.q.a;
  if (ok) P.right++;
  markSeen(it.q.id, ok); save();
  practiceQ();
}
function nextP() {
  P.i++; P.picked = null;
  if (P.i < P.items.length) return practiceQ();
  const wrong = P.items.length - P.right;
  show(`${hdr('סיכום תרגול', 'practiceMenu')}
  <div class="card"><div class="big">${P.right}/${P.items.length}</div>
  <p style="text-align:center">${wrong === 0 ? 'מושלם! 🎉' : P.right / P.items.length >= .7 ? 'יפה מאוד! השאלות שטעית בהן יחזרו בעוד כמה ימים.' : 'זה בדיוק בשביל זה מתרגלים. השאלות שטעית בהן יחזרו בעוד כמה ימים.'}</p></div>
  <button class="btn block" onclick="A.practice('${P.type}', ${P.type === 'rc' ? 1 : P.items.length})">עוד סט</button>
  <button class="btn sec block" onclick="A.tips()">💡 לשיטות ולדגשים</button>`);
}

/* ---------- full exam ---------- */
function examUnused(t) { return (D[t] || []).filter(q => q.pool === 'exam' && !S.usedExam.includes(q.id)); }
function freshExams() {
  if (!D.sc) return 0;
  return Math.min(Math.floor(examUnused('sc').length / 12), Math.floor(examUnused('rs').length / 6), examUnused('rc').length);
}
function examIntro() {
  const f = freshExams();
  show(`${hdr('מבחן מלא')}
  <div class="card"><p>סימולציה של הבחינה: 6 פרקים עם הזמן האמיתי.</p>
  <table class="rv"><tr><th>פרק</th><th>סוג</th><th>שאלות</th><th>זמן</th></tr>
  ${SECTIONS.map(([t, n, m], i) => `<tr><td>${i + 1}</td><td>${TYPES[t]}</td><td>${n}</td><td>${m} דק'</td></tr>`).join('')}</table>
  <ul class="tips">
    <li>בתוך פרק אפשר לעבור בין שאלות, לשנות תשובות ולסמן 📌 שאלה כדי לחזור אליה.</li>
    <li>כשהזמן של פרק נגמר, עוברים לבא אוטומטית ואי אפשר לחזור. שאלה בלי תשובה = טעות, אז תמיד לנחש.</li>
    <li>"לפרק הבא" נפתח רק כשענית על הכל. זמן שנשאר לא עובר הלאה.</li>
    <li>המבחן מתאים את הקושי אלייך אחרי כל פרק, כמו במבחן האמיתי.</li>
    <li>ציון ותחקיר רק בסוף. כ-40 דקות, אז כדאי מקום שקט.</li>
  </ul>
  ${f ? `<p class="mute">נשארו ${f} מבחנים חדשים.</p><button class="btn block" onclick="A.startExam()">להתחיל מבחן</button>`
      : `<p><b>נגמרו המבחנים החדשים.</b> שלחי לנו דגש ונכין עוד. בינתיים אפשר מבחן חוזר עם שאלות שכבר ראית.</p><button class="btn sec block" onclick="A.startExam(true)">מבחן חוזר</button>`}
  </div>`);
}
function startExam(repeat) {
  S.exam = { level: 2, k: -1, secs: [], repeat: !!repeat, done: false, start: Date.now() };
  nextSection();
}
function examPick(t, n, level, taken) {
  let pool = (D[t] || []).filter(q => q.pool === 'exam' && !taken.has(q.id));
  if (!S.exam.repeat) pool = pool.filter(q => !S.usedExam.includes(q.id));
  if (pool.length < (t === 'rc' ? 1 : n)) pool = (D[t] || []).filter(q => !taken.has(q.id)); // last resort: borrow from practice
  const ranked = shuffle(pool).sort((a, b) => Math.abs(a.lvl - level) - Math.abs(b.lvl - level));
  if (t === 'rc') return ranked.slice(0, 1);
  const cut = Math.abs(ranked[Math.min(n, ranked.length) - 1].lvl - level);
  return pickVaried(ranked.filter(q => Math.abs(q.lvl - level) <= cut), n);
}
function nextSection() {
  const E = S.exam;
  if (E.k >= 0) {
    const s = E.secs[E.k], r = s.items.filter((it, i) => s.ans[i] !== null && it.order[s.ans[i]] === itemQ(it).a).length / s.items.length;
    E.level = Math.max(1, Math.min(3, E.level + (r >= .75 ? 1 : r < .5 ? -1 : 0)));
  }
  E.k++;
  if (E.k >= SECTIONS.length) return finishExam();
  const [t, n, m] = SECTIONS[E.k];
  const taken = new Set(E.secs.flatMap(s => s.items.map(it => it.src)));
  const picked = examPick(t, n, E.level, taken);
  let items;
  if (t === 'rc') items = picked[0].qs.map((q, i) => ({ src: picked[0].id, qi: i, t, order: perm(q.o.length) }));
  else items = picked.map(q => ({ src: q.id, t, order: perm(q.o.length) }));
  E.secs.push({ t, lvl: E.level, items, ans: items.map(() => null), flags: items.map(() => false), end: Date.now() + m * 60e3, cur: 0 });
  save(); examView();
}
function itemQ(it) {
  if (it.t === 'rc') { const p = D.rc.find(x => x.id === it.src); return { ...p.qs[it.qi], t: 'rc', passage: p, id: p.id + '.' + it.qi }; }
  return { ...D[it.t].find(x => x.id === it.src), t: it.t };
}
function examView() {
  const E = S.exam, s = E.secs[E.k], it = s.items[s.cur], q = itemQ(it);
  if (Date.now() >= s.end) return nextSection();
  const all = s.ans.every(a => a !== null);
  const opts = it.order.map((oi, k) => `<button class="opt ${s.ans[s.cur] === k ? 'sel' : ''}" onclick="A.eAns(${k})"><span class="n">(${k + 1})</span><span>${esc(q.o[oi])}</span></button>`).join('');
  show(`<div class="ex-head">
    <div class="row sp"><b>פרק ${E.k + 1} מתוך ${SECTIONS.length} · ${TYPES[s.t]}</b>
      <span class="row"><span class="clock" id="eclock" style="${S.hideClock ? 'visibility:hidden' : ''}">${fmt(s.end - Date.now())}</span><button class="btn ghost" onclick="A.toggleClock()">${S.hideClock ? '⏱ הצג' : '⏱ הסתר'}</button></span></div>
    <div class="ruler">${SECTIONS.map((_, i) => `<span class="${i < E.k ? 'done' : i === E.k ? 'cur' : ''}"></span>`).join('')}</div>
    <div class="qnums">${s.items.map((_, i) => `<button class="${s.ans[i] !== null ? 'ans' : ''} ${i === s.cur ? 'cur' : ''}" onclick="A.eGo(${i})">${i + 1}${s.flags[i] ? '<span class="fl">📌</span>' : ''}</button>`).join('')}</div>
  </div>
  ${s.t === 'rc' ? passageHtml(q.passage) : ''}
  ${stemHtml(q, s.ans[s.cur] !== null && s.t === 'sc' ? q.o[it.order[s.ans[s.cur]]] : null)}
  ${opts}
  <div class="row sp">
    <button class="btn ghost" onclick="A.eFlag()">${s.flags[s.cur] ? '📌 הסר סימון' : '📌 סמני לחזרה'}</button>
    <span class="row">${s.cur > 0 ? `<button class="btn sec" onclick="A.eGo(${s.cur - 1})">הקודמת</button>` : ''}${s.cur < s.items.length - 1 ? `<button class="btn sec" onclick="A.eGo(${s.cur + 1})">הבאה</button>` : ''}</span>
  </div>
  <button class="btn block" ${all ? '' : 'disabled'} onclick="A.eNextSec()">${E.k < SECTIONS.length - 1 ? 'לפרק הבא ←' : 'לסיום המבחן'}</button>
  ${all ? '' : '<p class="mute" style="text-align:center">הכפתור נפתח כשעונים על כל השאלות בפרק</p>'}
  <button class="btn ghost block" onclick="A.home()">יציאה לדף הבית (המבחן נשמר, אבל השעון ממשיך)</button>`);
  tick = setInterval(() => {
    const left = s.end - Date.now(), el = document.getElementById('eclock');
    if (left <= 0) { clearInterval(tick); return nextSection(); }
    if (el) { el.textContent = fmt(left); el.classList.toggle('low', left < 60000); }
  }, 500);
}
function finishExam() {
  const E = S.exam;
  let pts = 0, n = 0;
  const by = { sc: [0, 0], rs: [0, 0], rc: [0, 0] };
  E.secs.forEach(s => s.items.forEach((it, i) => {
    const q = itemQ(it), ok = s.ans[i] !== null && it.order[s.ans[i]] === q.a;
    n++; by[s.t][1]++; if (ok) { by[s.t][0]++; pts += q.lvl || s.lvl || 2; }
    markSeen(q.id, ok);
  }));
  // Rough estimate only: correct answers weighted by difficulty, mapped to 50–150.
  const score = Math.round(50 + 100 * pts / (3 * n));
  E.done = true; E.score = score;
  if (!E.repeat) E.secs.forEach(s => s.items.forEach(it => { if (!S.usedExam.includes(it.src)) S.usedExam.push(it.src); }));
  S.history.push({ date: Date.now(), score, by, repeat: E.repeat });
  save(); examResult();
}
function examResult() {
  const E = S.exam, h = S.history[S.history.length - 1];
  show(`${hdr('תוצאות המבחן')}
  <div class="card"><div class="big">${E.score}</div><p class="mute" style="text-align:center">ציון משוער בסולם 50–150. זו הערכה גסה, לא הציון הרשמי.</p>
  <table class="rv">${Object.entries(h.by).map(([t, [c, all]]) => `<tr><td>${TYPES[t]}</td><td>${c}/${all}</td></tr>`).join('')}</table></div>
  <h2>תחקיר</h2>
  ${E.secs.map((s, si) => `<div class="card"><h3>פרק ${si + 1}: ${TYPES[s.t]}</h3>
    ${s.t === 'rc' ? passageHtml(itemQ(s.items[0]).passage) : ''}
    ${s.items.map((it, i) => { const q = itemQ(it), mine = s.ans[i] === null ? null : it.order[s.ans[i]], ok = mine === q.a;
      return `<div class="fb ${ok ? 'ok' : 'bad'}"><div class="en">${i + 1}. ${esc(q.q).replace('____', '_______')}</div>
      ${ok ? `<p>✔ <span class="en">${esc(q.o[q.a])}</span></p>` : `<p>✘ ענית: <span class="en">${mine === null ? '—' : esc(q.o[mine])}</span><br>✔ נכון: <span class="en">${esc(q.o[q.a])}</span></p>`}
      <p class="mute">${esc(q.ex || '')}</p></div>`; }).join('')}</div>`).join('')}
  <button class="btn block" onclick="A.home()">לדף הבית</button>`);
}

/* ---------- vocabulary (Leitner boxes) ---------- */
const BOX_DAYS = [0, 1, 2, 4, 8, 16];
let V = null;
function vocab() {
  const g = D.vocab.groups.map(gr => {
    const ws = D.vocab.words.filter(w => w.g === gr.id), known = ws.filter(w => (S.vocab[w.w]?.box || 0) >= 3).length;
    return `<div class="card"><div class="row sp"><b>${esc(gr.name)}</b><span class="mute">${known}/${ws.length}</span></div>
      <p class="mute">${esc(gr.desc)}</p><div class="bar"><i style="width:${ws.length ? 100 * known / ws.length : 0}%"></i></div>
      <div class="row"><button class="btn" onclick="A.flash('${gr.id}')">כרטיסיות</button><button class="btn sec" onclick="A.vquiz('${gr.id}')">חידון</button><button class="btn ghost" onclick="A.vlist('${gr.id}')">רשימה</button></div></div>`;
  }).join('');
  show(`${hdr('מילים')}<p class="mute">"יודעת" = מילה בקופסה 3 ומעלה. מילה שאת יודעת חוזרת אחרי יותר ויותר ימים, ומילה שלא חוזרת מהר.</p>
  <div class="card"><b>הכל מעורב</b><div class="row"><button class="btn" onclick="A.flash('all')">כרטיסיות</button><button class="btn sec" onclick="A.vquiz('all')">חידון</button></div></div>${g}`);
}
function dueWords(g, n) {
  const now = Date.now();
  const ws = D.vocab.words.filter(w => g === 'all' || w.g === g);
  const due = shuffle(ws.filter(w => S.vocab[w.w] && S.vocab[w.w].next <= now)).sort((a, b) => S.vocab[a.w].box - S.vocab[b.w].box);
  const fresh = ws.filter(w => !S.vocab[w.w]);
  const later = shuffle(ws.filter(w => S.vocab[w.w] && S.vocab[w.w].next > now)).sort((a, b) => S.vocab[a.w].next - S.vocab[b.w].next);
  return [...due, ...fresh, ...later].slice(0, n);
}
function grade(w, ok) {
  const v = S.vocab[w] || { box: 0 };
  v.box = ok ? Math.min(5, v.box + 1) : 0;
  v.next = Date.now() + BOX_DAYS[v.box] * DAY;
  S.vocab[w] = v; save();
}
function flash(g) { V = { g, list: dueWords(g, 12), i: 0, flip: false, again: [] }; flashView(); }
function flashView() {
  if (V.i >= V.list.length) {
    if (V.again.length) { V.list = V.again; V.again = []; V.i = 0; }
    else return show(`${hdr('כרטיסיות', 'vocab')}<div class="card"><div class="big">✔</div><p style="text-align:center">סיימת סבב!</p></div><button class="btn block" onclick="A.flash('${V.g}')">עוד סבב</button>`);
  }
  const w = V.list[V.i];
  show(`${hdr(`כרטיסיות · ${V.i + 1}/${V.list.length}`, 'vocab')}
  <div class="card flash" onclick="A.flip()"><div class="w">${esc(w.w)}</div>
  ${V.flip ? `<p style="font-size:1.3rem;margin-top:10px">${esc(w.he)}</p>${w.ex ? `<p class="en mute">${esc(w.ex)}</p>` : ''}` : '<p class="mute">לחצי כדי לראות פירוש</p>'}</div>
  ${V.flip ? `<div class="grid"><button class="btn sec" onclick="A.fgrade(false)">✘ עוד לא</button><button class="btn" onclick="A.fgrade(true)">✔ יודעת</button></div>` : ''}`);
}
function vquiz(g) {
  const ws = dueWords(g, 10);
  V = { g, quiz: ws.map(w => { const pool = D.vocab.words.filter(x => x.he !== w.he && (x.g === w.g || g === 'all')); return { w, opts: shuffle([w.he, ...shuffle(pool).slice(0, 3).map(x => x.he)]) }; }), i: 0, picked: null, right: 0 };
  vquizView();
}
function vquizView() {
  if (V.i >= V.quiz.length) return show(`${hdr('חידון מילים', 'vocab')}<div class="card"><div class="big">${V.right}/${V.quiz.length}</div></div><button class="btn block" onclick="A.vquiz('${V.g}')">עוד חידון</button>`);
  const it = V.quiz[V.i], done = V.picked !== null;
  show(`${hdr(`חידון מילים · ${V.i + 1}/${V.quiz.length}`, 'vocab')}
  <div class="card flash"><div class="w">${esc(it.w.w)}</div>${done && it.w.ex ? `<p class="en mute">${esc(it.w.ex)}</p>` : ''}</div>
  ${it.opts.map((o, k) => `<button class="opt ${done ? (o === it.w.he ? 'ok' : k === V.picked ? 'bad' : '') : ''}" style="direction:rtl;text-align:right;font-family:inherit" ${done ? 'disabled' : ''} onclick="A.vpick(${k})">${esc(o)}</button>`).join('')}
  ${done ? `<button class="btn block" onclick="A.vnext()">הבאה</button>` : ''}`);
}
function vlist(g) {
  const gr = D.vocab.groups.find(x => x.id === g);
  show(`${hdr(esc(gr.name), 'vocab')}<div class="card"><table class="rv">${D.vocab.words.filter(w => w.g === g).map(w => `<tr><td class="en"><b>${esc(w.w)}</b></td><td>${esc(w.he)}</td></tr>`).join('')}</table></div>`);
}

/* ---------- experimental ---------- */
let W = null;
function expMenu() {
  show(`${hdr('פרקים ניסיוניים')}
  <p class="mute">בבחינה האמיתית יש בסוף פרקים ניסיוניים שכמעט לא משפיעים על הציון (תשובה נכונה יכולה להוסיף נקודה או שתיים). כדאי להכיר, לא להשקיע בהם הרבה.</p>
  <div class="card"><h3>דקדוק בהקשר</h3><button class="btn" onclick="A.practice('gr',5)">5 שאלות</button></div>
  <div class="card"><h3>יצירת מילים</h3><p class="mute">מקלידים את צורת המילה הנכונה.</p><button class="btn" onclick="A.wf()">5 שאלות</button></div>
  <div class="card"><h3>חיבור קצר (12 דקות)</h3><p class="mute">כותבים באנגלית, ואפשר לשלוח לנו לבדיקה.</p><button class="btn" onclick="A.writing()">להתחיל</button></div>`);
}
function wf() { W = { list: pickVaried(D.exp.wordform, 5), i: 0, res: null, right: 0 }; wfView(); }
function wfView() {
  if (W.i >= W.list.length) return show(`${hdr('יצירת מילים', 'expMenu')}<div class="card"><div class="big">${W.right}/${W.list.length}</div></div><button class="btn block" onclick="A.wf()">עוד</button>`);
  const q = W.list[W.i];
  show(`${hdr(`יצירת מילים · ${W.i + 1}/${W.list.length}`, 'expMenu')}
  <div class="card"><p class="mute">השלימי את המילה בצורה הנכונה של: <b class="en">${esc(q.base)}</b></p><p class="en">${esc(q.q).replace('____', '_______')}</p></div>
  <input type="text" id="wfin" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" ${W.res ? 'disabled' : ''} value="${W.res ? esc(W.res.v) : ''}">
  ${W.res ? `<div class="fb ${W.res.ok ? 'ok' : 'bad'}"><b>${W.res.ok ? '✔ נכון' : '✘ התשובה: '}</b>${W.res.ok ? '' : `<span class="en">${esc(q.a[0])}</span>`}<p>${esc(q.ex || '')}</p></div><button class="btn block" onclick="A.wfNext()">הבאה</button>`
    : `<button class="btn block" onclick="A.wfCheck()">בדיקה</button>`}`);
}
function writing() {
  const p = shuffle(D.exp.writing)[0];
  W = { p, end: Date.now() + 12 * 60e3 };
  show(`${hdr('חיבור קצר', 'expMenu')}
  <div class="card en">${esc(p.prompt)}</div>
  <p class="row sp"><span class="mute">מומלץ 100–150 מילים · <span id="wc">0</span> מילים</span><span class="clock" id="wclock">12:00</span></p>
  <textarea id="wtext" dir="ltr" style="min-height:240px" oninput="document.getElementById('wc').textContent=(this.value.match(/\\S+/g)||[]).length"></textarea>
  <button class="btn block" onclick="A.wDone()">סיימתי</button>`);
  tick = setInterval(() => { const l = W.end - Date.now(), el = document.getElementById('wclock'); if (el) { el.textContent = fmt(l); el.classList.toggle('low', l < 60000); } if (l <= 0) { clearInterval(tick); wDone(); } }, 500);
}
function wDone() {
  const txt = document.getElementById('wtext')?.value || '';
  S.writings.push({ date: Date.now(), prompt: W.p.prompt, text: txt }); save();
  show(`${hdr('חיבור קצר', 'expMenu')}
  <div class="card"><h3>בדיקה עצמית</h3><ul class="tips">
  <li>פתיחה שעונה ישר על השאלה (I believe that… / In my opinion…).</li><li>2 נימוקים, ולכל אחד דוגמה.</li>
  <li>מילות קישור: First, In addition, However, For example, Therefore.</li><li>סיכום של משפט אחד.</li><li>זמנים נכונים, ו-s בגוף שלישי (she works).</li></ul></div>
  <button class="btn block" onclick="A.shareWriting()">📤 לשלוח לבדיקה</button><button class="btn sec block" onclick="A.expMenu()">חזרה</button>`);
}

/* ---------- tips ---------- */
function tips() {
  show(`${hdr('שיטות ודגשים')}
  <div class="card"><h3>✏️ השלמת משפטים (Sentence Completion)</h3><ul class="tips">
  <li><b>קודם משפט, אחר כך תשובות.</b> קראי את כל המשפט ונסי לנחש מילה משלך לפני שאת מסתכלת על האפשרויות.</li>
  <li><b>חפשי מילת קישור:</b> but, although, however, despite = <b>ניגוד</b> → המילה החסרה הפוכה לחלק השני. and, moreover, also = <b>המשך באותו כיוון</b>. because, since, therefore, so = <b>סיבה ותוצאה</b>.</li>
  <li><b>חיובי או שלילי?</b> לפעמים מספיק לדעת אם המילה החסרה "טובה" או "רעה" כדי לפסול שתי תשובות.</li>
  <li><b>פסילה:</b> מוחקים בראש תשובות שבטוח לא מתאימות, ובוחרים מבין מה שנשאר.</li>
  <li><b>מילה לא מוכרת?</b> אל תבחרי אותה רק כי היא נראית "חכמה". בחרי מה שמתאים להיגיון.</li>
  <li><b>זמן:</b> דקה לשאלה. אם נתקעת, מנחשים, מסמנים 📌 וממשיכים.</li></ul></div>
  <div class="card"><h3>🔁 ניסוח מחדש (Restatement)</h3><ul class="tips">
  <li><b>פרקי את המשפט:</b> מי עשה מה? למה? מה התוצאה? מה הקשר בין החלקים (ניגוד/סיבה/תנאי)?</li>
  <li><b>התשובה הנכונה שומרת על כל המשמעות</b>, בלי להוסיף ובלי להוריד. שימי לב למילים קטנות: only, not, never, some, all, most, rarely.</li>
  <li><b>מלכודות:</b> תשובה עם אותן מילים בדיוק אבל משמעות אחרת. תשובה שהופכת סיבה ותוצאה. תשובה שמוסיפה פרט שלא היה.</li>
  <li><b>זמן:</b> 2 דקות לשאלה. אפשר לסמן ולחזור.</li></ul></div>
  <div class="card"><h3>📖 הבנת הנקרא (Reading Comprehension)</h3><ul class="tips">
  <li><b>15 דקות לקטע ו-5 שאלות, כולל הקריאה.</b> לא לקרוא לאט כל מילה.</li>
  <li><b>שיטה:</b> קריאה מהירה של הכותרת, המשפט הראשון בכל פסקה והסוף. אחר כך עוברים לשאלות וחוזרים לפסקה הרלוונטית לכל שאלה.</li>
  <li>השאלות בדרך כלל לפי סדר הקטע. שאלה על "הרעיון המרכזי" או "מטרת הקטע": עונים בסוף.</li>
  <li>התשובה הנכונה כתובה בקטע במילים אחרות. תשובה "נכונה בעולם" אבל לא כתובה בקטע היא מלכודת.</li></ul></div>
  <div class="card"><h3>🎯 לגבי המבחן כולו</h3><ul class="tips">
  <li>אין חיסור על טעות: <b>לא משאירים אף שאלה ריקה.</b></li>
  <li>המבחן אדפטיבי: אם פרק מרגיש קשה, זה סימן שהלך לך טוב בקודם.</li>
  <li>הכי משתלם לשפר: <b>אוצר מילים ומילות קישור</b>. הן חלק גדול מההשלמות ומהניסוח מחדש.</li>
  <li>במרכז הארצי לבחינות יש 3 מבחני תרגול רשמיים בחינם, עם הממשק האמיתי (במחשב, בכרום). כדאי לעשות אותם בשבוע האחרון.</li></ul></div>`);
}

/* ---------- notes, stats, share ---------- */
function notes() {
  show(`${hdr('הדגשים שלי')}
  <p class="mute">כתבי כאן מה לשפר באפליקציה: שאלות שהיו לא ברורות, מה חסר, מה קשה לך. כל כמה ימים לחצי "לשלוח" ונעדכן לפי זה.</p>
  <textarea id="ntext" placeholder="למשל: רוצה יותר שאלות ניגוד / ההסבר בשאלה על X לא היה ברור"></textarea>
  <button class="btn block" onclick="A.addNote()">להוסיף</button>
  ${S.notes.length ? `<button class="btn sec block" onclick="A.shareNotes()">📤 לשלוח את כל הדגשים</button>` : ''}
  ${S.notes.slice().reverse().map((n, i) => `<div class="note">${esc(n.t)}<div class="row sp"><small class="mute">${new Date(n.ts).toLocaleDateString('he-IL')}${n.sent ? ' · נשלח' : ''}</small><button class="btn ghost" onclick="A.delNote(${S.notes.length - 1 - i})">מחיקה</button></div></div>`).join('')}`);
}
function statsText() {
  const acc = t => { const ids = Object.keys(S.seen).filter(id => id.startsWith(t)); const ok = ids.filter(id => S.seen[id].ok).length; return ids.length ? `${ok}/${ids.length}` : '—'; };
  const known = Object.values(S.vocab).filter(v => v.box >= 3).length;
  return `תרגול – השלמה ${acc('sc')}, ניסוח ${acc('rs')}, קריאה ${acc('rc')}, דקדוק ${acc('gr')}\n` +
    `מילים ידועות: ${known}/${D.vocab.words.length}\n` +
    `מבחנים: ${S.history.map(h => h.score).join(', ') || '—'} · מבחנים חדשים שנשארו: ${freshExams()}`;
}
function stats() {
  const line = t => { const all = practicePool(t), seen = all.filter(q => S.seen[q.id]); return `<tr><td>${TYPES[t]}</td><td>${seen.length}/${all.length}</td><td>${seen.length ? Math.round(100 * seen.filter(q => S.seen[q.id].ok).length / seen.length) + '%' : '—'}</td></tr>`; };
  const rcAll = practicePool('rc');
  show(`${hdr('התקדמות')}
  <div class="card"><h3>תרגול</h3><table class="rv"><tr><th></th><th>נראו</th><th>הצלחה (אחרונה)</th></tr>${line('sc')}${line('rs')}
  <tr><td>${TYPES.rc}</td><td>${rcAll.filter(p => p.qs.some((_, i) => S.seen[p.id + '.' + i])).length}/${rcAll.length} קטעים</td><td></td></tr></table></div>
  <div class="card"><h3>מבחנים</h3><p>נשארו <b>${freshExams()}</b> מבחנים חדשים.</p>
  ${S.history.length ? `<table class="rv">${S.history.map(h => `<tr><td>${new Date(h.date).toLocaleDateString('he-IL')}</td><td><b>${h.score}</b>${h.repeat ? ' (חוזר)' : ''}</td><td class="mute">${Object.entries(h.by).map(([t, [c, a]]) => `${TYPES[t]} ${c}/${a}`).join(' · ')}</td></tr>`).join('')}</table>` : '<p class="mute">עוד אין מבחנים.</p>'}</div>
  <div class="card"><h3>מילים</h3><p>${Object.values(S.vocab).filter(v => v.box >= 3).length} ידועות מתוך ${D.vocab.words.length}</p></div>`);
}
async function shareText(text) {
  try { if (navigator.share) { await navigator.share({ text }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText(text); alert('הועתק. אפשר להדביק בוואטסאפ.'); } catch (e) { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); }
  return true;
}

/* ---------- actions ---------- */
window.A = {
  home, practiceMenu, practice, pick, nextP, examIntro, startExam, vocab, flash, vquiz, vlist, tips, notes, stats, expMenu, wf, writing, wDone,
  setPace(v) { S.pace = v; save(); },
  resume() { const E = S.exam; if (!E || E.done) return home(); if (E.k < 0) return nextSection(); examView(); },
  dropExam() { if (confirm('לבטל את המבחן הפתוח?')) { S.exam = null; save(); home(); } },
  toggleClock() { S.hideClock = !S.hideClock; save(); examView(); },
  eAns(k) { const s = S.exam.secs[S.exam.k]; s.ans[s.cur] = k; save(); examView(); },
  eGo(i) { S.exam.secs[S.exam.k].cur = i; save(); examView(); },
  eFlag() { const s = S.exam.secs[S.exam.k]; s.flags[s.cur] = !s.flags[s.cur]; save(); examView(); },
  eNextSec() { const s = S.exam.secs[S.exam.k], left = Math.round((s.end - Date.now()) / 60000); if (confirm(`לעבור לפרק הבא? אי אפשר לחזור לפרק הזה${left > 0 ? ` (נשארו בערך ${left} דק')` : ''}.`)) nextSection(); },
  flip() { V.flip = !V.flip; flashView(); },
  fgrade(ok) { const w = V.list[V.i]; grade(w.w, ok); if (!ok) V.again.push(w); V.i++; V.flip = false; flashView(); },
  vpick(k) { if (V.picked !== null) return; V.picked = k; const it = V.quiz[V.i], ok = it.opts[k] === it.w.he; if (ok) V.right++; grade(it.w.w, ok); vquizView(); },
  vnext() { V.i++; V.picked = null; vquizView(); },
  wfCheck() { const q = W.list[W.i], v = document.getElementById('wfin').value.trim(); const ok = q.a.some(a => a.toLowerCase() === v.toLowerCase()); W.res = { v, ok }; if (ok) W.right++; markSeen(q.id, ok); save(); wfView(); },
  wfNext() { W.i++; W.res = null; wfView(); },
  addNote() { const t = document.getElementById('ntext').value.trim(); if (!t) return; S.notes.push({ t, ts: Date.now() }); save(); notes(); },
  delNote(i) { if (confirm('למחוק את הדגש?')) { S.notes.splice(i, 1); save(); notes(); } },
  async shareNotes() {
    const text = '📝 דגשים מאפליקציית האמירנט\n\n' + S.notes.map(n => `• ${n.t}${n.sent ? ' (נשלח כבר)' : ''}`).join('\n') + '\n\n📊 ' + statsText();
    if (await shareText(text)) { S.notes.forEach(n => n.sent = true); save(); notes(); }
  },
  shareWriting() { const w = S.writings[S.writings.length - 1]; shareText(`✍️ חיבור לבדיקה\n\nTask: ${w.prompt}\n\n${w.text}`); }
};

/* ---------- boot ---------- */
(async function boot() {
  try {
    const names = ['vocab', 'sc', 'rs', 'rc', 'exp'];
    const res = await Promise.all(names.map(n => fetch(`data/${n}.json`).then(r => r.json())));
    names.forEach((n, i) => D[n] = res[i]);
  } catch (e) { $app.innerHTML = '<p class="loading">שגיאה בטעינת התוכן. נסי לרענן.</p>'; return; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  home();
})();
