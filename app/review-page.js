// The review page (review.html): the instructor goes through the drafts one by one and copies the answers.
// The answers stay on the device. This page is not linked from the app.
import { PARTS, answerOf, doneIn, isDone, mark, nextOpen, report } from './review.js';
import { VERSION } from './version.js';

const STORE = 'logbook-codes-review';
const $ = id => document.getElementById(id);
const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABELS = { ok: 'Correct', change: 'Change', unfinished: 'Change, not explained yet', again: 'Look again' };

let answers = {};
try { answers = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* starts empty */ }
let saved = true;
let part = null;
let index = 0;

const item = () => part.items[index];

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(answers));
    saved = true;
  } catch {
    saved = false;
  }
}

function render() {
  const total = PARTS.reduce((n, p) => n + p.items.length, 0);
  const done = PARTS.reduce((n, p) => n + doneIn(p, answers), 0);
  $('progress').textContent = `${done} of ${total} done`;
  $('overview').hidden = !part;
  if (part) renderItem(); else renderOverview(done);
}

function renderOverview(done) {
  const parts = PARTS.map(p => {
    const n = doneIn(p, answers);
    const rows = p.items.map((i, at) => {
      const a = answerOf(i, answers);
      return `<button type="button" class="suggestion" data-do="open" data-part="${p.id}" data-at="${at}"><span>${esc(i.title)}</span><i>${LABELS[a] || ''}</i></button>`;
    }).join('');
    const go = n === p.items.length ? '<p class="note">All done. Thank you!</p>'
      : `<button type="button" class="primary" data-do="go" data-part="${p.id}">${n ? 'Continue' : 'Start'}</button>`;
    return `<section class="card"><div class="head"><h2>${p.title}</h2><span>${n} of ${p.items.length}</span></div>
      <p class="note">${esc(p.help)}</p>${go}<details><summary>Show the list</summary>${rows}</details></section>`;
  }).join('');
  $('page').innerHTML = `<p>Look at each item and tap <b>Correct</b> or <b>Change</b>. You can stop at any time and go on later in the same browser.</p>
    ${saved ? '' : '<p class="card attention">This browser does not keep your answers. Copy them before you close the page.</p>'}
    ${PARTS.length ? parts : '<p>Nothing to review at the moment.</p>'}`;
  $('bar').innerHTML = `<button type="button" class="primary" data-do="copy" ${done ? '' : 'disabled'}>Copy my answers</button>
    <p class="note">Then paste them in a message. You can send a part now and the rest later.</p>`;
}

function renderBlock(b) {
  const body = b.text ? `<p>${esc(b.text)}</p>`
    : b.list ? `<ul>${b.list.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
      : `<dl>${b.codes.map(([code, text]) => `<div><dt>${esc(code)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>`;
  return `<div class="family"><h3>${b.heading}</h3>${body}</div>`;
}

function renderItem() {
  const i = item();
  const a = answers[i.id];
  const kind = answerOf(i, answers);
  const change = kind === 'change' || kind === 'unfinished';
  const old = kind === 'again' ? `<p class="card attention">This item changed after your answer. Please look again.${a.note ? ` You wrote: ${esc(a.note)}` : ''}</p>` : '';
  $('page').innerHTML = `<div class="head steps">
      <button type="button" class="plain" data-do="step" data-by="-1" ${index ? '' : 'disabled'}>Previous</button>
      <span>${index + 1} of ${part.items.length}</span>
      <button type="button" class="plain" data-do="step" data-by="1" ${index < part.items.length - 1 ? '' : 'disabled'}>Skip</button>
    </div>
    <p class="note">${esc(part.help)}</p>${old}
    <section class="card"><h2>${esc(i.title)}</h2><h3>${esc(i.sub)}</h3>
      ${i.blocks.length ? i.blocks.map(renderBlock).join('') : '<p class="note">The app gives no code for this.</p>'}</section>
    ${change ? `<label class="field">What should change?<textarea id="note" rows="4"></textarea></label>
      <p class="note">For example: remove 61.105(b)(12). Please write no student names.</p>` : ''}`;
  if (change) $('note').value = a.note;
  $('bar').innerHTML = `<div class="options">
      <button type="button" class="option" data-do="ok" aria-pressed="${kind === 'ok'}"><b>Correct</b></button>
      <button type="button" class="option" data-do="change" aria-pressed="${change}"><b>Change</b></button>
    </div>${change ? '<button type="button" class="primary" data-do="next">Next</button>' : ''}`;
}

function open(p, at) {
  part = p;
  index = at;
  render();
  scrollTo(0, 0);
}

// After an answer: the next item without one, or the overview when the part is done.
function next() {
  const at = nextOpen(part, answers, index);
  if (at < 0 || at === index) open(null, 0); else open(part, at);
}

async function copy(button) {
  const text = report(answers, VERSION);
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = 'Copy my answers'; }, 1500);
  } catch {
    $('page').innerHTML = '<label class="field">Copying did not work. Select this text and copy it yourself.<textarea id="note" rows="14" readonly></textarea></label>';
    $('note').value = text;
    $('note').select();
    $('overview').hidden = false;
  }
}

const actions = {
  overview: () => open(null, 0),
  go: d => { const p = PARTS.find(x => x.id === d.part); open(p, nextOpen(p, answers)); },
  open: d => open(PARTS.find(x => x.id === d.part), Number(d.at)),
  step: d => open(part, index + Number(d.by)),
  ok: () => { answers[item().id] = { ok: true, note: '', mark: mark(item()) }; save(); next(); },
  change: () => {
    answers[item().id] = { ok: false, note: answers[item().id]?.note || '', mark: mark(item()) };
    save();
    render();
    $('note').focus();
    $('note').scrollIntoView({ block: 'center' });
  },
  next: () => (isDone(item(), answers) ? next() : $('note').focus()),
};

document.addEventListener('click', e => {
  const button = e.target.closest('[data-do]');
  if (!button) return;
  if (button.dataset.do === 'copy') copy(button); else actions[button.dataset.do](button.dataset);
});

document.addEventListener('input', e => {
  if (e.target.id !== 'note' || !part) return;
  answers[item().id].note = e.target.value;
  save();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* works online without it */ });
