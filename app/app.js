import { FAMILIES, SITUATIONS, CHECKED } from './data.js';
import { VERSION } from './version.js';
import { lookUp } from './lookup.js';
import { CATEGORIES, DEFAULT_PROGRAM, changeProgram, isBuilt, readProgram, trainingsFor } from './programs.js';
import {
  ENDORSEMENTS, ENDORSEMENT_GROUPS, ENDORSEMENTS_SOURCE, allConfirmed, conditionsOf, datedText, fieldKey, fieldsOf, findSituation, hasOwnDate, labelOf, searchEndorsements, textParts,
} from './endorsements.js';
import { CHECK_ITEMS, STAGES, dateStatus, followConditions, itemOf, lastDay, stillNeeded } from './checklist.js';
import { TRAININGS, findTraining, reviewLastDay, trainingItems, trainingLines, trainingMissing } from './additional.js';
import { ACS_POINTS } from './acs.js';
import { LISTS, acsCount, acsState, allItems, findList, foundKeys, hoursLeft, isAcsBox, isFound, itemKey, listItems, listRef, missingIn, readHours, toggleAcs } from './requirements.js';
import { SOURCES, SOURCES_KEY, dayOf, handCheckDue, questionsFor, readChanges, showDate } from './sources.js';
import { FAMILY_KEYS, buildResult, mainGroups, searchActivities } from './logic.js';

const STORE = 'logbook-codes';
const EMPTY = { program: null, lesson: 'presolo', picked: [], confirmed: [], removed: [], added: [], training: { id: null, done: [] }, endorse: { confirmed: [], fields: {}, expires: false } };
const $ = id => document.getElementById(id);

let state = load();
// The conditions are about one student: they are confirmed again after every start.
state.endorse = { ...state.endorse, confirmed: [] };
// The start page opens the first time only; afterwards the app remembers the choice.
let view = isBuilt(state.program) ? 'lesson' : 'start';
// The choice on the start page. It counts only after Continue.
// The situation that is open on the Endorsements screen.
let situation = null;
// Where an endorsement was opened from, to go back to the same place: { view, list, top }.
let cameFrom = null;
// The checklist is about one student, so it is never saved.
let stage = null;
let seen = {};
// The Training checklist is about one student too: the open list, what was ticked and the hours that were typed.
let openList = null;
// The ACS tasks of which the points are shown.
let openTasks = [];
let ticked = [];
let typedHours = {};
// Additional training: what was done in earlier lessons, and the date of the flight review. About one pilot, so never saved.
let earlier = [];
let reviewDate = '';
// The date of signing per endorsement, not saved either.
let signDates = {};
// Which used sections changed, per source. Null until it was checked once.
let changes = null;
let changesDay = null;
let choice = isBuilt(state.program) ? state.program : DEFAULT_PROGRAM;

function load() {
  try {
    return { ...structuredClone(EMPTY), ...JSON.parse(localStorage.getItem(STORE)) };
  } catch {
    return structuredClone(EMPTY);
  }
}

// Additional training and the flight review share one screen. The flight review has no list to choose from.
const isAdditional = () => ['additional', 'review'].includes(readProgram(state.program)?.training.id);
const aircraftKinds = () => { const { category, class: cls } = readProgram(state.program); return [category.id, cls.id]; };
const listed = TRAININGS.filter(t => !t.own);
const openTraining = () => (readProgram(state.program).training.id === 'review' ? findTraining('review') : listed.find(t => t.id === state.training.id));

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
  $('program').textContent = view === 'start' ? '' : readProgram(state.program).title;
  const additional = isAdditional();
  $('lesson-view').hidden = view !== 'lesson' || additional;
  $('training-view').hidden = view !== 'lesson' || !additional;
  // These three screens are about Private Pilot only.
  for (const id of ['nav-lookup', 'nav-endorse', 'nav-requirements']) $(id).hidden = additional;
  $('codes-view').hidden = view !== 'codes';
  $('lookup-view').hidden = view !== 'lookup';
  $('endorse-view').hidden = view !== 'endorse';
  $('requirements-view').hidden = view !== 'requirements';
  $('sources-view').hidden = view !== 'sources';
  $('nav-requirements').ariaCurrent = view === 'requirements' ? 'page' : null;
  $('nav-endorse').ariaCurrent = view === 'endorse' ? 'page' : null;
  $('nav-lookup').ariaCurrent = view === 'lookup' ? 'page' : null;
  if (view === 'start') renderStart();
  if (view === 'lesson' && additional) renderTraining();
  if (view === 'lesson' && !additional) renderLesson();
  if (view === 'codes') renderCodes(result);
  if (view === 'lookup') renderLookup();
  if (view === 'endorse') renderEndorse();
  if (view === 'requirements') renderRequirements();
  if (view === 'sources') renderSources();
  renderSourceWarning();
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

