import { FAMILIES, SITUATIONS, CHECKED } from './data.js';
import { VERSION } from './version.js';
import { lookUp } from './lookup.js';
import { CATEGORIES, DEFAULT_PROGRAM, changeProgram, isBuilt, readProgram, trainingsFor } from './programs.js';
import { FAMILY_KEYS, buildResult, mainGroups, searchActivities } from './logic.js';

const STORE = 'logbook-codes';
const EMPTY = { program: null, lesson: 'presolo', picked: [], confirmed: [], removed: [], added: [] };
const $ = id => document.getElementById(id);

let state = load();
// The start page opens the first time only; afterwards the app remembers the choice.
let view = isBuilt(state.program) ? 'lesson' : 'start';
// The choice on the start page. It counts only after Continue.
let choice = isBuilt(state.program) ? state.program : DEFAULT_PROGRAM;

function load() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORE)) };
  } catch {
    return { ...EMPTY };
  }
}

function toggle(list, value) {
  state[list] = state[list].includes(value) ? state[list].filter(v => v !== value) : [...state[list], value];
}

function render() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private browsing: works without saving */ }
  const result = buildResult(state);
  $('start-view').hidden = view !== 'start';
  $('nav').hidden = view === 'start';
  $('tagline').hidden = view !== 'start';
  $('program').hidden = view === 'start';
  $('program').innerHTML = view === 'start' ? '' : `${readProgram(state.program).title} <b>Change</b>`;
  $('lesson-view').hidden = view !== 'lesson';
  $('codes-view').hidden = view !== 'codes';
  $('lookup-view').hidden = view !== 'lookup';
  $('nav-generate').ariaCurrent = view === 'lookup' ? null : 'page';
  $('nav-lookup').ariaCurrent = view === 'lookup' ? 'page' : null;
  if (view === 'start') renderStart();
  if (view === 'lesson') renderLesson();
  if (view === 'codes') renderCodes(result);
  if (view === 'lookup') renderLookup();
  renderBar(result);
}

function renderStart() {
  const { category, class: cls, training } = readProgram(choice);
  const option = (level, item, on, extra = '') => `
    <button type="button" class="option" data-do="choose" data-id="${level}:${item.id}" aria-pressed="${on}"><span><b>${item.label}</b>${extra}</span></button>`;
  const step = (title, note, options, kind = '') => `<section><h2>${title}</h2>${note}<div class="options ${kind}">${options}</div></section>`;
  $('start-view').innerHTML = step('1. Category', '', CATEGORIES.map(c => option('category', c, c === category)).join(''))
    + (cls.label ? step('2. Class', '', category.classes.map(c => option('class', c, c === cls)).join('')) : '')
    + step(`${cls.label ? 3 : 2}. Training`, '', trainingsFor(category, cls).map(t => option('training', t, t.id === training.id,
      `<small>${t.ref}${t.text ? `<br>${t.text}` : ''}</small>${t.built ? '' : '<i>Not available yet</i>'}`)).join(''), 'rows');
}

function renderLesson() {
  document.querySelector(`input[name=lesson][value=${state.lesson}]`).checked = true;
  $('search-help').hidden = state.lesson === 'solo';
  const query = $('search').value.trim();
  $('choices').innerHTML = query ? searchResults(query)
    : mainGroups(state.lesson, state.picked).map(g => chipSection(g.group, g.items)).join('');
}

const chipSection = (title, items, note = '') => (items.length ? `<section><h2>${title}</h2>${note}<div class="chips">${items.map(a => `
  <button type="button" class="chip" data-do="pick" data-id="${a.id}" aria-pressed="${state.picked.includes(a.id)}">${a.label}</button>`).join('')}
  </div></section>` : '');

function searchResults(query) {
  const r = searchActivities(query, state.lesson);
  const choose = r.situations.length > 1 ? `<section><h2>Situations</h2><p class="note">Tap one to see what goes with it.</p>
    <div class="chips">${r.situations.map(s => `
    <button type="button" class="chip situation" data-do="situation" data-id="${s.id}">${s.title}</button>`).join('')}</div></section>` : '';
  const html = chipSection('Matches', r.matches) + choose
    + (r.related.length ? chipSection(`Related to: ${r.situations[0].title}`, r.related, '<p class="note">Tick only what was really done.</p>') : '')
    + chipSection('Other matches', r.other, '<p class="note">Found in the meaning of the codes.</p>');
  // Only the corrected text is shown: it is built from known words, never from raw input.
  if (html && r.task) return `<p class="note">This detailed code is not listed separately. Showing: <b>${r.task}</b></p>${html}`;
  if (html) return (r.corrected ? `<p class="note">No exact result. Showing: <b>${r.corrected}</b></p>` : '') + html;
  return `<p class="note">Nothing found. ${state.lesson === 'solo' ? 'With Solo flight, only the solo activities are searched.' : 'Try another word.'}
    ${/61\s?\.|pa\s?\./i.test(query) ? 'For a whole logbook entry, use Look up code.' : ''}</p>`;
}

