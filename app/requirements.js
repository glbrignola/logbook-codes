// The Training checklist: what Part 61 asks for the Private Pilot certificate, airplane, single-engine land, as lists to
// tick from the student's logbook. Nothing of it is saved. Part 61 wording: see CHECKED in data.js.
// Draft: not reviewed by an instructor yet. Add `confirmed: true` to a list after the review.
import { FAMILIES } from './data.js';

const items = (family, prefix, notes = {}) => Object.entries(FAMILIES[family].items)
  .map(([item, text]) => ({ code: `${prefix}(${item})`, text, note: notes[item] }));

// `groups`: what is needed. `optional`: only counts when it applies, so never missing. `hours`: a number of hours to reach.
// `same`: the same box as this item of the endorsement checklist (CHECK_ITEMS), so both are ticked together; it also gives the
// endorsement to open. `open`: another situation than usual for its text.
// `follows`: done when another list is complete, so it is not ticked by hand. `also`: good to know, nothing to tick.
export const LISTS = [
  {
    id: '61.103', title: 'Eligibility', help: 'Who can get the private pilot certificate.',
    groups: [{ title: 'Before the practical test', items: [
      { code: '(a)', text: 'At least 17 years of age' },
      { code: '(c)', text: 'Reads, speaks, writes and understands English', note: 'For medical reasons the FAA can make an exception, with limitations.' },
      { code: '(d)', same: 'knowledge', text: 'Endorsement for the knowledge test', note: 'A.36, from the instructor who gave the training or reviewed the home study.' },
      { code: '(e)', text: 'Passed the knowledge test', note: 'Within the 24 calendar months before the month of the practical test, 61.39(a)(1).' },
      { code: '(f)', same: 'practical', text: 'Flight training, and the endorsement for the practical test', note: 'A.37, from the instructor who gave the training.' },
      { code: '(g)', text: 'Aeronautical experience is complete', follows: '61.109' },
      { code: '(j)', text: 'Holds a U.S. student, sport or recreational pilot certificate' },
    ] }],
    also: ['The last step is the practical test itself, 61.103(h).', '61.39(a) also asks for a medical certificate, if one is required, the test report, and training within 2 calendar months before the month of application.'],
  },
  {
    id: '61.105', title: 'Aeronautical knowledge', help: 'Ground training received and logged, or a home-study course completed.',
    groups: [{ title: 'Knowledge areas', items: items('knowledge', '(b)') }],
  },
  {
    id: '61.87', title: 'Before solo', help: 'What a student pilot needs before the first solo flight.',
    groups: [
      { title: 'Knowledge test', items: [
        { code: '(b)', same: 'pretest', text: 'Pre-solo knowledge test completed, given by the instructor, and all incorrect answers reviewed', note: 'A.3. On parts 61 and 91, the airspace rules and procedures of the solo airport, and this make and model.' },
      ] },
      { title: 'Flight training received and logged', items: items('presolo', '(d)') },
      { title: 'Ready for solo', items: [
        { code: '(c)(2)', same: 'pretraining', text: 'Showed satisfactory proficiency and safety in this or a similar make and model', note: 'A.4' },
        { code: '(n)', same: 'solo', open: 'first-solo', text: 'Solo endorsement for this make and model', note: 'A.6 or A.7. The training must be within the 90 days before the flight.' },
      ] },
    ],
    optional: { title: 'Only for solo at night', items: [
      { code: '(o)(1)', text: 'Night takeoffs, approaches, landings and go-arounds at the solo airport' },
      { code: '(o)(2)', text: 'Night navigation training near that airport' },
      { code: '(o)(3)', same: 'night', text: 'Night solo endorsement for this make and model', note: 'A.5. The training must be within the 90 days before the flight.' },
    ] },
  },
  {
    id: '61.93', title: 'Before solo cross-country', help: 'In addition to everything for solo flight.',
    groups: [
      { title: 'Ground and flight training received and logged', items: items('soloxc', '(e)') },
      { title: 'Ready for solo cross-country', items: [
        { code: '(a)(2)(ii)', text: 'Showed cross-country proficiency' },
        { code: '(a)(2)(iii)', same: 'pretraining', text: 'Pre-solo maneuvers of 61.87 done in this or a similar make and model', note: 'A.4' },
        { code: '(c)(1,2)', same: 'xc', text: 'Solo cross-country endorsement for the category, make and model', note: 'A.9' },
        { code: '(c)(3)', same: 'xcflight', text: 'Endorsement for this flight, after review of the planning', note: 'A.10, a new one for every flight.' },
      ] },
    ],
    optional: { title: 'Only if it applies', items: [
      { code: '(b)(1)', same: 'near', text: 'Another airport within 25 NM: training there, and an endorsement', note: 'A.8. Only to practice takeoffs and landings.' },
      { code: '(b)(2)', same: 'repeat', text: 'Repeated flights within 50 NM: training on the route, and an endorsement', note: 'A.11. Replaces the endorsement for each flight, (c)(3).', replaces: '(c)(3)' },
    ] },
  },
  {
    id: '61.107', title: 'Flight proficiency', help: 'Ground and flight training received and logged on each area.',
    groups: [{ title: 'Areas of operation', items: items('proficiency', '(b)(1)', { xi: 'Exception for Alaska: 61.110.' }) }],
  },
  {
    id: '61.109', title: 'Aeronautical experience', help: 'Enter the hours from the logbook, and tick the flights.',
    groups: [
      { title: 'Hours', items: [
        { code: '(a)', key: 'total', text: 'Total flight time', hours: 40 },
        { code: '(a)', key: 'dual', text: 'Flight training with an instructor', hours: 20 },
        { code: '(a)(1)', text: 'Cross-country flight training', hours: 3 },
        { code: '(a)(2)', text: 'Night flight training', hours: 3, note: 'Exception for Alaska: 61.110.' },
        { code: '(a)(3)', text: 'Flight training by reference to instruments', hours: 3 },
        { code: '(a)(4)', text: 'Training for the practical test', hours: 3, note: 'Only within the 2 calendar months before the month of the test.' },
        { code: '(a)(5)', text: 'Solo flight time', hours: 10 },
        { code: '(a)(5)(i)', text: 'Solo cross-country time', hours: 5 },
      ] },
      { title: 'Flights', items: [
        { code: '(a)(2)(i)', text: 'Night cross-country of over 100 NM total distance, with an instructor' },
        { code: '(a)(2)(ii)', text: 'Night: 10 takeoffs and 10 landings to a full stop at an airport, with an instructor', note: 'Each landing with a flight in the traffic pattern.' },
        { code: '(a)(5)(ii)', text: 'Solo cross-country of 150 NM total distance', note: 'Full-stop landings at three points, and one segment of more than 50 NM in a straight line.' },
        { code: '(a)(5)(iii)', text: 'Solo: 3 takeoffs and 3 landings to a full stop at an airport with an operating control tower', note: 'Each landing with a flight in the traffic pattern.' },
      ] },
    ],
    also: ['Cross-country time only counts for flights with a landing more than 50 NM in a straight line from the departure point, 61.1.', 'Up to 2.5 hours in a simulator or training device can count as flight training; 61.109(k) has more exceptions.', 'The hours of (a)(1) to (5) must be in a single-engine airplane.'],
  },
];