// A date is chosen, not typed. An older version of the app kept typed text here: that is not shown.
const isDateField = key => key.endsWith('.date');
const shownField = (key, value = '') => (!isDateField(key) ? value : /^\d{4}-\d\d-\d\d$/.test(value) ? showDate(value) : '');

// The FAA text, with what was filled in. What is not filled in stays a blank to write by hand.
// `dates`: { date, end }, for the parts that the app adds.
const endorsementText = (id, text, dates = {}) => textParts(text).map(p => {
  if (p.own && dates[p.own]) return `<span class="filled">${showDate(dates[p.own])}</span>`;
  if (p.text || p.fixed) return p.text || p.fixed;
  if (p.blank) return `<span class="blank">${p.blank}</span>`;
  const key = fieldKey(id, p.field);
  const value = key === 'a69.date' ? reviewDate && showDate(reviewDate) : shownField(key, state.endorse.fields[key]);
  const label = labelOf(id, p).toLowerCase();
  return `<span class="${value ? 'filled' : 'blank'}" data-show="${key}" data-empty="${label}">${esc(value) || label}</span>`;
}).join('');

const fieldInput = f => `<label class="field">${f.label}<input type="${isDateField(f.key) ? 'date' : 'text'}" data-field="${f.key}" value="${esc(state.endorse.fields[f.key] || '')}" autocomplete="off"></label>`;

// The flight review has a date that is not saved, and shows until when the review counts.
const reviewInput = () => `<label class="field">Date of the review<input type="date" data-review data-id="review-date" value="${reviewDate}"></label>
  ${reviewDate ? `<p class="note"><b>Counts through ${showDate(reviewLastDay(reviewDate))}.</b></p>` : ''}`;

// The date of an endorsement that expires, and until when it is valid. The checklist and the endorsement share it.
function dateInput(item) {
  const today = dayOf(new Date());
  const date = seen[item]?.date || '';
  const status = dateStatus(item, date, today);
  return `<label class="field">Date of the endorsement
      <input type="date" data-date="${item}" data-id="date-${item}" value="${date}" max="${today}"></label>
      <p class="note ${status.ok ? '' : 'draft'}">${date ? `<b>${status.text}</b>` : status.text}</p>`;
}

// One endorsement: its conditions, and the text once all of them are confirmed. `when` is only for student pilots.
function endorsementCard(id, when) {
  const e = ENDORSEMENTS[id];
  const { confirmed } = state.endorse;
  const ready = allConfirmed(id, confirmed, aircraftKinds());
  const fields = fieldsOf(id).filter(f => f.key !== 'model');
  const item = isAdditional() ? null : itemOf(id);
  // One date per endorsement: the training or review is complete on the day the instructor signs.
  const expires = Boolean(item && CHECK_ITEMS[item].expires);
  const date = id === 'a69' ? reviewDate : expires ? seen[item]?.date : signDates[id];
  // The prerequisites for the practical test have a deadline for the application; that endorsement itself does not expire.
  const ends = expires && !CHECK_ITEMS[item].months;
  const dates = { date, end: ends && date ? lastDay(item, date) : '' };
  return `<section class="card ${ready ? '' : 'attention'}" id="text-${id}">
      <h2>${e.title}</h2>
      <p class="note"><b>${e.rule}</b> · ${e.ac} in the circular</p>
      ${when ? `<p class="note">${when}</p>` : ''}
      ${conditionsOf(id, aircraftKinds()).map((text, i) => check('endorseConfirm', `${id}:${i}`, confirmed.includes(`${id}:${i}`), text)).join('')}
      ${ready ? `${fields.map(f => (f.key === 'a69.date' ? reviewInput() : fieldInput(f))).join('')}
        ${expires ? dateInput(item) : ''}${expires || hasOwnDate(id) ? '' : signInput(id)}
        <p class="endorsement">${endorsementText(id, datedText(id, ends), dates)}</p>
        ${hasOwnDate(id) ? '' : `<p class="note">Not in the FAA text: the date at the start${ends ? ', and the last sentence' : ''}.</p>`}
        ${e.missing ? `<p class="note draft"><b>Check:</b> ${e.missing.what} You can add:</p><p class="endorsement">${endorsementText(id, e.missing.add)}</p>` : ''}
        ${signLine()}`
    : '<p class="note">Confirm each condition to see the text.</p>'}
      ${e.valid ? `<p class="note"><b>Valid:</b> ${e.valid}</p>` : ''}
      ${e.record ? `<p class="note"><b>Your own record:</b> ${e.record}</p>` : ''}
    </section>`;
}