function renderCodes(r) {
  const conditions = r.conditions.map(({ activity, open }) => `
    <section class="card ${open ? 'attention' : ''}">
      <h2>${activity.label}</h2>
      <p class="note">${open ? 'Confirm each condition to use the specific code.' : 'All conditions confirmed.'}</p>
      ${activity.conditions.map((text, i) => check('confirm', `${activity.id}:${i}`, state.confirmed.includes(`${activity.id}:${i}`), text)).join('')}
    </section>`).join('');

  const families = FAMILY_KEYS.map(key => {
    const codes = r.codes.filter(c => c.family === key);
    if (!codes.length) return '';
    return `<div class="family">
      <h3><b>${FAMILIES[key].prefix}</b> ${FAMILIES[key].title}</h3>
      ${codes.map(c => check(c.added ? 'suggest' : 'keep', c.key, c.on,
        `<b>${key === 'experience' ? c.item : `(${c.item})`}</b> ${c.text}${c.from.length ? `<small>${c.from.join(', ')}</small>` : ''}`)).join('')}
    </div>`;
  }).join('');

  const suggestions = r.suggestions.length ? `
    <section class="card">
      <h2>Also covered?</h2>
      <p class="note">Add only what was really done.</p>
      ${r.suggestions.map(c => `<button type="button" class="suggestion" data-do="suggest" data-id="${c.key}">
        <span><b>${c.code}</b> ${c.text}<small>${c.from.join(', ')}</small></span><i aria-hidden="true">Add</i></button>`).join('')}
    </section>` : '';

  const acs = r.acs.length ? `
    <section class="card">
      <div class="head"><h2>ACS reference</h2><button type="button" class="plain" data-do="copy" data-text="${r.acs.map(a => a.code).join(', ')}">Copy</button></div>
      <p class="note">Test standards. Not part of the logbook line.</p>
      <dl>${r.acs.map(a => `<div><dt>${a.code}</dt><dd>${a.text}</dd></div>`).join('')}</dl>
    </section>` : '';

  const drafts = r.drafts.length ? `<p class="note draft"><b>Not reviewed by an instructor yet:</b> ${r.drafts.join(', ')}.</p>` : '';

  $('codes-view').innerHTML = `${conditions}
    <section class="card">
      <div class="head"><h2>Logbook</h2><button type="button" class="plain" data-do="copy" data-text="${r.lines.join(', ')}">Copy</button></div>
      <p class="code">${r.lines.join(',<br>') || '<span class="none">Nothing selected</span>'}</p>
    </section>
    <section class="card check-codes">
      <h2>Check the codes</h2>
      <p class="note">Untick what was not covered.</p>
      ${families}
    </section>
    ${suggestions}${acs}${drafts}
    <p class="note">Part 61 checked ${CHECKED.part61}. ACS: ${CHECKED.acs}. The instructor is responsible for the logbook entry.</p>`;
}

const check = (action, id, on, text) =>
  `<label class="check"><input type="checkbox" data-do="${action}" data-id="${id}" ${on ? 'checked' : ''}><span>${text}</span></label>`;

function renderLookup() {
  const text = $('lookup').value.trim();
  const { codes, fits, unknown } = lookUp(text);
  const topics = c => {
    if (c.key === 'experience:(a)') return '<p>Any flight lesson with an instructor</p>';
    if (c.family === 'presologeneral') return '<p>All pre-solo flight training</p>';
    return (c.topics.length ? `<p>${c.topics.join(' · ')}</p>` : '') + (c.maybe.length ? `<p class="note">Sometimes: ${c.maybe.join(' · ')}</p>` : '')
      || '<p class="note">No topic in the app.</p>';
  };
  // Unknown codes are rebuilt from the letters and digits that were read, never shown as raw input.
  $('lookup-result').innerHTML = (fits.length ? `<section class="card"><h2>Fits this entry</h2>
      <p class="note">All codes of these topics are in the entry.</p><p>${fits.join(' · ')}</p></section>` : '')
    + (codes.length ? `<section class="card"><h2>Topics by code</h2>
      <p class="note">A code does not say exactly what was done. These are the possible topics.</p>
      ${codes.map(c => `<div class="found"><b>${c.code}</b> ${c.text}${topics(c)}</div>`).join('')}</section>` : '')
    + (unknown.length ? `<p class="note draft"><b>Not in the app:</b> ${unknown.join(', ')}</p>` : '')
    || (text ? '<p class="note">No logbook code found. A code looks like 61.105(b)(8).</p>' : '');
}

