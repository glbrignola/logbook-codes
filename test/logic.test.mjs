import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { buildResult, mainGroups, searchActivities } from '../app/logic.js';
import { CATEGORIES, DEFAULT_PROGRAM, changeProgram, isBuilt, readProgram, trainingsFor } from '../app/programs.js';
import { ENDORSEMENTS, ENDORSEMENT_GROUPS, allConfirmed, conditionsOf, datedText, fieldsOf, hasOwnDate, searchEndorsements, textParts } from '../app/endorsements.js';
import { CHECK_ITEMS, STAGES, dateStatus, followConditions, isCertified, itemOf, lastDay, stillNeeded } from '../app/checklist.js';
import { SOURCES, handCheckDue, questionsFor, readChanges, showDate } from '../app/sources.js';
import { TRAININGS, findTraining, reviewLastDay, trainingItems, trainingLines, trainingMissing } from '../app/additional.js';
import { LISTS, acsCount, acsState, allItems, findList, foundKeys, hoursLeft, isFound, itemCode, itemKey, listItems, missingIn, readHours, toggleAcs } from '../app/requirements.js';
import { ACS_POINTS } from '../app/acs.js';
import { lookUp } from '../app/lookup.js';
import { PARTS, answerOf, doneIn, mark, nextOpen, report } from '../app/review.js';
import { FAMILIES, GROUND, FLIGHT, SOLO, ACS, SITUATIONS, CHECKED } from '../app/data.js';

const line = input => buildResult(input).lines.join(', ');
// The instructor wrote the example entries before 61.93(e) was added; the rest of the line must stay the same.
const withoutSoloXc = input => buildResult(input).lines.filter(l => !l.startsWith('61.93')).join(', ');
const codes = list => list.map(c => c.code);
const all = [...GROUND, ...[...FLIGHT, ...SOLO].flatMap(g => g.items)];

test('example 1: ground effect and landings, pre-solo', () => {
  const input = { lesson: 'presolo', picked: ['g-ground-effect', 'f-landing'] };
  assert.equal(line(input), '61.87(d)(3), 61.93(e)(5,10), 61.105(b)(8,10), 61.107(b)(1)(iv), 61.109(a)');
  assert.equal(withoutSoloXc(input), '61.87(d)(3), 61.105(b)(8,10), 61.107(b)(1)(iv), 61.109(a)');
  assert.deepEqual(codes(buildResult(input).suggestions), ['61.87(d)(2)', '61.87(d)(6)', '61.87(d)(7)']);
});

test('example 2: solo at a towered airport, only once every condition is confirmed', () => {
  const input = { lesson: 'solo', picked: ['s-tower'] };
  const confirmed = [0, 1, 2, 3].map(i => `s-tower:${i}`);
  assert.equal(line({ ...input, confirmed }), '61.109(a)(5)(iii)');
  assert.equal(line({ ...input, confirmed: confirmed.slice(1) }), '61.109(a)(5)');
});

test('example 3: stall, steep turns, VOR and crosswind landings, pre-solo', () => {
  const input = { lesson: 'presolo', picked: ['f-stall-on', 'f-steep', 'f-vor', 'f-xw-landing'] };
  assert.equal(line(input), '61.87(d)(3,6,10), 61.93(e)(5,9,10), 61.105(b)(4,8,11), 61.107(b)(1)(iv,v,vii,viii), 61.109(a)');
  assert.equal(withoutSoloXc(input), '61.87(d)(3,6,10), 61.105(b)(4,8,11), 61.107(b)(1)(iv,v,vii,viii), 61.109(a)');
  assert.deepEqual(codes(buildResult(input).suggestions), ['61.87(d)(2)', '61.87(d)(4)', '61.87(d)(7)', '61.105(b)(10)']);
});

test('removing and adding codes changes the line', () => {
  const input = { lesson: 'presolo', picked: ['f-steep'], added: ['knowledge:10', 'presolo:4'], removed: ['presolo:4'] };
  assert.equal(line(input), '61.105(b)(10), 61.107(b)(1)(v), 61.109(a)');
});

test('pre-solo codes disappear after solo', () => {
  assert.equal(line({ lesson: 'postsolo', picked: ['f-landing'] }), '61.93(e)(5,10), 61.105(b)(8), 61.107(b)(1)(iv), 61.109(a)');
});

test('a ground-only lesson logs no flight experience', () => {
  assert.equal(line({ lesson: 'presolo', picked: ['g-weather'] }), '61.93(e)(3), 61.105(b)(6)');
});

test('a detailed night code replaces the general one', () => {
  const r = { lesson: 'postsolo', picked: ['f-night', 'f-night-xc'], confirmed: ['f-night-xc:0'] };
  assert.match(line(r), /61\.109\(a\)\(2\)\(i\)$/);
  assert.doesNotMatch(line(r), /61\.109\(a\)\(2\),/);
});

test('flight choices of another lesson type are ignored', () => {
  assert.equal(line({ lesson: 'solo', picked: ['f-landing'] }), '');
});

test('every code used in the lists has a description, and ids are unique', () => {
  assert.equal(new Set(all.map(a => a.id)).size, all.length);
  for (const a of all) {
    for (const source of [a, a.suggest || {}]) {
      for (const family of Object.keys(FAMILIES)) {
        for (const item of source[family] || []) assert.ok(FAMILIES[family].items[item], `${a.id} ${family} ${item}`);
      }
    }
    for (const code of a.acs) assert.ok(ACS[code], `${a.id} ${code}`);
  }
});

const labels = list => list.map(a => a.label);
const find = (query, lesson = 'presolo') => searchActivities(query, lesson);

test('ground topics: V-speeds, vacuum system and carburetor', () => {
  const lesson = 'presolo';
  for (const [query, id, acs] of [['V-speeds', 'g-vspeeds', 'PA.IV.A.K2'], ['vacuum system', 'g-vacuum', 'PA.I.G.K1h'], ['carburator', 'g-carburetor', 'PA.I.G.K1c']]) {
    assert.deepEqual(find(query).matches.map(a => a.id), [id], query);
    const r = buildResult({ lesson, picked: [id] });
    assert.deepEqual(r.lines, ['61.105(b)(10)'], query);
    assert.ok(r.acs.some(a => a.code === acs), query);
  }
  assert.deepEqual(find('vspeeds').matches.map(a => a.id), ['g-vspeeds']);
  assert.deepEqual(buildResult({ lesson, picked: ['g-vspeeds'] }).suggestions, []);
  assert.deepEqual(find('carb heat').matches.map(a => a.id), ['g-carburetor']);
});

test('search: engine fire gives the activities that go with it', () => {
  const expected = ['Engine and aircraft systems', 'Decision making, human factors', 'Landings', 'Descents', 'Diversion',
    'Simulated engine failure', 'Emergency descent', 'Equipment malfunctions'];
  for (const query of ['engine fire', 'Engine Fires', 'fire engine', 'fire', 'smoke']) {
    const r = find(query);
    assert.deepEqual(labels([...r.matches, ...r.related]).sort(), [...expected].sort(), query);
    assert.deepEqual(r.other, [], query);
  }
});