// The circular also has the date in this line. Here it is in the text.
function signLine() {
  const { expires } = state.endorse;
  return `<p class="endorsement signature">/s/ <span class="blank">instructor signature</span> <span class="blank">certificate number</span>CFI ${expires ? 'Exp.' : 'RE'} <span class="blank">${expires ? 'expiration date' : 'recent experience end date'}</span></p>`;
}

function signInput(id) {
  const today = dayOf(new Date());
  const date = signDates[id] || '';
  return `<label class="field">Date of the endorsement
      <input type="date" data-sign="${id}" data-id="sign-${id}" value="${date}" max="${today}"></label>
      ${date > today ? '<p class="note draft"><b>This date is in the future.</b></p>' : ''}`;
}

function certificateCard() {
  const { expires } = state.endorse;
  return `<section class="card">
      <h2>Your flight instructor certificate</h2>
      <div class="options">
        <button type="button" class="option" data-do="expires" data-id="no" aria-pressed="${!expires}"><span><b>No expiration</b><small>Issued since 1 December 2024</small></span></button>
        <button type="button" class="option" data-do="expires" data-id="yes" aria-pressed="${expires}"><span><b>Expiration date</b><small>Printed on the certificate</small></span></button>
      </div>
    </section>`;
}

const endorsementSource = () => `<p class="note">Texts: FAA ${ENDORSEMENTS_SOURCE}. Part 61 checked ${CHECKED.part61}. The instructor is responsible for the endorsement.</p>`;

function renderTraining() {
  const t = openTraining();
  if (!t) {
    $('training-view').innerHTML = `<h2>Additional training</h2><p class="note">For a pilot who already has a certificate. Choose the training.</p>
      <div class="options rows">${listed.map(x => `<button type="button" class="option" data-do="training" data-id="${x.id}"><span><b>${x.title}</b><small>${x.rule}${trainingLines(x, state.training.done).length ? ' · started' : ''}</small></span></button>`).join('')}</div>`;
    return;
  }
  const { done } = state.training;
  const lines = trainingLines(t, done);
  const missing = trainingMissing(t, done, earlier);
  const rest = trainingItems(t).filter(i => !done.includes(i.key));
  const e = ENDORSEMENTS[t.endorsement];
  const warnings = aircraftKinds().map(k => t.warnings?.[k]).filter(Boolean);
  const model = fieldsOf(t.endorsement).find(f => f.key === 'model');
  $('training-view').innerHTML = `<h2>${t.title}</h2><p class="note"><b>${t.rule}</b> · ${t.help}</p>
    ${warnings.map(w => `<p class="card attention">${w}</p>`).join('')}
    <section class="card"><h2>Who does not need it</h2><ul>${t.except.map(x => `<li>${x}</li>`).join('')}</ul>${t.exceptNote ? `<p class="note">${t.exceptNote}</p>` : ''}</section>
    <section class="card"><h2>Done in this lesson</h2>
      ${t.groups.map(g => `<div class="family"><h3><b>${g.prefix}</b> ${g.title}</h3>${Object.entries(g.items).map(([i, text]) =>
    check('trained', `${g.prefix}:${i}`, done.includes(`${g.prefix}:${i}`), g.whole ? text : `<b>(${i})</b> ${text}`)).join('')}</div>`).join('')}
    </section>
    <section class="card">
      <div class="head"><h2>Logbook</h2><button type="button" class="plain" data-do="copy" data-text="${lines.join(', ')}">Copy</button></div>
      <p class="code">${lines.join(',<br>') || '<span class="none">Nothing selected</span>'}</p>
    </section>
    ${rest.length ? `<section class="card ${missing.length ? 'attention' : ''}"><h2>${missing.length ? `Before the endorsement, still needed: ${missing.length}` : 'All training is done'}</h2>
      <p class="note">Tick what is already in the logbook from an earlier lesson.</p>
      ${rest.map(i => check('trainedEarlier', i.key, earlier.includes(i.key), i.or ? `${i.text}, ${i.or}` : i.text)).join('')}</section>` : ''}
    ${missing.length ? '' : `<h2>Endorsement</h2>${model ? fieldInput(model) : ''}${endorsementCard(t.endorsement)}${certificateCard()}`}
    ${t.confirmed && e.confirmed ? '' : '<p class="note draft"><b>Not reviewed by an instructor yet.</b></p>'}
    ${endorsementSource()}`;
}

