import { FAMILIES, GROUND, FLIGHT, SOLO, ACS } from './data.js';
import { FAMILY_KEYS, describe, sortCodes } from './logic.js';

const ACTIVITIES = [...GROUND, ...[...FLIGHT, ...SOLO].flatMap(g => g.items)];

// The other way round: from a pasted logbook code, or a whole entry, to the topics that go with it.
// fits: activities of which every code is in the entry. unknown: codes the app does not have.
export function lookUp(text) {
  const { keys, acs, unknown } = readCodes(text);
  const codes = sortCodes(keys.map(key => {
    const [family, item] = key.split(':');
    return { key, family, item };
  })).map(c => ({
    ...describe(c),
    topics: labels(a => has(a, c)),
    // An activity that suggests every code of a section says nothing about this one.
    maybe: labels(a => !has(a, c) && has(a.suggest, c) && a.suggest[c.family].length < Object.keys(FAMILIES[c.family].items).length),
  }));
  return {
    codes: [...codes, ...acs.map(code => ({
      key: code, code, text: ACS[code], maybe: [], topics: labels(a => a.acs.some(own => own === code || own.startsWith(`${code}.`))),
    }))],
    fits: keys.length > 1 ? fitting(new Set(keys)) : [],
    unknown,
  };
}

const labels = test => ACTIVITIES.filter(test).map(a => a.label);
const has = (source, { family, item }) => (source?.[family] || []).some(i => String(i) === item);

function fitting(entry) {
  const inEntry = family => [...entry].some(key => key.startsWith(`${family}:`));
  return ACTIVITIES.map(a => {
    // Pre-solo codes are missing after solo, and older entries have no 61.93(e): only compare them when present.
    const own = FAMILY_KEYS.filter(f => !['presolo', 'soloxc'].includes(f) || inEntry(f)).flatMap(f => (a[f] || []).map(i => `${f}:${i}`));
    return { a, count: own.length, all: own.every(key => entry.has(key)) };
  }).filter(x => x.all && x.count > 1).sort((x, y) => y.count - x.count).map(x => x.a.label);
}

const SECTIONS = {
  61.87: { family: 'presolo', prefix: ['d'] },
  61.93: { family: 'soloxc', prefix: ['e'] },
  61.105: { family: 'knowledge', prefix: ['b'] },
  61.107: { family: 'proficiency', prefix: ['b', '1'] },
  61.109: { family: 'experience', prefix: ['a'] },
};

function readCodes(input) {
  const text = input.toLowerCase().replace(/[‐-―]/g, '-');
  const keys = new Set();
  const acs = new Set();
  const unknown = new Set();
  for (const [code] of text.matchAll(/\bpa\s?\.\s?[ivx]+\.[a-z]\b(?:\.[krs]\d+[a-z]?)?/g)) {
    const [area, ...rest] = code.replace(/\s/g, '').split('.').slice(1);
    const wanted = ['PA', area.toUpperCase(), rest[0].toUpperCase(), ...rest.slice(1).map(r => r[0].toUpperCase() + r.slice(1))].join('.');
    (ACS[wanted] ? acs : unknown).add(wanted);
  }
  for (const [, number, rest] of text.matchAll(/\b61\s?\.\s?(\d+)((?:(?!\b61\s?\.\s?\d|\bpa\s?\.)[^])*)/g)) {
    const section = `61.${number}`;
    const tokens = readTokens(rest);
    const known = SECTIONS[section];
    const letter = tokens.find(t => /^[a-z]$/.test(t) && !/^[ivx]$/.test(t));
    // 61.107(b)(2) and higher are other aircraft than single-engine airplanes.
    const otherAircraft = known?.prefix[1] && tokens.some(t => /^\d/.test(t) && t !== known.prefix[1]);
    if (!known || otherAircraft || (letter && letter !== known.prefix[0])) {
      unknown.add(section + tokens.map(t => `(${t})`).join(''));
      continue;
    }
    const { family, prefix } = known;
    const items = family === 'experience' ? experienceItems(tokens) : tokens.filter(t => !prefix.includes(t));
    if (!items.length) Object.keys(FAMILIES[family].items).forEach(item => keys.add(`${family}:${item}`));
    for (const item of items) {
      if (FAMILIES[family].items[item]) keys.add(`${family}:${item}`);
      else unknown.add(family === 'experience' ? section + item : `${FAMILIES[family].prefix}(${item})`);
    }
  }
  return { keys: [...keys], acs: [...acs], unknown: [...unknown] };
}

// The parts between brackets that directly follow a section number: (d)(3,6), (d)(3)(6), (d) (3-6), (d)3,6.
// Reading stops at the first other text, so notes after a code are never taken for codes.
function readTokens(rest) {
  const text = rest
    .replace(/\)(\d+(?:,\d+)*|[ivx]+(?:,[ivx]+)*)(?=[\s,;.(]|$)/g, ')($1)')
    .replace(/(\(?)(\d+)\)?\s*(?:-|through|thru)\s*\(?(\d+)(\)?)/g, (all, open, from, to, close) => (
      +to > +from && to - from < 20 ? open + Array.from({ length: to - from + 1 }, (_, i) => +from + i).join(',') + close : all));
  const tokens = [];
  const group = /(?:[\s,;&]|and\b)*\(([^()]*)(?:\)|$)/y;
  for (let m = group.exec(text); m; m = group.exec(text)) {
    const parts = m[1].split(/[\s,;&]+|\band\b/).filter(Boolean);
    if (!parts.every(p => /^(\d{1,2}|[a-z]|[ivx]+)$/.test(p))) break;
    tokens.push(...parts);
  }
  return tokens;
}

// 61.109 has two levels: (a)(5)(i,ii) stands for (a)(5)(i) and (a)(5)(ii).
function experienceItems(tokens) {
  const items = [];
  let number = null;
  for (const t of tokens) {
    if (t === 'a') { items.push('(a)'); number = null; continue; }
    const parent = number && !/^\d/.test(t) ? `(a)(${number})` : '(a)';
    if (items.at(-1) === parent) items.pop();
    if (/^\d/.test(t)) number = t;
    items.push(`${parent}(${t})`);
  }
  return items;
}
