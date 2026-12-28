import { FAMILIES, GROUND, FLIGHT, SOLO, ACS, SITUATIONS } from './data.js';

export const FAMILY_KEYS = Object.keys(FAMILIES);

export const flightGroups = lesson => (lesson === 'solo' ? SOLO : FLIGHT);

// The main screen: the topics of Part 61, and above them what was ticked with the search, so it can be unticked.
export function mainGroups(lesson, picked) {
  const groups = [...(lesson === 'solo' ? [] : [{ group: 'Discussed on the ground', items: GROUND }]), ...flightGroups(lesson)];
  const fromSearch = groups.flatMap(g => g.items).filter(a => a.searchOnly && picked.includes(a.id));
  return [{ group: 'Added with search', items: fromSearch }, ...groups.map(g => ({ ...g, items: g.items.filter(a => !a.searchOnly) }))];
}

// lesson: 'presolo' | 'postsolo' | 'solo'
export function buildResult({ lesson, picked, confirmed = [], removed = [], added = [] }) {
  const has = new Set(picked);
  const flight = flightGroups(lesson).flatMap(g => g.items).filter(a => has.has(a.id));
  const ground = GROUND.filter(a => has.has(a.id));
  const activities = [...ground, ...flight];

  const main = new Map();
  const extra = new Map();
  const put = (map, family, item, label) => {
    if (family === 'presolo' && lesson !== 'presolo') return;
    const key = `${family}:${item}`;
    if (!map.has(key)) map.set(key, { key, family, item: String(item), from: [] });
    if (label && !map.get(key).from.includes(label)) map.get(key).from.push(label);
  };

  const pending = [];
  for (const a of activities) {
    const open = (a.conditions || []).filter((_, i) => !confirmed.includes(`${a.id}:${i}`));
    for (const family of FAMILY_KEYS) {
      if (family === 'experience' && open.length) continue;
      for (const item of a[family] || []) put(main, family, item, a.label);
      for (const item of a.suggest?.[family] || []) put(extra, family, item, a.label);
    }
    if (a.conditions) pending.push({ activity: a, open: open.length });
  }

  // The general flight-training code applies unless a more specific one is logged.
  const hasExperience = [...main.values()].some(c => c.family === 'experience');
  if (flight.length && !hasExperience) put(main, 'experience', lesson === 'solo' ? '(a)(5)' : '(a)', null);

  // A detailed code such as (a)(2)(i) makes its parent (a)(2) redundant.
  const experience = [...main.values()].filter(c => c.family === 'experience');
  for (const c of experience) {
    if (experience.some(o => o !== c && o.item.startsWith(c.item))) main.delete(c.key);
  }

  const suggestions = [...extra.values()].filter(c => !main.has(c.key));
  for (const c of suggestions) if (added.includes(c.key)) main.set(c.key, { ...c, added: true });

  const codes = sortCodes([...main.values()]).map(c => ({ ...describe(c), on: !removed.includes(c.key) }));
  const acs = [...new Set(activities.flatMap(a => a.acs))].sort(byAcs).map(code => ({ code, text: ACS[code] }));

  return {
    codes,
    suggestions: sortCodes(suggestions.filter(c => !added.includes(c.key))).map(describe),
    lines: formatLines(codes.filter(c => c.on)),
    acs,
    conditions: pending,
    drafts: activities.filter(a => !a.confirmed).map(a => a.label),
  };
}

function formatLines(codes) {
  return FAMILY_KEYS.flatMap(family => {
    const items = codes.filter(c => c.family === family).map(c => c.item);
    if (!items.length) return [];
    const { prefix } = FAMILIES[family];
    return family === 'experience' ? items.map(i => prefix + i) : [`${prefix}(${items.join(',')})`];
  });
}

export const describe = c => {
  const f = FAMILIES[c.family];
  return { ...c, text: f.items[c.item], code: c.family === 'experience' ? f.prefix + c.item : `${f.prefix}(${c.item})` };
};