function renderEndorse() {
  const source = endorsementSource();
  if (!situation) {
    $('endorse-view').innerHTML = `<p class="note">Choose what the endorsement is for.</p>
      ${ENDORSEMENT_GROUPS.map(g => situationSection(g.group, g.items)).join('')}${endorsementChecklist()}${source}`;
    return;
  }
  const { title, list } = findSituation(situation);
  const model = list.flatMap(fieldsOf).find(f => f.key === 'model');
  const cards = list.map(id => endorsementCard(id, ENDORSEMENTS[id].when)).join('');
  const drafts = list.filter(id => !ENDORSEMENTS[id].confirmed).length;
  $('endorse-view').innerHTML = `${list.length === 1 && ENDORSEMENTS[list[0]].title === title ? '' : `<h2>${title}</h2>`}
    ${list.length > 1 ? `<p class="note">${list.length} endorsements go together here.</p>` : ''}
    ${model ? fieldInput(model) : ''}${cards}
    ${certificateCard()}
    ${drafts ? '<p class="note draft"><b>Not reviewed by an instructor yet.</b></p>' : ''}
    ${source}`;
}

// The endorsement checklist, below the list of endorsements.
function endorsementChecklist() {
  const now = STAGES.find(s => s.id === stage);
  const today = dayOf(new Date());
  const row = (id, group) => {
    const item = CHECK_ITEMS[id];
    const rules = item.ids.map(e => `${ENDORSEMENTS[e].ac} (${ENDORSEMENTS[e].rule})`).join(', ');
    const date = item.expires && seen[id] && group !== 'earlier' ? dateInput(id) : '';
    return `<div class="item">${check('seen', id, Boolean(seen[id]), `<b>${(group === 'earlier' && item.earlier) || item.title}</b><small>${rules}</small><small>${item.note}</small>`)}
      ${textButton(id, now.open?.[id])}${date}</div>`;
  };
  const card = (title, note, group) => (now[group].length ? `<section class="card"><h2>${title}</h2><p class="note">${note}</p>${now[group].map(id => row(id, group)).join('')}</section>` : '');
  const missing = now ? stillNeeded(now, seen, today) : [];
  return `<section id="checklist"><h2>Endorsement checklist</h2>
    <p class="note">Choose the stage of the student. Tick what you find in the logbook.</p>
    <div class="chips">${STAGES.map(s => `<button type="button" class="chip" data-do="stage" data-id="${s.id}" aria-pressed="${s === now}">${s.title}</button>`).join('')}</div>
    ${now ? `<section class="card summary ${missing.length ? 'attention' : 'complete'}" role="status"><h2>${missing.length ? `Still needed: ${missing.length}` : 'All endorsements of this stage completed'}</h2>
      ${missing.length ? `<p>${missing.map(id => CHECK_ITEMS[id].title).join(' · ')}</p>` : '<p class="note">Look below for what only applies sometimes.</p>'}</section>
    ${card('Needed now', 'Must be in the logbook at this stage.', 'need')}
    ${card('Only if it applies', 'Not counted above.', 'maybe')}
    ${card('From earlier stages', 'Should already be in the logbook. These may be older.', 'earlier')}
    <p class="note draft"><b>Not reviewed by an instructor yet.</b></p>
    <p class="note">Nothing in this checklist is saved. The instructor decides whether the student is ready.</p>` : ''}</section>`;
}

// A box that both checklists have is stored once, in `seen`. One with a date that is too old does not count as found.
const foundNow = () => {
  const today = dayOf(new Date());
  return foundKeys(ticked, id => seen[id] && (!CHECK_ITEMS[id].expires || dateStatus(id, seen[id].date, today).ok));
};

// Opens the text of an endorsement: the situation, and in it the endorsement itself.
const textButton = (id, place = CHECK_ITEMS[id].open) => {
  const { list } = findSituation(place);
  const own = list.find(e => CHECK_ITEMS[id].ids.includes(e));
  return `<button type="button" class="plain" data-do="openText" data-id="${place}:${own}" aria-label="Open endorsement: ${CHECK_ITEMS[id].title}">Open</button>`;
};

// What was typed or ticked in the Training checklist. While typing hours only these texts change, so the field keeps the focus.
const leftText = (l, i) => {
  const typed = typedHours[itemKey(l, i)];
  if (readHours(typed) === null) return 'This is not a number of hours.';
  const left = hoursLeft(i, typed);
  return left ? `${left} hours to go` : 'Complete';
};
const summaryText = l => {
  const missing = missingIn(l, foundNow(), typedHours);
  return missing.length ? `<h2>Still missing: ${missing.length}</h2><p>${missing.map(i => (i.key ? i.text : `<span class="whole">${i.code.replace('PA.', '')}</span>`)).join(' · ')}</p>` : '<h2>Everything completed</h2>';
};