test('search: word order, plurals and capitals do not matter', () => {
  for (const query of ['stall power on', 'Power-On Stalls', 'power-on stall']) assert.ok(labels(find(query).matches).includes('Power-on stall'), query);
});

test('search: several situations are offered to choose from', () => {
  const r = find('engine');
  assert.deepEqual(labels(r.matches), ['Engine and aircraft systems', 'Engine start, checklists', 'Simulated engine failure']);
  assert.deepEqual(r.situations.map(s => s.id), ['engine-fire', 'engine-failure', 'failure-after-takeoff']);
  assert.deepEqual(r.related, []);
});

test('search: by code', () => {
  assert.deepEqual(labels(find('61.87(d)(10)').matches), ['Power-on stall', 'Power-off stall']);
  assert.deepEqual(labels(find('61.87(d)(14, 15)').matches), ['Forward slip', 'Go-arounds']);
  assert.deepEqual(labels(find('pa.v.a').matches), ['V-speeds', 'Steep turns']);
  assert.deepEqual(find('61.87(d)(10)', 'postsolo').matches, []);
});

test('search: by meaning of a code', () => {
  const r = find('density altitude');
  assert.deepEqual(labels(r.matches), ['Performance, density altitude']);
  assert.ok(labels(r.other).includes('Takeoffs'));
});

test('search: misspelled words are corrected', () => {
  for (const [typed, id] of [['carburator', 'g-carburetor'], ['karburetor', 'g-carburetor'], ['carberator', 'g-carburetor'], ['carburettor', 'g-carburetor'],
    ['carbera', 'g-carburetor'], ['vaccum', 'g-vacuum'], ['vacum system', 'g-vacuum'], ['magnitos', 'g-magnetos'], ['propellor', 'g-propeller'],
    ['wether', 'g-weather'], ['steap turns', 'f-steep'], ['navigaton', 'f-vor'], ['crosswnid landing', 'f-xw-landing']]) {
    const r = find(typed);
    assert.ok(r.corrected, typed);
    assert.ok([...r.matches, ...r.related].some(a => a.id === id), `${typed} -> ${r.corrected}`);
  }
  const fire = find('engin fier');
  assert.equal(fire.corrected, 'engin fire');
  assert.equal(fire.related.length, 8);
});

test('search: correct words are never changed, and nonsense is not guessed', () => {
  for (const query of ['carburetor', 'stall', 'engine fire', 'vor']) assert.equal(find(query).corrected, undefined, query);
  for (const query of ['xyzzy', 'pizza', 'abc', '<img src=x>']) assert.equal(find(query).corrected, undefined, query);
});

test('ground topics: the ten aircraft topics', () => {
  for (const id of ['magnetos', 'fuel', 'oil', 'electrical', 'pitot', 'propeller', 'flaps', 'controls', 'gear']) {
    assert.deepEqual(buildResult({ lesson: 'presolo', picked: [`g-${id}`] }).lines, ['61.105(b)(10)'], id);
  }
  assert.deepEqual(buildResult({ lesson: 'presolo', picked: ['g-compass'] }).lines, ['61.93(e)(1)', '61.105(b)(4,10)']);
  for (const id of ['vacuum', 'carburetor', 'magnetos', 'fuel', 'oil', 'electrical', 'pitot', 'propeller', 'flaps', 'controls', 'gear', 'compass', 'vspeeds']) {
    assert.deepEqual(buildResult({ lesson: 'presolo', picked: [`g-${id}`] }).drafts, [], id);
  }
});

test('the drafted ground and flight activities give their codes', () => {
  const expected = {
    'g-avionics': '61.93(e)(8), 61.105(b)(10)', 'g-icing': '61.93(e)(3), 61.105(b)(6,10)', 'g-special-airspace': '61.105(b)(1,4)', 'g-flight-plan': '61.105(b)(13)',
    'g-runway-signs': '61.105(b)(3,7)', 'g-medical': '61.105(b)(12)', 'g-disorientation': '61.105(b)(12)', 'g-fitness': '61.105(b)(1,12)',
    'g-passengers': '61.105(b)(1,7)', 'g-survival': '61.105(b)(7)',
    'f-start': '61.87(d)(1), 61.107(b)(1)(ii), 61.109(a)', 'f-rejected-to': '61.87(d)(3), 61.107(b)(1)(iv), 61.109(a)',
    'f-following': '61.93(e)(9), 61.105(b)(4,5), 61.107(b)(1)(vii), 61.109(a)',
  };
  for (const [id, codes] of Object.entries(expected)) assert.equal(line({ lesson: 'presolo', picked: [id] }), codes, id);
});

test('61.93(e) follows from the activity, without a separate choice', () => {
  const fire = ['g-systems', 'g-adm', 'f-engine-out', 'f-emerg-descent', 'f-malfunction'];
  assert.equal(line({ lesson: 'presolo', picked: fire }), '61.87(d)(8,11,13), 61.93(e)(4), 61.105(b)(10,12), 61.107(b)(1)(x), 61.109(a)');
  for (const id of ['f-takeoff', 'f-xw-takeoff', 'f-short-to', 'f-soft-to', 'f-landing', 'f-xw-landing', 'f-short-ldg', 'f-soft-ldg', 'f-night-ldg']) {
    for (const lesson of ['presolo', 'postsolo']) assert.match(line({ lesson, picked: [id] }), /61\.93\(e\)\(5,10[,)]/, id);
  }
  for (const picked of [['f-steep'], ['g-magnetos'], ['g-vspeeds'], ['f-taxi']]) assert.doesNotMatch(line({ lesson: 'presolo', picked }), /61\.93/);
  assert.equal(line({ lesson: 'solo', picked: ['s-xc', 'f-landing'] }), '61.109(a)(5)(i)');
});

test('every activity gives all the codes that fit it', () => {
  const expected = {
    'g-performance': '61.93(e)(2), 61.105(b)(8)', 'g-charts': '61.93(e)(1), 61.105(b)(4)', 'g-radio': '61.93(e)(9), 61.105(b)(5)',
    'g-collision': '61.93(e)(6), 61.105(b)(7)', 'g-planning': '61.93(e)(2,3), 61.105(b)(13), 61.107(b)(1)(i)',
    'f-climb': '61.87(d)(5), 61.93(e)(11), 61.109(a)', 'f-gps': '61.93(e)(8), 61.105(b)(4), 61.107(b)(1)(vii), 61.109(a)',
    'f-short-to': '61.87(d)(3), 61.93(e)(5,10,11), 61.105(b)(8), 61.107(b)(1)(iv), 61.109(a)',
    'f-pattern': '61.87(d)(6,7), 61.93(e)(5,6), 61.105(b)(7), 61.107(b)(1)(iii), 61.109(a)',
    'f-engine-out': '61.87(d)(11,13), 61.93(e)(4), 61.107(b)(1)(x), 61.109(a)',
    'f-emerg-descent': '61.87(d)(8,11), 61.93(e)(4), 61.107(b)(1)(x), 61.109(a)',
    'f-xc': '61.93(e)(1,2,3), 61.105(b)(4,13), 61.107(b)(1)(vii), 61.109(a)(1)',
    'f-night-ldg': '61.87(d)(3), 61.93(e)(5,10), 61.105(b)(8), 61.107(b)(1)(iv,xi), 61.109(a)',
  };
  for (const [id, codes] of Object.entries(expected)) assert.equal(line({ lesson: 'presolo', picked: [id] }), codes, id);
});