export function sortCodes(codes) {
  const rank = c => FAMILY_KEYS.indexOf(c.family) * 100 + Object.keys(FAMILIES[c.family].items).indexOf(c.item);
  return codes.sort((a, b) => rank(a) - rank(b));
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
function byAcs(a, b) {
  const [, areaA, ...restA] = a.split('.');
  const [, areaB, ...restB] = b.split('.');
  return ROMAN.indexOf(areaA) - ROMAN.indexOf(areaB) || restA.join('.').localeCompare(restB.join('.'));
}

// The app lists only some detailed ACS codes. Any other one, such as PA.IV.B.K3, belongs to its task PA.IV.B.
export function acsTask(code) {
  const task = code.toUpperCase().match(/^(PA\.[IVX]+\.[A-Z])\./)?.[1];
  return ACS[task] ? task : null;
}

const SMALL_WORDS = ['a', 'an', 'and', 'at', 'in', 'of', 'on', 'or', 'the', 'to', 'with'];
const split = text => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// Finds activities by name, by situation, and by code or meaning. Every activity appears once.
// Without any result it tries again with misspelled words corrected.
export function searchActivities(query, lesson) {
  const result = search(query, lesson);
  if (Object.values(result).some(list => list.length)) return result;
  const corrected = correct(query, lesson);
  return corrected ? { ...search(corrected, lesson), corrected } : result;
}

function correct(query, lesson) {
  const activities = searchable(lesson);
  const known = [...new Set([
    ...activities.map(a => `${a.label} ${a.words || ''}`),
    ...situationsFor(activities).map(s => `${s.title} ${s.words}`),
    ...activities.flatMap(a => meanings(a, lesson).map(m => m.text)),
  ].flatMap(split))];
  let changed = false;
  const words = split(query).map(word => {
    if (SMALL_WORDS.includes(word) || known.some(k => k.includes(word))) return word;
    const best = closest(word, known);
    if (best) changed = true;
    return best;
  });
  return changed && words.every(Boolean) ? words.join(' ') : null;
}

function closest(word, known) {
  const allowed = word.length < 4 ? 0 : word.length < 7 ? 1 : 2;
  let best = null;
  let bestDistance = allowed + 1;
  for (const k of known.filter(w => w.length > 3)) {
    // The start of a word counts too, so correcting already works while typing.
    const start = word.length > 4 ? distance(word, k.slice(0, word.length)) + 0.5 : Infinity;
    const d = Math.min(distance(word, k), start);
    if (d < bestDistance) [best, bestDistance] = [k, d];
  }
  return best;
}

// Number of typing mistakes between two words: a wrong, missing, extra or swapped letter counts as one.
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const searchable = lesson => [...(lesson === 'solo' ? [] : GROUND), ...flightGroups(lesson).flatMap(g => g.items)];
const situationsFor = activities => SITUATIONS.filter(s => activities.some(a => s.activities.includes(a.id)));

function search(query, lesson) {
  const all = searchable(lesson);
  const found = new Set();
  const take = test => all.filter(a => !found.has(a) && test(a)).map(a => (found.add(a), a));

  // An ACS code may be typed with spaces: "PA IV B".
  const typedCode = query.toLowerCase().trim().replace(/^pa[\s.]+(?=[ivx]+(?:[\s.]|$))/, 'pa.').replace(/^pa\..*/, c => c.replace(/[\s.]+/g, '.')).replace(/\s/g, '');
  if (/^(61|pa\.)/.test(typedCode)) {
    const withCode = wanted => take(a => [...meanings(a, lesson), ...soloXcCodes(a)].some(m => wanted.some(w => m.code.startsWith(w))));
    const matches = withCode(expandCode(typedCode));
    const task = matches.length ? null : acsTask(typedCode);
    const rest = { situations: [], related: [], other: [] };
    return task ? { matches: withCode([task.toLowerCase()]), ...rest, task } : { matches, ...rest };
  }

  const typed = split(query);
  const useful = typed.filter(w => !SMALL_WORDS.includes(w));
  // "stalls" also has to find "stall".
  const words = (useful.length ? useful : typed).map(w => (w.length > 3 ? w.replace(/([^s])s$/, '$1') : w));
  if (!words.length) return { matches: [], situations: [], related: [], other: [] };
  const startsAll = text => { const t = split(text); return words.every(w => t.some(x => x.startsWith(w))); };

  // Next to other words, a single letter only counts as a whole word, as in V-speeds.
  const matches = take(a => {
    const text = `${a.label} ${a.words || ''}`.toLowerCase();
    return words.every(w => (w.length === 1 && words.length > 1 ? split(text).includes(w) : text.includes(w)));
  });

  const available = situationsFor(all);
  const exact = available.filter(s => split(s.title).join(' ') === typed.join(' '));
  const situations = exact.length ? exact : available.filter(s => startsAll(`${s.title} ${s.words}`));
  const related = situations.length === 1 ? take(a => situations[0].activities.includes(a.id)) : [];

  const other = take(a => meanings(a, lesson).some(m => startsAll(m.text)));
  return { matches, situations, related, other };
}

function meanings(a, lesson) {
  const part61 = FAMILY_KEYS.filter(f => f !== 'soloxc' && (f !== 'presolo' || lesson === 'presolo'))
    .flatMap(family => (a[family] || []).map(item => describe({ family, item: String(item) })));
  return [...part61, ...a.acs.map(code => ({ code, text: ACS[code] }))].map(m => ({ code: m.code.toLowerCase(), text: m.text }));
}

// Only found by code: one 61.93(e) code covers many activities, so its meaning would give unrelated results.
const soloXcCodes = a => [...(a.soloxc || []), ...(a.suggest?.soloxc || [])].map(item => ({ code: `${FAMILIES.soloxc.prefix}(${item})` }));

// 61.87(d)(3,6) stands for 61.87(d)(3) and 61.87(d)(6).
function expandCode(code) {
  const list = code.match(/^(.*\()([^()]+,[^()]*)\)?$/);
  return list ? list[2].split(',').filter(Boolean).map(item => `${list[1]}${item})`) : [code];
}