// A box of the ACS list. `data-some`: partly ticked, shown as a dash.
const acsBox = key => `<input type="checkbox" data-do="found" data-id="${key}" ${{ all: 'checked', some: 'data-some', none: '' }[acsState(key, ticked)]}`;
const acsDone = (code, letters) => {
  const { done, all } = acsCount(code, ticked, letters);
  return `<span class="count ${done === all ? 'complete' : ''}">${done} of ${all} completed</span>`;
};

// The knowledge, risk management and skills of an ACS task. A point with a letter belongs to the one above it.
const taskPoints = code => {
  const t = ACS_POINTS[code];
  const part = (letter, title) => `<h3>${title}${t[letter].length ? ` ${acsDone(code, letter)}` : ''}</h3>${t[letter].length ? `<ul>${t[letter].map(([number, text]) => `<li${/[a-z]$/.test(number) ? ' class="sub"' : ''}><label class="check">${acsBox(`acs:${code}.${letter}${number}`)}><span><b>${letter}${number}</b> ${text}</span></label></li>`).join('')}</ul>` : '<p class="note">The ACS has none for this task.</p>'}`;
  return `<div class="points" id="points-${code}">${t.note ? `<p class="note">${t.note}</p>` : ''}${part('K', 'Knowledge')}${part('R', 'Risk management')}${part('S', 'Skills')}</div>`;
};

function renderRequirements() {
  const l = findList(openList);
  if (!l) {
    $('requirements-view').innerHTML = `<h2>Training checklist</h2>
      <p class="note">Take the student's logbook, choose a list, and tick what you find. The app shows what is missing.</p>
      <div class="options rows">${LISTS.map(x => {
    const missing = missingIn(x, foundNow(), typedHours).length;
    const all = listItems(x).length;
    return `<button type="button" class="option state ${missing ? 'open' : 'complete'}" data-do="list" data-id="${x.id}"><span><b>${x.title}</b><small>${listRef(x)} · <span>${all - missing} of ${all} completed</span></small></span></button>`;
  }).join('')}</div>
      <p class="note">Nothing in these lists is saved: they are gone when the app closes.</p>`;
    return;
  }
  const row = i => {
    const key = itemKey(l, i);
    const text = `<b>${i.code}</b> ${i.text}${i.note ? `<small>${i.note}</small>` : ''}`;
    if (i.hours) {
      return `<label class="hours"><span>${text}<small data-left="${key}">${leftText(l, i)}</small></span>
        <span><input type="text" inputmode="decimal" autocomplete="off" data-hours="${key}" data-id="hours-${key}" value="${esc(typedHours[key] || '')}" aria-label="${i.text}, hours"> of ${i.hours}</span></label>`;
    }
    if (i.follows) {
      return `<button type="button" class="suggestion" data-do="list" data-id="${i.follows}"><span>${text}<small>${isFound(l, i, foundNow(), typedHours) ? 'Complete' : 'Not complete yet'} in list ${i.follows}</small></span><span class="plain">Open</span></button>`;
    }
    if (i.same) {
      const status = CHECK_ITEMS[i.same].expires && seen[i.same]?.date ? dateStatus(i.same, seen[i.same].date, dayOf(new Date())).text : '';
      return `<div class="item">${check('seen', i.same, Boolean(seen[i.same]), text + (status ? `<small><b>${status}</b></small>` : ''))}${textButton(i.same, i.open)}</div>`;
    }
    if (ACS_POINTS[i.code]) {
      const open = openTasks.includes(i.code);
      const complete = acsState(key, ticked) === 'all';
      return `<div class="acs ${complete ? 'complete' : ''}"><div class="task"><label class="check">${acsBox(key)} aria-label="${i.code} ${i.text}, all points"></label>
        <button type="button" data-do="points" data-id="${i.code}" aria-expanded="${open}" aria-controls="points-${i.code}"><span>${text}<small>${acsDone(i.code)}</small></span></button></div>${open ? taskPoints(i.code) : ''}</div>`;
    }
    return check('found', key, ticked.includes(key), text);
  };
  const card = (g, note = '') => `<section class="card"><h2>${g.title}</h2>${note}${g.items.map(row).join('')}</section>`;
  const missing = missingIn(l, foundNow(), typedHours).length;
  $('requirements-view').innerHTML = `<h2>${l.title}</h2><p class="note"><b>${listRef(l)}</b> · ${l.help}</p>
    <section class="card summary ${missing ? 'attention' : 'complete'}" id="found" role="status">${summaryText(l)}</section>
    ${l.groups.map(g => card(g)).join('')}
    ${l.optional ? card(l.optional, '<p class="note">Not counted above.</p>') : ''}
    ${l.also ? `<section class="card"><h2>Good to know</h2><ul>${l.also.map(x => `<li>${x}</li>`).join('')}</ul></section>` : ''}
    ${l.confirmed ? '' : '<p class="note draft"><b>Not reviewed by an instructor yet.</b></p>'}
    <p class="note">${l.source || `Part 61 checked ${CHECKED.part61}.`} Nothing in this list is saved. The instructor decides whether the student is ready.</p>`;
  // HTML has no attribute for a partly ticked box.
  for (const box of document.querySelectorAll('#requirements-view [data-some]')) box.indeterminate = true;
}

