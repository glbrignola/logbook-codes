import { FAMILIES, SITUATIONS, CHECKED } from './data.js';
import { VERSION } from './version.js';
import { lookUp } from './lookup.js';
import { CATEGORIES, DEFAULT_PROGRAM, changeProgram, isBuilt, readProgram, trainingsFor } from './programs.js';
import {
  ENDORSEMENTS, ENDORSEMENT_GROUPS, ENDORSEMENTS_SOURCE, allConfirmed, fieldKey, fieldsOf, findSituation, searchEndorsements, textParts,
} from './endorsements.js';
import { FAMILY_KEYS, buildResult, mainGroups, searchActivities } from './logic.js';

const STORE = 'logbook-codes';
const EMPTY = { program: null, lesson: 'presolo', picked: [], confirmed: [], removed: [], added: [], endorse: { confirmed: [], fields: {}, expires: false } };
const $ = id => document.getElementById(id);

let state = load();
// The start page opens the first time only; afterwards the app remembers the choice.
let view = isBuilt(state.program) ? 'lesson' : 'start';
// The choice on the start page. It counts only after Continue.
// The situation that is open on the Endorsements screen.
let situation = null;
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

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private browsing: works without saving */ }
}

function render() {
  save();
  const result = buildResult(state);
  $('start-view').hidden = view !== 'start';
  $('nav').hidden = view === 'start';
  $('tagline').hidden = view !== 'start';
  $('program').hidden = view === 'start';
  $('program').innerHTML = view === 'start' ? '' : `${readProgram(state.program).title} <b>Change</b>`;
  $('lesson-view').hidden = view !== 'lesson';
  $('codes-view').hidden = view !== 'codes';
  $('lookup-view').hidden = view !== 'lookup';
  $('endorse-view').hidden = view !== 'endorse';
  $('nav-generate').ariaCurrent = ['lesson', 'codes'].includes(view) ? 'page' : null;
  $('nav-endorse').ariaCurrent = view === 'endorse' ? 'page' : null;
  $('nav-lookup').ariaCurrent = view === 'lookup' ? 'page' : null;
  if (view === 'start') renderStart();
  if (view === 'lesson') renderLesson();
  if (view === 'codes') renderCodes(result);
  if (view === 'lookup') renderLookup();
  if (view === 'endorse') renderEndorse();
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
  const endorsements = situationSection('Endorsements', searchEndorsements(query));
  const r = searchActivities(query, state.lesson);
  // A guess at a misspelled word is not needed when an endorsement has exactly that word.
  if (endorsements && r.corrected) return endorsements;
  const choose = r.situations.length > 1 ? `<section><h2>Situations</h2><p class="note">Tap one to see what goes with it.</p>
    <div class="chips">${r.situations.map(s => `
    <button type="button" class="chip situation" data-do="situation" data-id="${s.id}">${s.title}</button>`).join('')}</div></section>` : '';
  const html = chipSection('Matches', r.matches) + endorsements + choose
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

const esc = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

const situationSection = (title, items) => (items.length ? `<section><h2>${title}</h2><div class="chips">${items.map(s => `
  <button type="button" class="chip situation" data-do="endorse" data-id="${s.id}">${s.title}</button>`).join('')}</div></section>` : '');

// The FAA text, with what was filled in. What is not filled in stays a blank to write by hand.
const endorsementText = (id, text) => textParts(text).map(p => {
  if (p.text || p.fixed) return p.text || p.fixed;
  if (p.blank) return `<span class="blank">${p.blank}</span>`;
  const key = fieldKey(id, p.field);
  const value = state.endorse.fields[key] || '';
  return `<span class="${value ? 'filled' : 'blank'}" data-show="${key}" data-empty="${p.label.toLowerCase()}">${esc(value) || p.label.toLowerCase()}</span>`;
}).join('');

const fieldInput = f => `<label class="field">${f.label}<input type="text" data-field="${f.key}" value="${esc(state.endorse.fields[f.key] || '')}" autocomplete="off"></label>`;

function renderEndorse() {
  const source = `<p class="note">Texts: FAA ${ENDORSEMENTS_SOURCE}. Part 61 checked ${CHECKED.part61}. The instructor is responsible for the endorsement.</p>`;
  if (!situation) {
    $('endorse-view').innerHTML = `<p class="note">Choose what the endorsement is for.</p>
      ${ENDORSEMENT_GROUPS.map(g => situationSection(g.group, g.items)).join('')}${source}`;
    return;
  }
  const { title, list } = findSituation(situation);
  const { confirmed, expires } = state.endorse;
  const model = list.flatMap(fieldsOf).find(f => f.key === 'model');
  const cards = list.map(id => {
    const e = ENDORSEMENTS[id];
    const ready = allConfirmed(id, confirmed);
    const fields = fieldsOf(id).filter(f => f.key !== 'model');
    return `<section class="card ${ready ? '' : 'attention'}">
      <h2>${e.title}</h2>
      <p class="note"><b>${e.rule}</b> · ${e.ac} in the circular</p>
      ${e.when ? `<p class="note">${e.when}</p>` : ''}
      ${e.conditions.map((text, i) => check('endorseConfirm', `${id}:${i}`, confirmed.includes(`${id}:${i}`), text)).join('')}
      ${ready ? `${fields.map(fieldInput).join('')}
        <p class="endorsement">${endorsementText(id, e.text)}</p>
        ${e.missing ? `<p class="note draft"><b>Check:</b> ${e.missing.what} You can add:</p><p class="endorsement">${endorsementText(id, e.missing.add)}</p>` : ''}`
    : '<p class="note">Confirm each condition to see the text.</p>'}
      ${e.valid ? `<p class="note"><b>Valid:</b> ${e.valid}</p>` : ''}
      ${e.record ? `<p class="note"><b>Your own record:</b> ${e.record}</p>` : ''}
    </section>`;
  }).join('');
  const drafts = list.filter(id => !ENDORSEMENTS[id].confirmed).length;
  $('endorse-view').innerHTML = `${list.length === 1 && ENDORSEMENTS[list[0]].title === title ? '' : `<h2>${title}</h2>`}
    ${list.length > 1 ? `<p class="note">${list.length} endorsements go together here.</p>` : ''}
    ${model ? fieldInput(model) : ''}${cards}
    <section class="card">
      <h2>Sign each endorsement</h2>
      <div class="options">
        <button type="button" class="option" data-do="expires" data-id="no" aria-pressed="${!expires}"><span><b>No expiration</b><small>Issued since 1 December 2024</small></span></button>
        <button type="button" class="option" data-do="expires" data-id="yes" aria-pressed="${expires}"><span><b>Expiration date</b><small>Printed on the certificate</small></span></button>
      </div>
      <p class="endorsement">/s/ <span class="blank">date</span> <span class="blank">your signature</span> <span class="blank">certificate number</span>CFI ${expires ? 'Exp.' : 'RE'} <span class="blank">${expires ? 'expiration date' : 'recent experience end date'}</span></p>
    </section>
    ${drafts ? '<p class="note draft"><b>Not reviewed by an instructor yet.</b></p>' : ''}
    <button type="button" class="plain" data-do="endorseClear" data-id="all">Clear this endorsement</button>${source}`;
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
  if (view === 'endorse' && situation) {
    $('bar').innerHTML = '<button type="button" class="primary" data-do="view" data-id="endorse">All endorsements</button>';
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
    situation = null;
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
  endorse: id => {
    view = 'endorse';
    situation = id;
    state.endorse.confirmed = []; // It may be another student: every condition is confirmed again.
    scrollTo(0, 0);
  },
  endorseConfirm: id => {
    const { confirmed } = state.endorse;
    state.endorse.confirmed = confirmed.includes(id) ? confirmed.filter(c => c !== id) : [...confirmed, id];
  },
  expires: id => { state.endorse.expires = id === 'yes'; },
  // Empties everything on this screen: the conditions and all fields, also the aircraft.
  endorseClear: () => {
    const { list } = findSituation(situation);
    const other = key => key !== 'model' && !list.some(id => key.startsWith(`${id}:`) || key.startsWith(`${id}.`));
    state.endorse.confirmed = state.endorse.confirmed.filter(other);
    state.endorse.fields = Object.fromEntries(Object.entries(state.endorse.fields).filter(([key]) => other(key)));
    scrollTo(0, 0);
  },
  reset: () => {
    state = { ...EMPTY, program: state.program, endorse: state.endorse, lesson: state.lesson };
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
  const restore = ['view', 'reset', 'open', 'endorse', 'endorseClear'].includes(action) ? null : keepPlace(el);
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
// Only the text changes while typing: rendering everything would take the focus out of the field.
$('endorse-view').addEventListener('input', e => {
  const key = e.target.dataset.field;
  if (!key) return;
  const value = e.target.value.trim();
  state.endorse.fields[key] = value;
  save();
  document.querySelectorAll(`[data-show="${key}"]`).forEach(el => {
    el.textContent = value || el.dataset.empty;
    el.className = value ? 'filled' : 'blank';
  });
});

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