test('the solo cross-country training choice offers every 61.93(e) code', () => {
  const alone = { lesson: 'postsolo', picked: ['f-solo-xc-training'] };
  assert.equal(line(alone), '61.109(a)');
  assert.deepEqual(buildResult(alone).drafts, []);
  assert.equal(buildResult(alone).suggestions.length, 12);
  assert.equal(line({ ...alone, added: ['soloxc:3', 'soloxc:11'] }), '61.93(e)(3,11), 61.109(a)');
  assert.deepEqual(labels(find('61.93(e)(12)').matches), ['Instrument flying (hood)', 'Unusual attitudes', 'Training for solo cross-country']);
});

test('the main screen shows only the Part 61 topics; the other subjects are found with the search', () => {
  const shown = (lesson, picked = []) => mainGroups(lesson, picked).flatMap(g => g.items.map(a => a.id));
  assert.deepEqual(mainGroups('presolo', [])[1].items.map(a => a.id), ['g-ground-effect', 'g-aero', 'g-systems', 'g-performance', 'g-wb', 'g-stalls',
    'g-weather', 'g-airspace', 'g-charts', 'g-planning', 'g-radio', 'g-regs', 'g-airworthiness', 'g-aim', 'g-ntsb', 'g-collision', 'g-adm']);
  const hidden = all.filter(a => a.searchOnly);
  assert.equal(hidden.length, 26);
  for (const a of hidden) {
    assert.ok(!shown('presolo').includes(a.id), a.id);
    assert.ok(find(a.label).matches.includes(a), a.id);
    assert.deepEqual(mainGroups('presolo', [a.id])[0].items, [a]);
  }
  assert.equal(shown('presolo').length + shown('solo').length + hidden.length, all.length);
  assert.deepEqual(mainGroups('solo', ['g-vacuum'])[0].items, []);
});

test('search: no unrelated activities or situations', () => {
  assert.deepEqual(find('stall').other, []);
  assert.ok(labels(find('stall').related).includes('Slow flight'));
  assert.deepEqual(find('landing').situations, []);
  assert.ok(labels(find('emergency').other).includes('Equipment malfunctions'));
});

test('search: solo searches only solo activities, and nonsense finds nothing', () => {
  assert.deepEqual(labels(find('tower', 'solo').matches), ['3 takeoffs and landings, towered airport']);
  for (const r of [find('engine fire', 'solo'), find('xyzzy'), find('?!')]) {
    assert.equal(r.matches.length + r.related.length + r.other.length + r.situations.length, 0);
  }
});

test('search: every activity appears at most once', () => {
  for (const query of ['landing', 'emergency', 'night', 'lost', 'wind', 'radio', 'weather', 'solo', 'turns']) {
    const r = find(query);
    const ids = [...r.matches, ...r.related, ...r.other].map(a => a.id);
    assert.equal(new Set(ids).size, ids.length, query);
  }
});

test('every situation refers to existing activities and is found by its title', () => {
  for (const s of SITUATIONS) {
    for (const id of s.activities) assert.ok(all.some(a => a.id === id), `${s.id} ${id}`);
    assert.deepEqual(find(s.title).situations.map(x => x.id), [s.id]);
  }
});

test('publishing finds the version line in both files', () => {
  for (const f of ['version.js', 'sw.js']) {
    const text = readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
    assert.equal(text.split("VERSION = 'dev'").length, 2, f);
  }
});

test('the offline cache holds every app file', () => {
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../app', import.meta.url), { recursive: true, withFileTypes: true })) {
    if (f.isFile() && f.name !== 'sw.js') assert.ok(sw.includes(f.name), `${f.name} missing in sw.js`);
  }
});

const found = text => lookUp(text).codes.map(c => c.code);

test('look up: reads the ways a code can be written', () => {
  const three = ['61.87(d)(3)', '61.87(d)(6)', '61.87(d)(10)'];
  for (const text of ['61.87(d)(3,6,10)', '61.87(d)(3)(6)(10)', '61.87 (d) (3, 6, 10)', '§61.87(d)(3), (6) and (10)', '14 CFR 61.87(D)(3,6,10)', '61.87(d)(3,6,10',
    '61.87(d)3,6,10', '61.87(d)(3), 61.87(d)(6),\n61.87(d)(10)', '61.87(d)(3), (d)(6), (d)(10)', '61.87(3,6,10)']) assert.deepEqual(found(text), three, text);
  assert.deepEqual(found('61.107(b)(1)(iv,v,VII)'), ['61.107(b)(1)(iv)', '61.107(b)(1)(v)', '61.107(b)(1)(vii)']);
  assert.deepEqual(found('61.105(b)(4-6)'), ['61.105(b)(4)', '61.105(b)(5)', '61.105(b)(6)']);
  assert.deepEqual(found('61.105(b)(4)-(6)'), ['61.105(b)(4)', '61.105(b)(5)', '61.105(b)(6)']);
  assert.deepEqual(found('61.109(a)'), ['61.109(a)']);
  assert.deepEqual(found('61.109(a)(1,3)'), ['61.109(a)(1)', '61.109(a)(3)']);
  assert.deepEqual(found('61.109(a)(5)(i,iii), 61.109(a)(2)'), ['61.109(a)(2)', '61.109(a)(5)(i)', '61.109(a)(5)(iii)']);
  assert.equal(found('61.93').length, 12);
  assert.equal(found('61.107(b)(1)').length, 12);
  assert.deepEqual(found('pa.iv.b, PA.VI.B.K1'), ['PA.IV.B', 'PA.VI.B.K1']);
});

test('look up: every code in the app is read back, and text around it is ignored', () => {
  for (const a of all) {
    for (const lesson of ['presolo', 'postsolo', 'solo']) {
      const r = buildResult({ lesson, picked: [a.id], confirmed: (a.conditions || []).map((_, i) => `${a.id}:${i}`) });
      const back = lookUp(r.lines.join(', '));
      assert.deepEqual(back.codes.map(c => c.code), codes(r.codes), a.id);
      assert.deepEqual(back.unknown, []);
      for (const c of r.codes) if (c.from.length) assert.ok(back.codes.find(b => b.code === c.code).topics.includes(a.label), `${a.id} ${c.code}`);
      if (r.codes.filter(c => c.item !== '(a)').length > 1) assert.ok(back.fits.includes(a.label), a.id);
    }
  }
  assert.deepEqual(found('61.105(b)(8) 3 landings (10 kt wind), 1.2 hours'), ['61.105(b)(8)']);
});