const changedSections = () => Object.values(changes || {}).flat();

function renderSourceWarning() {
  const today = dayOf(new Date());
  const changed = changedSections();
  $('sources').hidden = view === 'start';
  $('sources').textContent = changed.length || SOURCES.some(s => handCheckDue(s, today)) ? 'Sources: check needed' : 'Sources';
  $('changed').hidden = !changed.length || ['start', 'sources'].includes(view);
  $('changed').textContent = `Regulation changed: ${changed.map(c => c.section).join(', ')}. Tap for details`;
}

function renderSources() {
  const today = dayOf(new Date());
  $('sources-view').innerHTML = `<h2>Sources</h2>
    <p class="note">The documents and versions this app is made from. ${changesDay ? `Regulations checked for changes on ${showDate(changesDay)}.` : 'Not checked for changes yet: that needs a connection.'}</p>
    ${SOURCES.map(s => {
    const changed = changes?.[s.id] || [];
    const due = handCheckDue(s, today);
    const status = changed.length ? `<p class="draft"><b>Changed after this version:</b> ${changed.map(c => `${c.section} on ${showDate(c.date)}`).join(', ')}. The app may not have this yet. Read the section before you use its codes.</p>`
      : due ? '<p class="draft"><b>Time to look for a new version.</b></p>'
        : `<p>${s.byHand ? `Checked by hand on ${showDate(s.checked)}.` : changes ? 'No changes in the sections the app uses.' : ''}</p>`;
    return `<section class="card ${changed.length || due ? 'attention' : ''}"><h2>${s.name}</h2><p>Used in the app: <b>${s.version}</b></p>${status}
      ${s.note ? `<p class="note">${s.note}</p>` : ''}<p><a href="${s.link}" target="_blank" rel="noopener">Open the official page</a></p></section>`;
  }).join('')}`;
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
    + (unknown.length ? `<p class="note draft"><b>Not in this look-up:</b> ${unknown.join(', ')}</p>` : '')
    || (text ? '<p class="note">No logbook code found. A code looks like 61.105(b)(8).</p>' : '');
}

