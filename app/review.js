// What an instructor still has to review, and the text with the answers. No screen code: that is in review-page.js.
// Everything without `confirmed: true` in the data files is listed, so an item disappears here once it is confirmed there.
import { GROUND, FLIGHT, SOLO, ACS } from './data.js';
import { ENDORSEMENTS, ENDORSEMENT_GROUPS } from './endorsements.js';
import { CHECK_ITEMS, STAGES } from './checklist.js';
import { TRAININGS, trainingItems } from './additional.js';
import { LISTS, itemCode, listRef } from './requirements.js';
import { FAMILY_KEYS, describe } from './logic.js';

// A block has a heading and one of: `text`, `list` (sentences), or `codes` (a code with its meaning).
const block = (heading, content) => ({ heading, ...content });
const filled = blocks => blocks.filter(b => b.text || b.list?.length || b.codes?.length);

const codesOf = source => FAMILY_KEYS.flatMap(family => (source?.[family] || []).map(item => {
  const { code, text } = describe({ family, item: String(item) });
  return [code, text];
}));

const activityItem = (group, a) => ({
  id: a.id, title: a.label, sub: group,
  blocks: filled([
    block('Codes in the logbook line', { codes: codesOf(a) }),
    block('Only suggested, not ticked', { codes: codesOf(a.suggest) }),
    block('You must confirm first', { list: a.conditions }),
    block('ACS codes, shown separately', { codes: a.acs.map(code => [code, ACS[code]]) }),
  ]),
});

const endorsementItem = (group, id) => {
  const e = ENDORSEMENTS[id];
  return {
    id, title: `${e.ac} ${e.title}`, sub: `${group}, ${e.rule}`,
    blocks: filled([
      block('When', { text: e.when }),
      block('You must confirm first', { list: e.conditions }),
      block('FAA text, word for word', { text: e.text }),
      block('Note from the app', { text: e.missing?.what }),
      block('Extra sentence from the app', { text: e.missing?.add }),
      block('Valid', { text: e.valid }),
      block('Your own record', { text: e.record }),
    ]),
  };
};

const stageItem = s => {
  const list = (ids, earlier) => ids.map(id => {
    const c = CHECK_ITEMS[id];
    return earlier ? c.earlier || c.title : `${c.title}. ${c.note}`;
  });
  return {
    id: `stage-${s.id}`, title: s.title, sub: 'Stage of the training',
    blocks: filled([
      block('Needed now', { list: list(s.need) }),
      block('Only if it applies', { list: list(s.maybe) }),
      block('From earlier stages', { list: list(s.earlier, true) }),
    ]),
  };
};

const listItem = l => ({
  id: `list-${l.id}`, title: `${listRef(l)} ${l.title}`, sub: 'Training checklist',
  blocks: filled([
    block('Explanation', { text: l.help }),
    ...[...l.groups, ...(l.optional ? [l.optional] : [])].map(g => block(g.title, {
      codes: g.items.map(i => [itemCode(l, i), [i.hours ? `${i.text}: ${i.hours} hours` : i.text, i.note].filter(Boolean).join('. ')]),
    })),
    block('Good to know', { list: l.also }),
  ]),
});

const trainingItem = t => ({
  id: `training-${t.id}`, title: t.title, sub: t.rule,
  blocks: filled([
    block('Explanation', { text: t.help }),
    block('To tick, with the code', { codes: trainingItems(t).map(i => [i.code, i.or ? `${i.text}, ${i.or}` : i.text]) }),
    block('Who does not need it', { list: t.except }),
    block('Note', { text: t.exceptNote }),
    block('Extra for some aircraft', { list: [...Object.values(t.warnings || {}), ...Object.values(ENDORSEMENTS[t.endorsement].differs || {}).flatMap(d => Object.values(d).map(c => `To confirm: ${c}`))] }),
  ]),
});

const endorsements = [
  ...ENDORSEMENT_GROUPS.flatMap(g => g.items.flatMap(s => s.list.map(id => [g.group, id]))),
  ...TRAININGS.filter(t => ENDORSEMENTS[t.endorsement].additional).map(t => [t.own ? 'Pilots with a certificate' : 'Additional training', t.endorsement]),
];
const activities = [{ group: 'Discussed on the ground', items: GROUND }, ...FLIGHT, ...SOLO].flatMap(g => g.items.map(a => [g.group, a]));

export const PARTS = [
  { id: 'endorsements', title: 'Endorsements', help: 'Are the conditions and the notes correct and complete? The FAA text itself is copied from AC 61-65K.',
    items: endorsements.filter(([, id]) => !ENDORSEMENTS[id].confirmed).map(e => endorsementItem(...e)) },
  { id: 'activities', title: 'Activities', help: 'Are these the codes you would write? The app gives 61.87(d) only before the first solo, and adds 61.109(a) to a flight lesson, or 61.109(a)(5) to a solo flight, when nothing more specific applies.',
    items: activities.filter(([, a]) => !a.confirmed).map(a => activityItem(...a)) },
  { id: 'stages', title: 'Checklist stages', help: 'Are these the right endorsements for a student at this stage?',
    items: STAGES.filter(s => !s.confirmed).map(stageItem) },
  { id: 'trainings', title: 'Additional training and flight review', help: 'Are these the right items and codes for a pilot who already has a certificate?',
    items: TRAININGS.filter(t => !t.confirmed).map(trainingItem) },
  { id: 'lists', title: 'Training checklist', help: 'Is this what you check in the logbook of a student?',
    items: LISTS.filter(l => !l.confirmed).map(listItem) },
].filter(p => p.items.length);

// A short number for what the instructor saw. When the app changes an item, its old answer no longer counts.
export function mark(item) {
  let h = 5381;
  for (const c of JSON.stringify(item)) h = (h * 33 + c.codePointAt(0)) >>> 0;
  return h.toString(36);
}

// answers: { 'f-climb': { ok: false, note: 'add 61.105(b)(10)', mark: '1x2y3z' } }
// 'ok' | 'change' | 'unfinished' (Change without an explanation) | 'again' (the item changed after the answer) | null
export function answerOf(item, answers) {
  const a = answers[item.id];
  if (!a) return null;
  if (a.mark !== mark(item)) return 'again';
  if (a.ok) return 'ok';
  return a.note?.trim() ? 'change' : 'unfinished';
}

export const isDone = (item, answers) => ['ok', 'change'].includes(answerOf(item, answers));
export const doneIn = (part, answers) => part.items.filter(i => isDone(i, answers)).length;

// The first item without an answer after `from`, then from the start again. -1 when the part is done.
export function nextOpen(part, answers, from = -1) {
  const open = i => !isDone(part.items[i], answers);
  const order = part.items.map((_, i) => (from + 1 + i) % part.items.length);
  return order.find(open) ?? -1;
}

// The text that the instructor sends back.
export function report(answers, version, parts = PARTS) {
  const lines = [`Logbook Codes review, version ${version}`];
  for (const p of parts) {
    const having = kind => p.items.filter(i => answerOf(i, answers) === kind);
    lines.push('', `${p.title}: ${doneIn(p, answers)} of ${p.items.length} done`);
    if (having('ok').length) lines.push(`Correct: ${having('ok').map(i => i.id).join(', ')}`);
    for (const i of having('change')) lines.push(`Change ${i.id} (${i.title}): ${answers[i.id].note.trim().replace(/\s+/g, ' ')}`);
    for (const i of having('unfinished')) lines.push(`Change ${i.id} (${i.title}): no explanation yet`);
  }
  return lines.join('\n');
}