test('look up: codes the app does not have are named, never guessed', () => {
  assert.deepEqual(lookUp('61.87(n), 61.65(d), 61.105(b)(14), 61.107(b)(2)(iv), 61.109(b)(1), PA.X.A').unknown,
    ['PA.X.A', '61.87(n)', '61.65(d)', '61.105(b)(14)', '61.107(b)(2)(iv)', '61.109(b)(1)']);
  assert.deepEqual(found('61.107(b)(2)(iv)'), []);
  for (const text of ['', 'landing', '<img src=x onerror=alert(1)>', '61.']) assert.deepEqual(lookUp(text), { codes: [], fits: [], unknown: [] }, text);
  assert.doesNotMatch(JSON.stringify(lookUp('61.99<b>(<i>)')), /</);
});

test('look up: an entry of the instructor shows what was done', () => {
  const r = lookUp('61.87(d)(3), 61.105(b)(8,10), 61.107(b)(1)(iv), 61.109(a)');
  assert.ok(r.fits.includes('Landings') && r.fits.includes('Ground effect'));
  assert.ok(!r.fits.includes('Crosswind landings') && !r.fits.includes('Go-arounds'));
  assert.deepEqual(lookUp('61.87(d)(10)').codes[0].topics, ['Power-on stall', 'Power-off stall']);
  assert.ok(!lookUp('61.93(e)(7)').codes[0].maybe.includes('Training for solo cross-country'));
});

test('look up: 61.87(c), alone and together with (d)', () => {
  const c = ['61.87(c)(1)', '61.87(c)(2)'];
  assert.deepEqual(found('61.87(c)'), c);
  assert.deepEqual(found('61.87(c)(2)'), ['61.87(c)(2)']);
  for (const text of ['61.87(c,d)', '61.87(c)(d)', '61.87(c) and (d)', '61.87(c), 61.87(d)', '61.87']) {
    assert.deepEqual(found(text), [...c, ...Object.keys(FAMILIES.presolo.items).map(i => `61.87(d)(${i})`)], text);
    assert.deepEqual(lookUp(text).unknown, [], text);
  }
  assert.deepEqual(found('61.87(c,d)(3)'), [...c, '61.87(d)(3)']);
  assert.deepEqual(found('61.87(c)(1), (d)(3,10)'), ['61.87(c)(1)', '61.87(d)(3)', '61.87(d)(10)']);
});

test('look up: one unknown paragraph does not hide the others', () => {
  const r = lookUp('61.87(b,d)(3), 61.105(a,b)(8), 61.109(a)(2), (b)(1)');
  assert.deepEqual(r.codes.map(c => c.code), ['61.87(d)(3)', '61.105(b)(8)', '61.109(a)(2)']);
  assert.deepEqual(r.unknown, ['61.87(b)', '61.105(a)', '61.109(b)(1)']);
});

test('ACS codes: every code works in the search and in the look up', () => {
  const acsLabels = code => all.filter(a => a.acs.some(own => own === code || own.startsWith(`${code}.`))).map(a => a.label);
  for (const code of Object.keys(ACS)) {
    const [seen] = lookUp(code).codes;
    assert.equal(seen.text, ACS[code]);
    assert.deepEqual(seen.topics, acsLabels(code), code);
    assert.ok(seen.topics.length, code);
    const inLesson = [...find(code).matches, ...find(code, 'solo').matches].map(a => a.label);
    for (const label of seen.topics) assert.ok(inLesson.includes(label), `${code} ${label}`);
  }
});

test('ACS codes: a detailed code that is not listed gives its task', () => {
  for (const text of ['PA.IV.B.K3', 'pa.iv.b.k3', 'PA IV B K3', 'PA.IV.B.S12']) {
    const r = find(text);
    assert.equal(r.task, 'PA.IV.B', text);
    assert.deepEqual(labels(r.matches), labels(find('PA.IV.B').matches), text);
    const seen = lookUp(text);
    assert.equal(seen.codes[0].text, 'Part of PA.IV.B, Normal approach and landing', text);
    assert.deepEqual([seen.codes.length, seen.unknown], [1, []], text);
    assert.ok(seen.codes[0].topics.includes('Landings'), text);
  }
  assert.equal(find('PA.VI.B.K1').task, undefined);
  assert.deepEqual(labels(find('PA VI B K1').matches), ['VOR navigation']);
  assert.deepEqual(lookUp('PA.IV.B, PA.IV.B.K3; PA.X.A.K1').codes.map(c => c.code), ['PA.IV.B', 'PA.IV.B.K3']);
  assert.deepEqual(lookUp('PA.X.A.K1').unknown, ['PA.X.A.K1']);
  for (const text of ['PA.X.A.K1', 'PA.']) assert.equal(find(text).task, undefined, text);
});

test('start page: only airplane, single-engine land has more than the flight review', () => {
  const built = CATEGORIES.flatMap(c => c.classes.flatMap(k => trainingsFor(c, k).filter(t => t.built).map(t => `${c.id}/${k.id}/${t.id}`)));
  const reviews = CATEGORIES.flatMap(c => c.classes.map(k => `${c.id}/${k.id}/review`));
  assert.deepEqual([...built].sort(), [DEFAULT_PROGRAM, 'airplane/asel/additional', ...reviews].sort());
  assert.ok(!isBuilt('airplane/none/review'));
  assert.equal(readProgram(DEFAULT_PROGRAM).title, 'Private Pilot, airplane, single-engine land');
  assert.ok(!isBuilt('airplane/amel/private') && !isBuilt(null));
});

test('start page: every combination can be read, and unknown ones are refused', () => {
  for (const c of CATEGORIES) for (const k of c.classes) for (const t of trainingsFor(c, k)) assert.ok(readProgram(`${c.id}/${k.id}/${t.id}`));
  for (const id of [null, '', 'airplane', 'airplane/helicopter/private', 'rotorcraft/gyroplane/instrument']) assert.equal(readProgram(id), null);
});

test('start page: changing a level keeps the lower levels that still exist', () => {
  assert.equal(changeProgram('airplane/amel/commercial', 'class', 'ases'), 'airplane/ases/commercial');
  assert.equal(changeProgram('airplane/amel/commercial', 'category', 'rotorcraft'), 'rotorcraft/helicopter/commercial');
  assert.equal(changeProgram('rotorcraft/helicopter/instrument', 'class', 'gyroplane'), 'rotorcraft/gyroplane/private');
});

test('start page: the categories and classes are those of 61.5(b)', () => {
  assert.deepEqual(CATEGORIES.map(c => [c.label, ...c.classes.map(k => k.label).filter(Boolean)]), [
    ['Airplane', 'Single-engine land', 'Multiengine land', 'Single-engine sea', 'Multiengine sea'],
    ['Rotorcraft', 'Helicopter', 'Gyroplane'],
    ['Glider'],
    ['Lighter-than-air', 'Airship', 'Balloon'],
    ['Powered-lift'],
    ['Powered parachute', 'Land', 'Sea'],
    ['Weight-shift-control aircraft', 'Land', 'Sea'],
  ]);
  assert.equal(readProgram('glider/none/private').title, 'Private Pilot, glider');
});

