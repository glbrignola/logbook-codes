import { FAMILIES, GROUND, FLIGHT, SOLO, ACS } from './data.js';

export const FAMILY_KEYS = Object.keys(FAMILIES);

export const flightGroups = lesson => (lesson === 'solo' ? SOLO : FLIGHT);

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

const describe = c => {
  const f = FAMILIES[c.family];
  return { ...c, text: f.items[c.item], code: c.family === 'experience' ? f.prefix + c.item : `${f.prefix}(${c.item})` };
};

function sortCodes(codes) {
  const rank = c => FAMILY_KEYS.indexOf(c.family) * 100 + Object.keys(FAMILIES[c.family].items).indexOf(c.item);
  return codes.sort((a, b) => rank(a) - rank(b));
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
function byAcs(a, b) {
  const [, areaA, ...restA] = a.split('.');
  const [, areaB, ...restB] = b.split('.');
  return ROMAN.indexOf(areaA) - ROMAN.indexOf(areaB) || restA.join('.').localeCompare(restB.join('.'));
}
