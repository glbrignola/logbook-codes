// Which endorsements a student should have at each stage of the Private Pilot training. The endorsements themselves, with
// their regulation, are in endorsements.js. Draft: not reviewed by an instructor yet.
import { allConfirmed } from './endorsements.js';
import { addDays, showDate } from './sources.js';

// `ids`: the endorsements that count. `open`: the situation with the text. `date`: what to fill in to see until when it is valid.
// `signed`: that date is the date of signing itself.
export const CHECK_ITEMS = {
  citizenship: { title: 'U.S. citizenship', ids: ['a14'], open: 'citizenship', note: 'Or a copy of the document is on file. For other nationalities the TSA has other rules.' },
  pretest: { title: 'Pre-solo knowledge test', ids: ['a3'], open: 'first-solo', note: 'For this make and model.' },
  pretraining: { title: 'Pre-solo flight training', ids: ['a4'], open: 'first-solo', note: 'For this make and model.' },
  solo: { title: 'Solo flight, not older than 90 days', earlier: 'Solo flight', ids: ['a6', 'a7'], open: 'next-solo', note: 'For this make and model. A.6 the first time, then A.7.', date: 'Date of the training' },
  night: { title: 'Solo at night', ids: ['a5'], open: 'night-solo', note: 'Only to fly solo at night.', date: 'Date of the night training' },
  near: { title: 'Another airport within 25 NM', ids: ['a8'], open: 'solo-25', note: 'Only to practice takeoffs and landings there.' },
  xc: { title: 'Solo cross-country, general', ids: ['a9'], open: 'solo-xc', note: 'For this category, make and model.' },
  xcflight: { title: 'Solo cross-country, each flight', ids: ['a10'], open: 'solo-xc-flight', note: 'A new one for every flight.' },
  repeat: { title: 'Repeated flights within 50 NM', ids: ['a11'], open: 'solo-50', note: 'Replaces the one for each flight on that route.' },
  classb: { title: 'Class B airspace', ids: ['a12'], open: 'class-b', note: 'Only to fly solo in that airspace.', date: 'Date of the endorsement', signed: true },
  classbairport: { title: 'Airport in Class B airspace', ids: ['a13'], open: 'class-b-airport', note: 'Only to use that airport solo.', date: 'Date of the endorsement', signed: true },
  highperf: { title: 'High-performance airplane', ids: ['a73'], open: 'high-performance', note: 'Only with an engine of more than 200 horsepower. One time.' },
  complex: { title: 'Complex airplane', ids: ['a72'], open: 'complex', note: 'Only with retractable gear, flaps and a controllable pitch propeller. One time.' },
  tailwheel: { title: 'Tailwheel airplane', ids: ['a75'], open: 'tailwheel', note: 'Only in a tailwheel airplane. One time.' },
  knowledge: { title: 'Knowledge test', ids: ['a36'], open: 'knowledge', note: 'Before the knowledge test.' },
  prerequisites: { title: 'Prerequisites for the practical test', ids: ['a1'], open: 'practical', note: 'Training within 2 calendar months before the month of application.', date: 'Date of the last training for the test', months: 2 },
  practical: { title: 'Practical test', ids: ['a37'], open: 'practical', note: 'In addition to the prerequisites.' },
  review: { title: 'Review of the knowledge test', ids: ['a2'], open: 'practical', note: 'Only when the test report shows deficient subjects.' },
  retest: { title: 'Retest after a failed test', ids: ['a77'], open: 'retest', note: 'Only after a failed test.' },
};

const PRESOLO = ['citizenship', 'pretest', 'pretraining'];
// `need`: must be there now. `maybe`: only when it applies. `earlier`: should be in the logbook from before, whatever its age.
export const STAGES = [
  { id: 'start', title: 'Start of training', need: ['citizenship'], maybe: [], earlier: [] },
  { id: 'first', title: 'First solo', need: [...PRESOLO, 'solo'], maybe: ['highperf', 'complex', 'tailwheel'], earlier: [], open: { solo: 'first-solo' } },
  { id: 'solo', title: 'Solo flights', need: ['solo'], maybe: ['highperf', 'complex', 'tailwheel', 'night', 'near', 'classb', 'classbairport'], earlier: PRESOLO },
  { id: 'xc', title: 'Solo cross-country', need: ['solo', 'xc', 'xcflight'], maybe: ['highperf', 'complex', 'tailwheel', 'repeat', 'night', 'classb', 'classbairport'], earlier: PRESOLO },
  { id: 'knowledge', title: 'Knowledge test', need: ['knowledge'], maybe: ['retest'], earlier: ['citizenship'] },
  { id: 'practical', title: 'Practical test', need: ['prerequisites', 'practical'], maybe: ['review', 'retest'], earlier: [...PRESOLO, 'solo', 'xc', 'xcflight', 'knowledge'] },
];

// The last day of the month that is `months` after the month of `date`.
export const endOfMonth = (date, months) => { const [y, m] = date.split('-').map(Number); return new Date(Date.UTC(y, m + months, 0)).toISOString().slice(0, 10); };
// The link goes one way. A box of the checklist means "found in the logbook"; a condition is certified by the instructor. So a
// box never ticks a condition, but an endorsement with every condition confirmed ticks its box. A.6 and A.7 share one box:
// one of the two is enough.
export const itemOf = endorsement => Object.keys(CHECK_ITEMS).find(k => CHECK_ITEMS[k].ids.includes(endorsement));
export const isCertified = (item, confirmed) => CHECK_ITEMS[item].ids.some(id => allConfirmed(id, confirmed));

// The boxes after one condition of `item` changed. `auto`: ticked by the conditions, not by hand, so it also goes away with them.
export function followConditions(seen, item, before, after) {
  const was = isCertified(item, before);
  const now = isCertified(item, after);
  if (now && !seen[item]) return { ...seen, [item]: { auto: true } };
  if (was && !now && seen[item]?.auto) return Object.fromEntries(Object.entries(seen).filter(([id]) => id !== item));
  return seen;
}

export const lastDay = (id, date) => (CHECK_ITEMS[id].months ? endOfMonth(date, CHECK_ITEMS[id].months) : addDays(date, 90));

// What the date means today. Without a date nothing is known, so nothing is claimed.
export function dateStatus(id, date, today) {
  if (!date) return { ok: true, text: 'Fill in the date to see until when.' };
  if (date > today) return { ok: false, text: 'This date is in the future.' };
  const last = lastDay(id, date);
  const what = CHECK_ITEMS[id].months ? 'Apply for the test' : 'Valid for flights';
  return last < today ? { ok: false, text: `Too old since ${showDate(last)}.` } : { ok: true, text: `${what} through ${showDate(last)}.` };
}

// What is wrong with the date of signing. An endorsement cannot be older than the training or the review it certifies.
export function signProblem(date, training, today) {
  if (date && date > today) return 'This date is in the future.';
  return date && training && date < training ? 'This date is before the date above.' : '';
}

// `found`: { solo: { date: '2026-12-01' } } for what was seen in the logbook. Gives what is still missing or too old.
export function stillNeeded(stage, found, today) {
  const old = id => CHECK_ITEMS[id].date && !dateStatus(id, found[id].date, today).ok;
  // 61.93(b)(2)(iv): repeated flights within 50 NM need no separate endorsement for each flight.
  const replaced = id => id === 'xcflight' && found.repeat;
  return [...stage.need.filter(id => !replaced(id) && (!found[id] || old(id))), ...stage.earlier.filter(id => !found[id])];
}