test('start page: instrument, commercial and additional training only where Part 61 has them', () => {
  const having = id => CATEGORIES.filter(c => c.classes.some(k => trainingsFor(c, k).some(t => t.id === id))).map(c => c.id);
  assert.deepEqual(having('instrument'), ['airplane', 'rotorcraft', 'poweredlift']);
  assert.deepEqual(having('commercial'), ['airplane', 'rotorcraft', 'glider', 'lta', 'poweredlift']);
  assert.deepEqual(having('additional'), ['airplane', 'glider']);
  assert.equal(readProgram('rotorcraft/helicopter/additional'), null);
  assert.equal(having('review').length, CATEGORIES.length);
  // Another category without the chosen training gives its first one.
  assert.equal(changeProgram('airplane/asel/additional', 'category', 'lta'), 'lta/airship/private');
});

const privatePilot = Object.keys(ENDORSEMENTS).filter(id => !ENDORSEMENTS[id].additional);
const circular = new URL('../local/ac61-65k.txt', import.meta.url);
test('endorsements: the texts are those of AC 61-65K, word for word', { skip: !existsSync(circular) && 'the circular is only on the development computer' }, () => {
  const plain = text => text.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ');
  const lines = readFileSync(circular, 'utf8').split(/\r?\n/).filter(l => !/^[\s\f]*(A-\d+|11\/14\/25.*|Appendix A)\s*$/.test(l));
  // A.3 introduces the abbreviation M/M; the app always writes the short form.
  const source = plain(lines.join(' ')).replace('[make and model (M/M)]', '[M/M]');
  for (const [id, e] of Object.entries(ENDORSEMENTS)) {
    const heading = [...source.split(plain(e.text))[0].matchAll(/ (A\.\d+) (?=[A-Z])/g)].at(-1)[1];
    assert.ok(source.includes(plain(e.text)), `${id} differs from the circular`);
    assert.equal(heading, e.ac, id);
  }
});

test('endorsements: every one is offered once, and every blank is known', () => {
  const listed = ENDORSEMENT_GROUPS.flatMap(g => g.items.flatMap(s => s.list));
  assert.deepEqual([...listed].sort(), privatePilot.sort());
  const elsewhere = Object.keys(ENDORSEMENTS).filter(id => ENDORSEMENTS[id].additional);
  assert.ok(elsewhere.every(id => TRAININGS.some(t => t.endorsement === id)));
  assert.equal(listed.length, 20);
  for (const [id, e] of Object.entries(ENDORSEMENTS)) {
    assert.ok(e.conditions.length && e.rule && e.title, id);
    for (const p of textParts(`${e.text} ${e.missing?.add || ''}`)) assert.ok(p.text || p.blank || p.fixed || p.field, `${id}: ${p.placeholder}`);
  }
});

test('endorsements: the student is never a field', () => {
  for (const id of Object.keys(ENDORSEMENTS)) assert.ok(fieldsOf(id).every(f => !/name, MI|student|document/i.test(f.label)), id);
  assert.deepEqual(fieldsOf('a10').map(f => f.key), ['a10.origin', 'a10.route', 'a10.airports', 'model', 'a10.date', 'a10.limits']);
});

test('endorsements: the text needs every condition', () => {
  assert.ok(!allConfirmed('a6', ['a6:0', 'a6:1']));
  assert.ok(allConfirmed('a6', ['a6:0', 'a6:1', 'a6:2']));
});

test('endorsements: search by word, circular number and regulation', () => {
  const ids = q => searchEndorsements(q).map(s => s.id);
  assert.deepEqual(ids('checkride'), ['practical', 'retest']);
  assert.deepEqual(ids('A.6'), ['first-solo']);
  assert.deepEqual(ids('a1'), ['practical']);
  assert.deepEqual(ids('61.87(n)'), ['first-solo']);
  assert.deepEqual(ids('61.93(c)'), ['solo-xc', 'solo-xc-flight']);
  assert.equal(ids('endorsements').length, 16);
  assert.deepEqual(ids('tailwheel'), ['tailwheel']);
  assert.deepEqual(ids('61.31(f)'), ['high-performance']);
  for (const q of ['', 'a', 'magneto', '61.105']) assert.deepEqual(ids(q), []);
});

test('checklist: every endorsement is in it, and every item opens a situation that holds it', () => {
  const items = Object.entries(CHECK_ITEMS);
  assert.deepEqual(items.flatMap(([, i]) => i.ids).sort(), privatePilot.sort());
  const situation = id => ENDORSEMENT_GROUPS.flatMap(g => g.items).find(s => s.id === id);
  for (const [id, i] of items) assert.ok(situation(i.open).list.some(e => i.ids.includes(e)), id);
  for (const s of STAGES) {
    const used = [...s.need, ...s.maybe, ...s.earlier];
    assert.equal(new Set(used).size, used.length, s.id);
    for (const id of used) assert.ok(CHECK_ITEMS[id], id);
    for (const [id, open] of Object.entries(s.open || {})) assert.ok(situation(open).list.some(e => CHECK_ITEMS[id].ids.includes(e)));
  }
});

test('checklist: 90 days and 2 calendar months', () => {
  assert.equal(lastDay('solo', '2026-12-01'), '2027-03-01');
  assert.equal(lastDay('prerequisites', '2026-12-15'), '2027-02-28');
  assert.ok(dateStatus('solo', '2026-12-01', '2027-03-01').ok);
  assert.ok(!dateStatus('solo', '2026-12-01', '2027-03-02').ok);
  assert.ok(!dateStatus('solo', '2027-01-01', '2026-12-28').ok);
});

test('checklist: what is still needed', () => {
  for (const id of ['first', 'solo', 'xc']) assert.ok(STAGES.find(s => s.id === id).maybe.includes('highperf'));
  const xc = STAGES.find(s => s.id === 'xc');
  const today = '2026-12-28';
  assert.deepEqual(stillNeeded(xc, { solo: { date: '2026-12-01' }, citizenship: {} }, today), ['xc', 'xcflight', 'pretest', 'pretraining']);
  assert.ok(stillNeeded(xc, { solo: { date: '2026-09-01' } }, today).includes('solo'));
  assert.ok(!stillNeeded(xc, { repeat: {} }, today).includes('xcflight'));
  const practical = STAGES.find(s => s.id === 'practical');
  assert.ok(!stillNeeded(practical, { solo: { date: '2026-01-01' } }, today).includes('solo'), 'an old solo endorsement is fine for the practical test');
});

test('sources: every regulation the app cites is watched, and the versions agree', () => {
  const watched = SOURCES.flatMap(s => s.ecfr?.sections || []);
  const cited = [...Object.values(FAMILIES).map(f => f.prefix), ...Object.values(ENDORSEMENTS).map(e => e.rule),
    ...CATEGORIES.filter(c => c.additional).map(c => c.additional.ref), '61.65', '61.1', '61.110', ...LISTS.filter(l => !l.ref).map(l => l.id)].map(r => r.match(/(61|1552)\.\d+/)[0]);
  for (const section of cited) assert.ok(watched.includes(section), section);
  const part61 = SOURCES.find(s => s.id === 'part61');
  assert.ok(part61.version.endsWith(CHECKED.part61));
  assert.equal(showDate(part61.since), CHECKED.part61.replace('December', 'Dec'));
  assert.equal(SOURCES.find(s => s.id === 'acs').version, CHECKED.acs);
});