function renderBar(r) {
  if (view === 'start') {
    const built = isBuilt(choice);
    $('bar').innerHTML = `<p class="chosen">${readProgram(choice).title}${built ? '' : ': not available yet'}</p>
      <button type="button" class="primary" data-do="open" ${built ? '' : 'disabled'}>Continue</button>`;
    return;
  }
  if (view !== 'lesson') {
    $('bar').innerHTML = '<button type="button" class="primary" data-do="view" data-id="lesson">Back to home</button>';
    return;
  }
  const empty = !r.codes.length;
  $('bar').innerHTML = `<p class="preview">${empty ? 'Tick what was done in the lesson.' : r.lines.join(', ')}</p>
    <button type="button" class="primary" data-do="view" data-id="codes" ${empty ? 'disabled' : ''}>Show codes</button>`;
}

async function copy(button) {
  try {
    await navigator.clipboard.writeText(button.dataset.text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy failed';
  }
  setTimeout(() => { button.textContent = 'Copy'; }, 1500);
}

const actions = {
  pick: id => toggle('picked', id),
  confirm: id => toggle('confirmed', id),
  keep: id => toggle('removed', id),
  suggest: id => toggle('added', id),
  situation: id => { $('search').value = SITUATIONS.find(s => s.id === id).title; },
  view: id => {
    view = id;
    if (id === 'start') choice = state.program;
    scrollTo(0, 0);
  },
  choose: id => { choice = changeProgram(choice, ...id.split(':')); },
  open: () => {
    if (!isBuilt(choice)) return;
    state.program = choice;
    view = 'lesson';
    scrollTo(0, 0);
  },
  reset: () => {
    state = { ...EMPTY, program: state.program, lesson: state.lesson };
    view = 'lesson';
    $('search').value = '';
    $('lookup').value = '';
    scrollTo(0, 0);
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]');
  if (!el) return;
  if (el.dataset.do === 'copy') { copy(el); return; }
  if (el.dataset.do === 'update') { update(el); return; }
  const { do: action, id } = el.dataset;
  const restore = ['view', 'reset', 'open'].includes(action) ? null : keepPlace(el);
  actions[action](id);
  render();
  restore?.();
});

const sameControl = el => `${el.tagName.toLowerCase()}[data-do="${el.dataset.do}"][data-id="${el.dataset.id}"]`;

// Rendering replaces every control, and browsers differ in where they leave the page afterwards. Remember where the
// tapped control and its neighbours were, and put the nearest one that still exists back in the same spot.
function keepPlace(el) {
  const top = el.getBoundingClientRect().top;
  const places = [...document.querySelectorAll('main:not([hidden]) [data-id]')]
    .map(e => ({ selector: sameControl(e), top: e.getBoundingClientRect().top }))
    .sort((a, b) => Math.abs(a.top - top) - Math.abs(b.top - top));
  return () => {
    for (const place of places) {
      const now = document.querySelector(place.selector);
      if (!now) continue;
      now.focus({ preventScroll: true });
      scrollBy({ top: now.getBoundingClientRect().top - place.top, behavior: 'instant' });
      return;
    }
  };
}

document.querySelectorAll('input[name=lesson]').forEach(el => el.addEventListener('change', () => {
  state.lesson = el.value;
  render();
}));
$('search').addEventListener('input', renderLesson);
$('lookup').addEventListener('input', renderLookup);

async function checkVersion() {
  let status = 'latest version';
  try {
    // sw.js lets no-store requests through, so this is the published version and not the saved one.
    const response = await fetch('version.js', { cache: 'no-store' });
    const latest = response.ok && (await response.text()).match(/VERSION = '(.+)'/)?.[1];
    if (!latest) throw new Error('no version found');
    $('update').hidden = latest === VERSION;
    $('update').textContent = `Version ${latest} is available. Tap to update`;
    if (latest !== VERSION) status = 'not the latest version';
  } catch {
    status = 'offline, not checked';
  }
  $('version').textContent = `Version ${VERSION}, ${status}`;
}

async function update(button) {
  button.disabled = true;
  button.textContent = 'Updating…';
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.update();
    const worker = registration?.installing || registration?.waiting;
    if (worker) {
      await new Promise(done => {
        const check = () => ['activated', 'redundant'].includes(worker.state) && done();
        worker.addEventListener('statechange', check);
        check();
      });
    }
    location.reload();
  } catch {
    button.disabled = false;
    button.textContent = 'Update failed. Check the connection and tap again';
  }
}

render();
$('version').textContent = `Version ${VERSION}`;
navigator.serviceWorker?.register('sw.js');
checkVersion();
// An installed app often stays open in the background for days.
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