function renderBar(r) {
  if (view === 'start') {
    const built = isBuilt(choice);
    $('bar').innerHTML = `<p class="chosen">${readProgram(choice).title}${built ? '' : ': not available yet'}</p>
      <button type="button" class="primary" data-do="open" ${built ? '' : 'disabled'}>Continue</button>`;
    return;
  }
  // Back goes to the previous level and keeps everything. Clear erases what belongs to the open screen. Home, in the upper
  // bar, erases everything and goes to the first page.
  const back = (action, id) => `<button type="button" class="plain" data-do="${action}" data-id="${id}">Back</button>`;
  const clear = (off = false) => `<button type="button" class="plain danger" data-do="clear" data-id="all" ${off ? 'disabled' : ''}>Clear</button>`;
  // Always in this order: Back, Clear, and in blue the next step.
  const buttons = (...list) => `<div class="buttons">${list.join('')}</div>`;
  if (view === 'endorse' && situation) {
    $('bar').innerHTML = buttons(back(cameFrom ? 'goBack' : 'view', 'endorse'), clear());
    return;
  }
  if (view === 'requirements' && openList) {
    $('bar').innerHTML = buttons(back('list', ''), clear());
    return;
  }
  if (view !== 'lesson') {
    const filled = ['codes', 'lookup'].includes(view) || (view === 'endorse' && stage) || (view === 'requirements' && (foundNow().length || Object.values(typedHours).some(Boolean)));
    $('bar').innerHTML = buttons(back('view', 'lesson'), filled ? clear() : '');
    return;
  }
  if (isAdditional()) {
    const t = openTraining();
    $('bar').innerHTML = t ? `<p class="preview">${trainingLines(t, state.training.done).join(', ') || 'Tick what was done in the lesson.'}</p>
      ${buttons(t.own ? back('view', 'start') : back('training', ''), clear())}` : buttons(back('view', 'start'));
    return;
  }
  const empty = !r.codes.length;
  $('bar').innerHTML = `<p class="preview">${empty ? 'Tick what was done in the lesson.' : r.lines.join(', ')}</p>
    ${buttons(back('view', 'start'), clear(!state.picked.length), `<button type="button" class="primary" data-do="view" data-id="codes" ${empty ? 'disabled' : ''}>Show codes</button>`)}`;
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

// What Clear erases: only what belongs to the screen that is open.
// Clear empties boxes of the checklists together with the conditions of their endorsements.
function clearItems(items) {
  for (const item of items) {
    delete seen[item];
    const { ids } = CHECK_ITEMS[item];
    for (const id of ids) delete signDates[id];
    state.endorse.confirmed = state.endorse.confirmed.filter(key => !ids.includes(key.split(':')[0]));
  }
}

function clearEndorsements(ids) {
  for (const id of ids) delete signDates[id];
  const keep = key => key !== 'model' && !ids.some(id => key.startsWith(`${id}:`) || key.startsWith(`${id}.`));
  state.endorse = {
    ...state.endorse,
    confirmed: state.endorse.confirmed.filter(keep),
    fields: Object.fromEntries(Object.entries(state.endorse.fields).filter(([key]) => keep(key))),
  };
}

function clearTraining(t) {
  const other = key => !trainingItems(t).some(i => i.key === key);
  state.training = { ...state.training, done: state.training.done.filter(other) };
  earlier = earlier.filter(other);
  if (t.id === 'review') reviewDate = '';
  clearEndorsements([t.endorsement]);
}

// Whether Home would erase something. The kind of lesson and the search are not worth a question.
const hasData = () => Boolean(state.picked.length || state.training.done.length || earlier.length || reviewDate || Object.values(signDates).some(Boolean)
  || state.endorse.confirmed.length || Object.values(state.endorse.fields).some(Boolean) || Object.keys(seen).length || ticked.length || Object.values(typedHours).some(Boolean) || $('lookup').value.trim());

function clearLesson() {
  state = { ...structuredClone(EMPTY), program: state.program, endorse: state.endorse, training: state.training, lesson: state.lesson };
  view = 'lesson';
  $('search').value = '';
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
    cameFrom = null;
    openList = null;
    if (id === 'start') choice = state.program;
    scrollTo(0, 0);
  },
  choose: id => { choice = changeProgram(choice, ...id.split(':')); },
  open: () => {
    if (!isBuilt(choice)) return;
    // Complex, for example, is in both trainings: another training starts with nothing confirmed.
    if (state.program !== choice) {
      state.endorse = { ...state.endorse, confirmed: [] };
      signDates = {};
    }
    state.program = choice;
    view = 'lesson';
    scrollTo(0, 0);
  },
  training: id => {
    state.training = { ...state.training, id: id || null };
    scrollTo(0, 0);
  },
  trained: id => {
    const { done } = state.training;
    state.training = { ...state.training, done: done.includes(id) ? done.filter(d => d !== id) : [...done, id] };
  },
  trainedEarlier: id => { earlier = earlier.includes(id) ? earlier.filter(d => d !== id) : [...earlier, id]; },
  stage: id => { stage = id; },
  seen: id => { if (seen[id]) delete seen[id]; else seen[id] = {}; },
  list: id => {
    openList = id || null;
    scrollTo(0, 0);
  },
  found: id => { ticked = isAcsBox(id) ? toggleAcs(id, ticked) : ticked.includes(id) ? ticked.filter(k => k !== id) : [...ticked, id]; },
  points: id => { openTasks = openTasks.includes(id) ? openTasks.filter(t => t !== id) : [...openTasks, id]; },
  openText: id => {
    const [place, own] = id.split(':');
    const from = { view, list: openList, top: scrollY };
    actions.endorse(place);
    cameFrom = from;
    // Several endorsements can stand together; go to this one.
    if (findSituation(place).list[0] === own) return;
    render();
    $(`text-${own}`).scrollIntoView();
  },
  goBack: () => {
    const from = cameFrom;
    actions.view(from.view);
    openList = from.list;
    render();
    scrollTo(0, from.top);
  },
  endorse: id => {
    view = 'endorse';
    cameFrom = null;
    situation = id;
    scrollTo(0, 0);
  },
  endorseConfirm: id => {
    const { confirmed } = state.endorse;
    state.endorse.confirmed = confirmed.includes(id) ? confirmed.filter(c => c !== id) : [...confirmed, id];
    // The checklists are about Private Pilot only.
    if (!isAdditional()) seen = followConditions(seen, itemOf(id.split(':')[0]), confirmed, state.endorse.confirmed);
  },
  expires: id => { state.endorse.expires = id === 'yes'; },
  // Starts again: everything that was filled in is erased. Only the choice of the training and the instructor's own kind of
  // certificate stay.
  home: () => { if (hasData()) $('ask').showModal(); else actions.erase(); },
  cancel: () => $('ask').close(),
  erase: () => {
    $('ask').close();
    const { program, endorse } = state;
    state = { ...structuredClone(EMPTY), program };
    state.endorse.expires = endorse.expires;
    earlier = [];
    reviewDate = '';
    signDates = {};
    seen = {};
    stage = null;
    ticked = [];
    openTasks = [];
    typedHours = {};
    $('search').value = '';
    $('lookup').value = '';
    actions.view('start');
  },
  clear: () => {
    if (view === 'endorse' && situation) {
      const { list } = findSituation(situation);
      clearEndorsements(list);
      clearItems(list.map(itemOf));
    } else if (view === 'endorse') {
      clearItems(Object.keys(CHECK_ITEMS));
      stage = null;
    } else if (view === 'requirements') {
      const other = key => openList && !key.startsWith(`${openList}:`);
      ticked = ticked.filter(other);
      const own = LISTS.filter(l => !openList || l.id === openList).flatMap(allItems).map(i => i.same).filter(Boolean);
      clearItems(own);
      typedHours = Object.fromEntries(Object.entries(typedHours).filter(([key]) => other(key)));
    } else if (view === 'lookup') $('lookup').value = '';
    else if (isAdditional()) clearTraining(openTraining());
    else clearLesson();
    scrollTo(0, 0);
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-do]');
  if (!el) return;
  if (el.dataset.do === 'copy') { copy(el); return; }
  if (el.dataset.do === 'update') { update(el); return; }
  const { do: action, id } = el.dataset;
  const restore = ['view', 'home', 'cancel', 'erase', 'clear', 'open', 'endorse', 'openText', 'training', 'goBack', 'list'].includes(action) ? null : keepPlace(el);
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
      // The same box can also be on a screen that is hidden.
      const now = document.querySelector(`main:not([hidden]) ${place.selector}`);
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
for (const id of ['endorse-view', 'training-view']) $(id).addEventListener('input', e => {
  const key = e.target.dataset.field;
  if (!key) return;
  const value = e.target.value.trim();
  state.endorse.fields[key] = value;
  save();
  const shown = shownField(key, value);
  document.querySelectorAll(`[data-show="${key}"]`).forEach(el => {
    el.textContent = shown || el.dataset.empty;
    el.className = shown ? 'filled' : 'blank';
  });
});

for (const id of ['endorse-view', 'training-view']) $(id).addEventListener('change', e => {
  if (!e.target.dataset.sign) return;
  const restore = keepPlace(e.target);
  signDates[e.target.dataset.sign] = e.target.value;
  render();
  restore();
});
$('training-view').addEventListener('change', e => {
  if (!('review' in e.target.dataset)) return;
  const restore = keepPlace(e.target);
  reviewDate = e.target.value;
  render();
  restore();
});

$('requirements-view').addEventListener('input', e => {
  const key = e.target.dataset.hours;
  if (!key) return;
  typedHours[key] = e.target.value;
  const l = findList(openList);
  document.querySelector(`[data-left="${key}"]`).textContent = leftText(l, listItems(l).find(i => itemKey(l, i) === key));
  $('found').innerHTML = summaryText(l);
  const open = missingIn(l, foundNow(), typedHours).length > 0;
  $('found').classList.toggle('attention', open);
  $('found').classList.toggle('complete', !open);
});

$('endorse-view').addEventListener('change', e => {
  const id = e.target.dataset.date;
  if (!id) return;
  const restore = keepPlace(e.target);
  // At an endorsement the box can be empty, when it was emptied by hand. A date ticks it again.
  seen[id] ||= { auto: true };
  seen[id].date = e.target.value;
  render();
  restore();
});

// Asks the public eCFR service once a day whether a used section changed. Nothing about the lesson is sent.
async function checkSources() {
  const today = dayOf(new Date());
  try {
    const saved = JSON.parse(localStorage.getItem(`${STORE}-sources`));
    if (saved?.key === SOURCES_KEY) ({ changes, day: changesDay } = saved);
  } catch { /* nothing saved: check again */ }
  if (changesDay !== today) {
    try {
      const answers = await Promise.all(questionsFor().map(async url => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`eCFR answered ${response.status}`);
        return response.json();
      }));
      changes = readChanges(answers);
      changesDay = today;
      localStorage.setItem(`${STORE}-sources`, JSON.stringify({ key: SOURCES_KEY, changes, day: today }));
    } catch { /* offline: the last result stays, with its date */ }
  }
  renderSourceWarning();
  if (view === 'sources') renderSources();
}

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
checkSources();
// An installed app often stays open in the background for days.
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkVersion(); checkSources(); } });