test('sources: only later changes in used sections give a warning', () => {
  const v = (identifier, issue_date, title = '14') => ({ identifier, issue_date, title });
  const changes = readChanges([{ content_versions: [v('61.87', '2027-01-05'), v('61.87', '2027-02-05'), v('61.411', '2027-01-05'), v('61.93', '2026-12-22'), v('61.14', '2027-03-01')] },
    { content_versions: [v('1552.7', '2027-01-09', '49')] }]);
  assert.deepEqual(changes, { part61: [{ section: '61.87', date: '2027-02-05' }], acs: [{ section: '61.14', date: '2027-03-01' }], tsa: [{ section: '1552.7', date: '2027-01-09' }] });
  assert.equal(questionsFor().length, 2);
  assert.match(questionsFor()[0], /title-14\.json\?part=61&issue_date%5Bgte%5D=2026-12-23$/);
});

test('sources: the circular has to be checked by hand every 90 days', () => {
  const circular = SOURCES.find(s => s.byHand);
  assert.ok(!handCheckDue(circular, '2027-03-28'));
  assert.ok(handCheckDue(circular, '2027-03-29'));
});

test('review: lists every draft once, with only codes that exist', () => {
  const ids = Object.fromEntries(PARTS.map(p => [p.id, p.items.map(i => i.id)]));
  assert.deepEqual([...(ids.endorsements || [])].sort(), Object.keys(ENDORSEMENTS).filter(id => !ENDORSEMENTS[id].confirmed).sort());
  assert.deepEqual(ids.activities || [], all.filter(a => !a.confirmed).map(a => a.id));
  assert.deepEqual(ids.lists || [], LISTS.filter(l => !l.confirmed).map(l => `list-${l.id}`));
  assert.deepEqual(ids.stages || [], STAGES.filter(s => !s.confirmed).map(s => `stage-${s.id}`));
  for (const i of PARTS.flatMap(p => p.items)) {
    assert.ok(i.blocks.length, i.id);
    assert.ok(!JSON.stringify(i).includes('undefined'), i.id);
    for (const [code, text] of i.blocks.flatMap(b => b.codes || [])) assert.ok(code && text, `${i.id} ${code}`);
  }
});

test('review: an answer counts until the item changes, and Change needs an explanation', () => {
  const items = ['one', 'two', 'three', 'four'].map(id => ({ id, title: id.toUpperCase(), blocks: [] }));
  const part = { title: 'Part', items };
  const answers = {
    one: { ok: true, note: '', mark: mark(items[0]) },
    two: { ok: false, note: ' remove\n61.105(b)(12) ', mark: mark(items[1]) },
    three: { ok: false, note: ' ', mark: mark(items[2]) },
    four: { ok: true, note: '', mark: 'older' },
  };
  assert.deepEqual(items.map(i => answerOf(i, answers)), ['ok', 'change', 'unfinished', 'again']);
  assert.equal(answerOf(items[0], {}), null);
  assert.equal(doneIn(part, answers), 2);
  assert.deepEqual([nextOpen(part, answers), nextOpen(part, answers, 2), nextOpen(part, answers, 3)], [2, 3, 2]);
  assert.equal(nextOpen({ items: items.slice(0, 2) }, answers), -1);
  assert.equal(report(answers, '30', [part]), 'Logbook Codes review, version 30\n\nPart: 2 of 4 done\nCorrect: one\nChange two (TWO): remove 61.105(b)(12)\nChange three (THREE): no explanation yet');
});

test('additional training: the logbook line has one entry per paragraph', () => {
  const line = (id, done) => trainingLines(findTraining(id), done).join(', ');
  assert.equal(line('tailwheel', ['61.31(i)(1):iii', '61.31(i)(1):i']), '61.31(i)(1)(i,iii)');
  assert.equal(line('altitude', ['61.31(g)(2):iii', '61.31(g)(1):iii', '61.31(g)(1):ix']), '61.31(g)(1)(iii,ix), 61.31(g)(2)(iii)');
  assert.equal(line('complex', ['61.31(e)(1)(i):ground']), '61.31(e)(1)(i)');
  assert.equal(line('highperf', ['61.31(f)(1)(i):ground', '61.31(f)(1)(i):flight']), '61.31(f)(1)(i)');
  assert.equal(line('review', ['61.56(a):1', '61.56(a):2']), '61.56(a)(1,2)');
  assert.equal(line('review', ['61.31(i)(1):i']), '');
});

test('additional training: earlier lessons count for the endorsement, not for the line', () => {
  const t = findTraining('tailwheel');
  const missing = (done, earlier) => trainingMissing(t, done, earlier).map(i => i.code);
  assert.deepEqual(missing([], []), ['61.31(i)(1)(i)', '61.31(i)(1)(ii)', '61.31(i)(1)(iii)']);
  assert.deepEqual(missing(['61.31(i)(1):i'], ['61.31(i)(1):ii']), ['61.31(i)(1)(iii)']);
  assert.deepEqual(missing(['61.31(i)(1):i', '61.31(i)(1):iii'], ['61.31(i)(1):ii']), []);
});

test('additional training: every training has its endorsement, items and exceptions', () => {
  assert.equal(new Set(TRAININGS.map(t => t.id)).size, 5);
  for (const t of TRAININGS) {
    const e = ENDORSEMENTS[t.endorsement];
    assert.ok(e.rule.startsWith(t.rule), t.id);
    assert.ok(t.help && t.except.length, t.id);
    const keys = trainingItems(t).map(i => i.key);
    assert.equal(new Set(keys).size, keys.length, t.id);
    assert.ok(trainingItems(t).every(i => i.code.startsWith(t.rule) && i.text), t.id);
  }
  assert.deepEqual(findTraining('altitude').groups.map(g => Object.keys(g.items).length), [9, 3]);
  assert.deepEqual(fieldsOf('a69'), [{ key: 'a69.date', label: 'Date of the review' }]);
});

test('additional training: a flight review counts through the 24th calendar month after it', () => {
  assert.equal(reviewLastDay('2026-01-10'), '2028-01-31');
  assert.equal(reviewLastDay('2026-02-28'), '2028-02-29');
  assert.equal(reviewLastDay('2026-12-31'), '2028-12-31');
});