export const findList = id => LISTS.find(l => l.id === id);
export const listItems = l => l.groups.flatMap(g => g.items);
export const allItems = l => [...listItems(l), ...(l.optional?.items || [])];
export const itemKey = (l, i) => `${l.id}:${i.key || i.code}`;
export const itemCode = (l, i) => l.id + i.code;

// All found keys: what was ticked here, and what `isSeen` finds in the endorsement checklist.
export const foundKeys = (ticked, isSeen) => [...ticked, ...LISTS.flatMap(l => allItems(l).filter(i => i.same && isSeen(i.same)).map(i => itemKey(l, i)))];

// Reads what was typed: 12.5 or 12,5. Null when it is no number.
export function readHours(text = '') {
  const t = text.trim().replace(',', '.');
  if (!t) return 0;
  return /^\d*\.?\d*$/.test(t) && t !== '.' ? Number(t) : null;
}

export const hoursLeft = (item, text) => Math.max(0, Math.round((item.hours - (readHours(text) || 0)) * 100) / 100);

// `ticked`: the keys that were found in the logbook. `hours`: the typed hours per key.
export function isFound(l, i, ticked, hours) {
  if (i.follows) return !missingIn(findList(i.follows), ticked, hours).length;
  if (i.hours) return hoursLeft(i, hours[itemKey(l, i)]) === 0;
  if (ticked.includes(itemKey(l, i))) return true;
  return Boolean(l.optional?.items.some(o => o.replaces === i.code && ticked.includes(itemKey(l, o))));
}

export const missingIn = (l, ticked, hours) => listItems(l).filter(i => !isFound(l, i, ticked, hours));