test('flight review: gliders and helicopters have their own conditions', () => {
  const plain = conditionsOf('a69', ['airplane', 'asel']);
  assert.deepEqual(plain, ENDORSEMENTS.a69.conditions);
  const glider = conditionsOf('a69', ['glider', 'none']);
  assert.match(glider[0], /3 instructional flights/);
  assert.deepEqual(glider.slice(1), plain.slice(1));
  const helicopter = conditionsOf('a69', ['rotorcraft', 'helicopter']);
  assert.deepEqual(helicopter.slice(0, 4), plain);
  assert.match(helicopter[4], /R-22 or R-44/);
  const four = [0, 1, 2, 3].map(i => `a69:${i}`);
  assert.ok(allConfirmed('a69', four, ['rotorcraft', 'gyroplane']));
  assert.ok(!allConfirmed('a69', four, ['rotorcraft', 'helicopter']));
  assert.ok(allConfirmed('a69', [...four, 'a69:4'], ['rotorcraft', 'helicopter']));
  const kinds = CATEGORIES.flatMap(c => [c.id, ...c.classes.map(k => k.id)]);
  for (const k of [...Object.keys(ENDORSEMENTS.a69.differs), ...Object.keys(findTraining('review').warnings)]) assert.ok(kinds.includes(k), k);
});

const codesIn = id => listItems(findList(id)).map(i => itemCode(findList(id), i));

test('training checklist: the lists, in the order of the training', () => {
  assert.deepEqual(LISTS.map(l => l.id), ['61.103', '61.105', '61.87', '61.93', '61.107', '61.109', 'acs']);
  assert.equal(codesIn('61.105').length, 13);
  assert.equal(codesIn('61.107').length, 12);
  assert.equal(codesIn('61.87').filter(c => c.startsWith('61.87(d)')).length, 15);
  assert.equal(codesIn('61.93').filter(c => c.startsWith('61.93(e)')).length, 12);
  // Every specific code of 61.109(a) that the logbook line can give is in the list.
  for (const item of Object.keys(FAMILIES.experience.items)) assert.ok(codesIn('61.109').includes(`61.109${item}`), item);
  for (const l of LISTS) {
    const all = [...listItems(l), ...(l.optional?.items || [])];
    assert.equal(new Set(all.map(i => itemKey(l, i))).size, all.length, l.id);
    assert.ok(all.every(i => i.code && i.text), l.id);
    for (const i of all) if (i.replaces) assert.ok(all.some(o => o.code === i.replaces), i.code);
  }
});

test('training checklist: hours are read with a point or a comma', () => {
  assert.deepEqual(['12.5', '12,5', ' 3 ', '', undefined, '.5'].map(readHours), [12.5, 12.5, 3, 0, 0, 0.5]);
  assert.deepEqual(['abc', '1.2.3', '-4', '.', '3h'].map(readHours), [null, null, null, null, null]);
  const night = listItems(findList('61.109')).find(i => i.code === '(a)(2)');
  assert.deepEqual(['', '1.7', '2,96', '3', '3.4', 'abc'].map(t => hoursLeft(night, t)), [3, 1.3, 0.04, 0, 0, 3]);
});

test('training checklist: what is missing, and what follows from other items', () => {
  const l = findList('61.109');
  const hours = Object.fromEntries(listItems(l).filter(i => i.hours).map(i => [itemKey(l, i), String(i.hours)]));
  const flights = listItems(l).filter(i => !i.hours).map(i => itemKey(l, i));
  assert.equal(missingIn(l, [], {}).length, 12);
  assert.deepEqual(missingIn(l, flights, { ...hours, '61.109:(a)(3)': '2.9' }).map(i => i.code), ['(a)(3)']);
  assert.equal(missingIn(l, flights, hours).length, 0);
  // 61.103(g) is complete when 61.109 is.
  const general = findList('61.103');
  const g = listItems(general).find(i => i.code === '(g)');
  assert.ok(!isFound(general, g, [...flights, '61.103:(g)'], {}));
  assert.ok(isFound(general, g, flights, hours));
  // Repeated flights within 50 NM need no endorsement for each flight, 61.93(b)(2)(iv).
  const xc = findList('61.93');
  const missing = found => missingIn(xc, found, {}).map(i => i.code);
  assert.ok(missing([]).includes('(c)(3)'));
  assert.ok(!missing(['61.93:(b)(2)']).includes('(c)(3)') && missing(['61.93:(b)(2)']).includes('(c)(1,2)'));
  assert.ok(missing(['61.93:(b)(1)']).includes('(c)(3)'));
});

test('training checklist: a box of the endorsement checklist is ticked in every list that has it', () => {
  const situations = ENDORSEMENT_GROUPS.flatMap(g => g.items);
  const shared = LISTS.flatMap(l => allItems(l).filter(i => i.same).map(i => ({ l, i })));
  for (const { l, i } of shared) {
    const item = CHECK_ITEMS[i.same];
    assert.ok(item, i.same);
    const own = situations.find(s => s.id === (i.open || item.open)).list.find(e => item.ids.includes(e));
    assert.ok(own && i.note.includes(`${ENDORSEMENTS[own].ac}`), `${l.id}${i.code} names its endorsement`);
  }
  // Every item that names an endorsement has the link.
  for (const l of LISTS) for (const i of allItems(l)) if (/\bA\.\d/.test(i.note || '')) assert.ok(i.same, l.id + i.code);
  assert.deepEqual(foundKeys(['61.105:(b)(1)'], id => id === 'pretraining'), ['61.105:(b)(1)', '61.87:(c)(2)', '61.93:(a)(2)(iii)']);
  const xc = findList('61.93');
  assert.ok(!missingIn(xc, foundKeys([], id => id === 'repeat'), {}).some(i => i.code === '(c)(3)'));
});

test('checklist: an endorsement with every condition confirmed ticks its box, never the other way', () => {
  // Every endorsement that is offered for Private Pilot has exactly one box.
  for (const id of ENDORSEMENT_GROUPS.flatMap(g => g.items).flatMap(s => s.list)) {
    assert.equal(Object.values(CHECK_ITEMS).filter(i => i.ids.includes(id)).length, 1, id);
  }
  const all = ['a3:0', 'a3:1', 'a3:2'];
  const less = ['a3:0', 'a3:2'];
  assert.deepEqual(followConditions({}, 'pretest', [], ['a3:0']), {});
  const auto = followConditions({}, 'pretest', less, all);
  assert.deepEqual(auto, { pretest: { auto: true } });
  assert.deepEqual(followConditions(auto, 'pretest', all, less), {});
  // Ticked by hand, because it was found in the logbook: the conditions do not take that away.
  assert.deepEqual(followConditions({ pretest: {} }, 'pretest', less, all), { pretest: {} });
  assert.deepEqual(followConditions({ pretest: {} }, 'pretest', all, less), { pretest: {} });
  // A.6 and A.7 share a box; one of them is enough.
  assert.equal(itemOf('a7'), 'solo');
  assert.ok(isCertified('solo', ['a7:0', 'a7:1', 'a7:2']) && !isCertified('solo', ['a6:0', 'a7:1', 'a7:2']));
});

test('every endorsement that expires asks for a date', () => {
  const dated = Object.values(CHECK_ITEMS).filter(i => i.expires).flatMap(i => i.ids);
  const expires = Object.keys(ENDORSEMENTS).filter(id => /90 days|calendar month/.test(ENDORSEMENTS[id].valid || ''));
  // The flight review has a date of its own, which is part of its text.
  assert.deepEqual([...dated].sort(), expires.filter(id => id !== 'a69').sort());
  assert.deepEqual([...dated].sort(), ['a1', 'a12', 'a13', 'a5', 'a6', 'a7']);
});

test('endorsements: the date in front, and the day it expires at the end', () => {
  assert.equal(datedText('a7', true), 'On [signed on] I certify that [First name, MI, Last name] has received the required training to qualify for solo flying. I have determined that they meet the applicable requirements of 14 CFR § 61.87(p) and are proficient to make solo flights in [M/M]. This endorsement expires on [end date].');
  assert.equal(datedText('a69'), ENDORSEMENTS.a69.text);
  // The date of the flight is also the date of this endorsement.
  assert.equal(datedText('a10'), ENDORSEMENTS.a10.text);
  assert.deepEqual(Object.keys(ENDORSEMENTS).filter(hasOwnDate), ['a10', 'a69']);
  for (const [id, e] of Object.entries(ENDORSEMENTS)) {
    if (id === 'a69' || id === 'a10') continue;
    // "On 30 Dec 2026 I certify that" or "I have reviewed".
    assert.match(datedText(id), /^On \[signed on\] I (certify that|have reviewed) /, id);
    assert.equal(datedText(id), `On [signed on] ${e.text}`, id);
  }
});

const acsText = new URL('../local/acs6c.txt', import.meta.url);
test('training checklist: the ACS list has every task for single-engine land, as the ACS names it', { skip: !existsSync(acsText) }, () => {
  const expected = [];
  let area;
  for (const line of readFileSync(acsText, 'utf8').split(/\r?\n/)) {
    if (/^\s*Appendix/.test(line) && expected.length) break;
    // The table of contents: the titles in the text itself have typing errors in this reprint.
    const heading = line.match(/^\s*Area of Operation ([IVX]+)\./);
    if (heading && area && heading[1] === 'I') break;
    if (heading) [, area] = heading;
    const task = line.match(/^\s+Task ([A-Z])\. (.*?)\s*\.{3}/);
    if (!task) continue;
    const classes = task[2].match(/\((A[SM]E[SL].*?)\)/)?.[1];
    if (area === 'X' || /Seaplane/.test(task[2]) || (classes && !classes.includes('ASEL'))) continue;
    expected.push([`PA.${area}.${task[1]}`, task[2].replace(/\s*\((A[SM]E[SL].*?)\)/, '').trim().toLowerCase()]);
  }
  const list = listItems(findList('acs'));
  // I.I, only for seaplanes, runs over two lines in the table of contents.
  assert.deepEqual(list.map(i => [i.code, i.text.toLowerCase()]), expected.filter(([code]) => code !== 'PA.I.I'));
  assert.equal(list.length, 45);
  // Every task that the lesson page uses is in the list.
  const codes = list.map(i => i.code);
  for (const code of Object.keys(ACS)) assert.ok(codes.includes(code.split('.').slice(0, 3).join('.')), code);
});

const pointsOf = code => ['K', 'R', 'S'].flatMap(l => ACS_POINTS[code][l].map(([n, text]) => ({ code: `${code}.${l}${n}`, text })));
const allPoints = Object.keys(ACS_POINTS).flatMap(pointsOf);

test('ACS points: every task has them, in order, without seaplane and archived points', () => {
  assert.deepEqual(Object.keys(ACS_POINTS), listItems(findList('acs')).map(i => i.code));
  assert.equal(new Set(allPoints.map(p => p.code)).size, allPoints.length);
  for (const [code, t] of Object.entries(ACS_POINTS)) {
    assert.ok(t.K.length && t.R.length, code);
    // Two tasks have no skills in the ACS.
    assert.equal(!t.S.length, ['PA.VII.D', 'PA.XI.A'].includes(code), code);
    for (const l of ['K', 'R', 'S']) {
      const order = t[l].map(([n]) => parseInt(n, 10) * 1000 + (n.match(/[a-z]/)?.[0].charCodeAt(0) || 0));
      assert.deepEqual(order, [...order].sort((a, b) => a - b), code + l);
    }
  }
  for (const p of allPoints) assert.ok(/^[A-Z]/.test(p.text) && !/Archived|PA\.|[#\\<>]|\.\.|\(ASES, AMES\)\.?$/.test(p.text.replace('(ASEL, AMEL) or takeoff path (ASES, AMES).', '')), p.code + p.text);
  // Every code of the lesson page exists.
  for (const code of Object.keys(ACS).filter(c => c.split('.').length > 3)) assert.ok(allPoints.some(p => p.code === code), code);
});

test('ACS boxes: a task is complete when every point is, and its box ticks or clears them all', () => {
  const left = ticked => missingIn(findList('acs'), foundKeys(ticked, () => false), {}).map(i => i.code);
  const all = allPoints.filter(p => p.code.startsWith('PA.I.F.')).map(p => `acs:${p.code}`);
  // One by one, without the point that has parts: that one follows from its parts.
  let ticked = [];
  for (const k of all.filter(x => x !== 'acs:PA.I.F.K2')) {
    assert.ok(left(ticked).includes('PA.I.F'));
    ticked = toggleAcs(k, ticked);
  }
  assert.ok(!left(ticked).includes('PA.I.F') && left(ticked).length === 44);
  assert.equal(acsState('acs:PA.I.F.K2', ticked), 'all');
  assert.deepEqual(acsCount('PA.I.F', ticked), { done: all.length, all: all.length });
  // One point less, and the task is no longer complete.
  ticked = toggleAcs('acs:PA.I.F.K2a', ticked);
  assert.deepEqual([acsState('acs:PA.I.F', ticked), acsState('acs:PA.I.F.K2', ticked), acsCount('PA.I.F', ticked).done], ['some', 'some', all.length - 2]);
  ticked = toggleAcs('acs:PA.I.F', ticked);
  assert.equal(acsState('acs:PA.I.F', ticked), 'all');
  assert.deepEqual(toggleAcs('acs:PA.I.F', ticked), []);
  for (const code of Object.keys(ACS_POINTS)) assert.equal(acsState(`acs:${code}`, toggleAcs(`acs:${code}`, [])), 'all', code);
});

// Made from the PDF of the FAA by local/tools/faa.py: the words next to every code.
const faaPoints = new URL('../local/acs6c-faa.json', import.meta.url);
test('ACS points: every point has the words of the FAA, and none is left out by mistake', { skip: !existsSync(faaPoints) }, () => {
  const plain = text => text.replace(/^[a-z]\. /, '').replace(/([a-z])- (?=[a-z])/gi, '$1-').replace(/[‘’]/g, '\'').replace(/[“”]/g, '"').replace(/–/g, '-')
    .replace('(POH)\\Airplane', '(POH)/Airplane').replace('recognition impending', 'recognition of impending');
  const faa = JSON.parse(readFileSync(faaPoints, 'utf8'));
  for (const p of allPoints) assert.equal(p.text, plain(faa[p.code]), p.code);
  const left = Object.keys(faa).filter(c => ACS_POINTS[c.split('.').slice(0, 3).join('.')] && !allPoints.some(p => p.code === c));
  for (const c of left) assert.match(faa[c], /\[Archived\]|\(ASES, AMES\)\.?$/, c);
});
