// Endorsements for Private Pilot, airplane, single-engine land.
// `text` is the sample text of AC 61-65K (14 November 2025), Appendix A, word for word: a test compares it with the circular.
// `conditions` come from the regulation in `rule` (see CHECKED in data.js). Nothing here is reviewed by an instructor yet:
// add `confirmed: true` after the review.
export const ENDORSEMENTS_SOURCE = 'AC 61-65K, 14 November 2025';

// What stands between [ ] in the FAA text. `field`: the instructor can fill it in. `blank`: stays a blank line, because the
// app stores no student data. `fixed`: follows from the choice on the start page.
export const PLACEHOLDERS = {
  '[First name, MI, Last name]': { blank: 'first name, MI, last name' },
  '[grade of pilot certificate]': { blank: 'grade of pilot certificate, such as student or private' },
  '[certificate number]': { blank: 'certificate number' },
  '[M/M]': { field: 'model', label: 'Aircraft make and model' },
  '[aircraft category]': { fixed: 'airplane' },
  '[applicable]': { fixed: 'Private Pilot' },
  '[name of]': { fixed: 'Private Pilot' },
  '[airport name]': { field: 'airport', label: 'Airport' },
  '[name of airport]': { field: 'airport', label: 'Airport' },
  '[airport names]': { field: 'airports', label: 'Both airports' },
  '[names of the airports]': { field: 'airports', label: 'Landings at' },
  '[origination airport]': { field: 'origin', label: 'Departure airport' },
  '[route of flight]': { field: 'route', label: 'Route' },
  '[date]': { field: 'date', label: 'Date of the flight' },
  '[name of Class B]': { field: 'classb', label: 'Name of the Class B airspace' },
  '[flight and/or ground, as appropriate]': { field: 'training', label: 'Training given: flight, ground, or both' },
  '[List any applicable conditions or limitations.]': { field: 'limits', label: 'Conditions or limitations, if any' },
  '[type of document presented, such as a U.S. birth certificate or U.S. passport, and the relevant control or sequential number on the document, if any]':
    { blank: 'type and number of the document' },
  // Not from the FAA: see datedText.
  '[signed on]': { own: 'date', blank: 'date' },
  '[end date]': { own: 'end', blank: 'expiration date' },
};

const SOLO_RECORD = 'Record the student\'s name and the date of this endorsement. Keep it for 3 years (61.189).';
const TEST_RECORD = 'Record the student\'s name, the kind of test, the date and the result. Keep it for 3 years (61.189).';

const ONE_TIME = 'One time. It does not have to be repeated.';
// 61.31(m)(2) frees student pilots from the "rating limitations". No FAA interpretation was found that settles whether that
// includes these endorsements; the app takes the safe reading.
const STUDENT_NOTE = 'In addition to the solo endorsements. 61.31(m)(2) has an exception for student pilots, but it is about ratings, and this is an endorsement. If in doubt, ask the FAA.';

export const ENDORSEMENTS = {
  a1: {
    ac: 'A.1', rule: '61.39(a)(6)(i,ii)', title: 'Prerequisites for the practical test',
    text: 'I certify that [First name, MI, Last name] has received and logged training time within 2 calendar months preceding the month of application in preparation for the practical test and they are prepared for the required practical test for the issuance of [applicable] certificate.',
    conditions: ['Training for the practical test was received and logged within 2 calendar months before the month of application', 'The student is prepared for the practical test'],
    valid: 'The training must be within 2 calendar months before the month of application.', record: TEST_RECORD,
  },
  a2: {
    ac: 'A.2', rule: '61.39(a)(6)(iii)', title: 'Review of the knowledge test',
    when: 'Only when the knowledge test report shows subjects that were deficient.',
    text: 'I certify that [First name, MI, Last name] has demonstrated satisfactory knowledge of the subject areas in which they were deficient on the [applicable] airman knowledge test.',
    conditions: ['The student showed satisfactory knowledge of every deficient subject on the report'],
  },
  a3: {
    ac: 'A.3', rule: '61.87(b)', title: 'Pre-solo knowledge test',
    text: 'I certify that [First name, MI, Last name] has satisfactorily completed the pre-solo knowledge test of 14 CFR § 61.87(b) for the [M/M] aircraft.',
    conditions: ['The test covered parts 61 and 91, the airspace rules and procedures of the solo airport, and this make and model', 'I gave the test myself', 'I reviewed all incorrect answers with the student'],
  },
  a4: {
    ac: 'A.4', rule: '61.87(c)(1,2)', title: 'Pre-solo flight training',
    text: 'I certify that [First name, MI, Last name] has received and logged pre-solo flight training for the maneuvers and procedures that are appropriate to the [M/M] aircraft. I have determined they have demonstrated satisfactory proficiency and safety on the maneuvers and procedures required by 14 CFR § 61.87 in this or similar make and model of aircraft to be flown.',
    conditions: ['Training on all 15 maneuvers and procedures of 61.87(d) was received and logged', 'The student showed proficiency and safety on them in this or a similar make and model'],
  },
  a5: {
    ac: 'A.5', rule: '61.87(o)', title: 'Solo at night',
    text: 'I certify that [First name, MI, Last name] has received flight training at night on night flying procedures that include takeoffs, approaches, landings, and go-arounds at night at the [airport name] airport where the solo flight will be conducted; navigation training at night in the vicinity of the [airport name] airport where the solo flight will be conducted. This endorsement expires 90 calendar days from the date the flight training at night was received.',
    conditions: ['Night training at this airport: takeoffs, approaches, landings and go-arounds', 'Night navigation training in the vicinity of this airport', 'I gave this training within the 90 days before the flight', 'The student has a current solo endorsement, 61.87(n)'],
    valid: '90 days from the date of the night training.', record: SOLO_RECORD,
    missing: { what: 'The regulation also asks for the specific make and model, 61.87(o)(3). The FAA text does not mention it.', add: 'Make and model of aircraft: [M/M].' },
  },
  a6: {
    ac: 'A.6', rule: '61.87(n)', title: 'Solo flight, first 90 days',
    text: 'I certify that [First name, MI, Last name] has received the required training to qualify for solo flying. I have determined they meet the applicable requirements of 14 CFR § 61.87(n) and are proficient to make solo flights in [M/M].',
    conditions: ['I gave the student training in this or a similar make and model', 'I gave this training within the 90 days before the solo flight', 'The student is proficient in the maneuvers of 61.87 and in this make and model'],
    valid: '90 days. The regulation counts back from each solo flight to the training. After that, the next endorsement is needed (A.7).', record: SOLO_RECORD,
  },
  a7: {
    ac: 'A.7', rule: '61.87(p)', title: 'Solo flight, each next 90 days',
    text: 'I certify that [First name, MI, Last name] has received the required training to qualify for solo flying. I have determined that they meet the applicable requirements of 14 CFR § 61.87(p) and are proficient to make solo flights in [M/M].',
    conditions: ['I gave the student training in this or a similar make and model', 'I gave this training within the 90 days before the solo flight', 'The student is proficient in the maneuvers of 61.87 and in this make and model'],
    valid: '90 days. The regulation counts back from each solo flight to the training.', record: SOLO_RECORD,
  },
  a8: {
    ac: 'A.8', rule: '61.93(b)(1)', title: 'Another airport within 25 NM',
    text: 'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.93(b)(1). I have determined that they are proficient to practice solo takeoffs and landings at [airport name]. The takeoffs and landings at [airport name] are subject to the following conditions: [List any applicable conditions or limitations.]',
    conditions: ['The airport is within 25 NM of the airport where the student normally trains', 'I gave training there: the route in both directions, entering and leaving the pattern, takeoffs and landings', 'The purpose is to practice takeoffs and landings at that airport', 'The student is proficient to make the flight', 'The student has a current solo endorsement, 61.87(n)'],
    valid: 'Only together with a current solo endorsement.', record: SOLO_RECORD,
  },
  a9: {
    ac: 'A.9', rule: '61.93(c)(1,2)', title: 'Solo cross-country, general',
    text: 'I certify that [First name, MI, Last name] has received the required solo cross-country training. I find they have met the applicable requirements of 14 CFR § 61.93 and are proficient to make solo cross-country flights in a [M/M] aircraft, [aircraft category].',
    conditions: ['I gave the cross-country training', 'Ground and flight training on the 12 subjects of 61.93(e) was received and logged', 'The student showed cross-country proficiency', 'The pre-solo maneuvers of 61.87 were accomplished in this or a similar make and model'],
    valid: 'Only together with a current solo endorsement, and with the endorsement for each flight (A.10).', record: SOLO_RECORD,
  },
  a10: {
    ac: 'A.10', rule: '61.93(c)(3)', title: 'Solo cross-country, each flight',
    text: 'I have reviewed the cross-country planning of [First name, MI, Last name]. I find the planning and preparation to be correct to make the solo flight from [origination airport] to [origination airport] via [route of flight] with landings at [names of the airports] in a [M/M] aircraft on [date]. [List any applicable conditions or limitations.]',
    conditions: ['The cross-country planning is correct for the flight', 'I reviewed the current and forecast weather: the flight can be completed under VFR', 'The student is proficient to make the flight safely', 'The student has the solo cross-country endorsement for this make and model (A.9)', 'The solo endorsement for this make and model is current'],
    valid: 'This flight only.', record: SOLO_RECORD,
    missing: { what: 'The regulation also asks for a statement that the student is prepared and that limitations are met, 61.93(c)(3)(ii,iii). The FAA text does not have it.', add: 'The student is prepared to make the flight safely under the known conditions. Any limitations required by the instructor are met.' },
  },
  a11: {
    ac: 'A.11', rule: '61.93(b)(2)', title: 'Repeated flights within 50 NM',
    text: 'I certify that [First name, MI, Last name] has received the required training in both directions between and at both [airport names]. I have determined that they are proficient of 14 CFR § 61.93(b)(2) to conduct repeated solo cross-country flights over that route, subject to the following conditions: [List any applicable conditions or limitations.]',
    conditions: ['The other airport is within 50 NM of the departure airport', 'I gave training on the route in both directions, with pattern entry and exit, takeoffs and landings at the airports', 'The student is proficient to make these flights', 'The student has a current solo endorsement, 61.87(n)', 'The student has the solo cross-country endorsement (A.9)'],
    valid: 'Only together with a current solo endorsement. No separate endorsement for each flight is needed.', record: SOLO_RECORD,
  },
  a12: {
    ac: 'A.12', rule: '61.95(a)', title: 'Class B airspace',
    text: 'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.95(a). I have determined they are proficient to conduct solo flights in [name of Class B] airspace. [List any applicable conditions or limitations.]',
    conditions: ['I gave ground and flight training on this Class B airspace', 'The flight training was in this specific Class B airspace', 'The student is proficient to fly solo in it'],
    valid: 'The endorsement must be dated within the 90 days before the flight.', record: SOLO_RECORD,
  },
  a13: {
    ac: 'A.13', rule: '61.95(b)', title: 'Airport in Class B airspace',
    text: 'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.95(b)(1). I have determined that they are proficient to conduct solo flight operations at [name of airport]. [List any applicable conditions or limitations.]',
    conditions: ['I gave ground and flight training at this specific airport', 'The student is proficient to operate solo at this airport'],
    valid: 'The endorsement must be dated within the 90 days before the flight.', record: SOLO_RECORD,
  },
  a14: {
    ac: 'A.14', rule: '49 CFR 1552.15(c)', title: 'U.S. citizenship',
    text: 'I certify that [First name, MI, Last name] has presented me a [type of document presented, such as a U.S. birth certificate or U.S. passport, and the relevant control or sequential number on the document, if any] establishing that they are a U.S. citizen or national in accordance with 49 CFR § 1552.7(a).',
    conditions: ['I examined the government-issued document that proves U.S. citizenship or nationality'],
    record: 'Write it in both logbooks, the student\'s and your own. The other way is to keep a copy of the document for 5 years.',
  },
  a36: {
    ac: 'A.36', rule: '61.103(d)', title: 'Knowledge test',
    text: 'I certify that [First name, MI, Last name] has received the required training in accordance with 14 CFR § 61.105. I have determined they are prepared for the [name of] knowledge test.',
    conditions: ['I gave the training, or reviewed the home study, on the subjects of 61.105(b)', 'The student is prepared for the knowledge test'],
    record: TEST_RECORD,
  },
  a37: {
    ac: 'A.37', rule: '61.103(f)', title: 'Practical test',
    text: 'I certify that [First name, MI, Last name] has received the required training in accordance with 14 CFR §§ 61.107 and 61.109. I have determined they are prepared for the [name of] practical test.',
    conditions: ['I gave the training in the areas of operation of 61.107(b)(1)', 'The aeronautical experience of 61.109(a) is complete', 'The student is prepared for the practical test'],
    record: TEST_RECORD,
  },
  a72: {
    ac: 'A.72', rule: '61.31(e)', title: 'Complex airplane', when: STUDENT_NOTE,
    text: 'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(e) in a [M/M] complex airplane. I have determined that they are proficient in the operation and systems of a complex airplane.',
    conditions: ['The airplane has retractable landing gear, flaps and a controllable pitch propeller', 'Ground and flight training in a complex airplane, or a simulator or training device that represents one, was received and logged', 'The student is proficient in the operation and systems of the airplane'],
    valid: ONE_TIME,
  },
  a73: {
    ac: 'A.73', rule: '61.31(f)', title: 'High-performance airplane', when: STUDENT_NOTE,
    text: 'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(f) in a [M/M] high-performance airplane. I have determined that they are proficient in the operation and systems of a high-performance airplane.',
    conditions: ['The airplane has an engine of more than 200 horsepower', 'Ground and flight training in a high-performance airplane, or a simulator or training device that represents one, was received and logged', 'The student is proficient in the operation and systems of the airplane'],
    valid: ONE_TIME,
  },
  a75: {
    ac: 'A.75', rule: '61.31(i)', title: 'Tailwheel airplane', when: STUDENT_NOTE,
    text: 'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(i) in a [M/M] of tailwheel airplane. I have determined that they are proficient in the operation of a tailwheel airplane.',
    conditions: ['Flight training in a tailwheel airplane was received and logged', 'It included normal and crosswind takeoffs and landings, and go-arounds', 'It included wheel landings, unless the manufacturer recommends against them', 'The student is proficient in the operation of a tailwheel airplane'],
    valid: ONE_TIME,
  },
  // `additional`: only offered under Additional training (additional.js), not with the Private Pilot endorsements.
  a69: {
    ac: 'A.69', rule: '61.56(a,c)', title: 'Flight review', additional: true, labels: { date: 'Date of the review' },
    text: 'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has satisfactorily completed a flight review of 14 CFR § 61.56(a) on [date].',
    conditions: ['I gave at least 1 hour of flight training', 'I gave at least 1 hour of ground training, or the pilot is a flight instructor who does not need it under 61.56(f)', 'The review was in an aircraft for which the pilot is rated', 'The pilot completed the review satisfactorily'],
    // Per category or class: conditions that replace the one at that place, or are added. 61.56(b) and SFAR 73, section 2(c).
    differs: {
      glider: { 0: 'I gave at least 1 hour of flight training, or at least 3 instructional flights in a glider, each with a flight to traffic pattern altitude' },
      helicopter: { 4: 'The review is not for flying a Robinson R-22 or R-44' },
    },
    valid: 'Through the last day of the 24th calendar month after the month of the review.',
  },
  a74: {
    ac: 'A.74', rule: '61.31(g)', title: 'High altitude, pressurized aircraft', additional: true,
    text: 'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(g) in a [M/M] pressurized aircraft. I have determined that they are proficient in the operation and systems of a pressurized aircraft.',
    conditions: ['The aircraft is pressurized, with a service ceiling or maximum operating altitude, whichever is lower, above 25,000 feet MSL', 'The pilot satisfactorily completed the ground training on all 9 subjects, and it is logged', 'Flight training in a pressurized aircraft, or a simulator or training device that represents one, was received and logged', 'The pilot is proficient in the operation and systems of the aircraft'],
    valid: ONE_TIME,
  },
  a77: {
    ac: 'A.77', rule: '61.49', title: 'Retest after a failed test',
    when: 'Write only the test that applies: knowledge or practical.',
    text: 'I certify that [First name, MI, Last name] has received the additional [flight and/or ground, as appropriate] training as required by 14 CFR § 61.49. I have determined that they are proficient to pass the [name of] knowledge/practical test.',
    conditions: ['I gave the additional training', 'The student is proficient to pass the test'],
    record: TEST_RECORD,
  },
};

// What the instructor chooses. `words` are only for the search.
export const ENDORSEMENT_GROUPS = [
  { group: 'Solo', items: [
    { id: 'first-solo', title: 'First solo', words: 'presolo pre-solo student', list: ['a3', 'a4', 'a6'] },
    { id: 'next-solo', title: 'Next 90 days', words: 'solo renew extend expired', list: ['a7'] },
    { id: 'night-solo', title: 'Solo at night', words: 'dark', list: ['a5'] },
    { id: 'solo-25', title: 'Solo to another airport within 25 NM', words: 'nearby takeoffs landings', list: ['a8'] },
  ] },
  { group: 'Solo cross-country', items: [
    { id: 'solo-xc', title: 'Solo cross-country, general', words: 'xc training', list: ['a9'] },
    { id: 'solo-xc-flight', title: 'Solo cross-country, each flight', words: 'xc planning route weather', list: ['a10'] },
    { id: 'solo-50', title: 'Repeated flights within 50 NM', words: 'solo cross-country xc', list: ['a11'] },
  ] },
  { group: 'Class B', items: [
    { id: 'class-b', title: 'Solo in Class B airspace', words: 'bravo', list: ['a12'] },
    { id: 'class-b-airport', title: 'Solo at an airport in Class B', words: 'bravo airspace', list: ['a13'] },
  ] },
  { group: 'Airplane', items: [
    { id: 'high-performance', title: 'High-performance airplane', words: 'hp horsepower 200', list: ['a73'] },
    { id: 'complex', title: 'Complex airplane', words: 'retractable gear propeller flaps', list: ['a72'] },
    { id: 'tailwheel', title: 'Tailwheel airplane', words: 'taildragger conventional gear wheel landing', list: ['a75'] },
  ] },
  { group: 'Tests', items: [
    { id: 'knowledge', title: 'Knowledge test', words: 'written exam', list: ['a36'] },
    { id: 'practical', title: 'Practical test', words: 'checkride exam', list: ['a1', 'a2', 'a37'] },
    { id: 'retest', title: 'Retest after a failed test', words: 'failure checkride written', list: ['a77'] },
  ] },
  { group: 'Other', items: [
    { id: 'citizenship', title: 'U.S. citizenship', words: 'tsa passport birth certificate national', list: ['a14'] },
  ] },
];

const situations = ENDORSEMENT_GROUPS.flatMap(g => g.items);
export const findSituation = id => situations.find(s => s.id === id);

// Cuts a text into plain parts and placeholders.
export const textParts = text => text.split(/(\[[^\]]+\])/).filter(Boolean)
  .map(part => (part.startsWith('[') ? { placeholder: part, ...PLACEHOLDERS[part] } : { text: part }));

// The FAA text with the date after the student's name, or after the certificate number that follows it, and at the end the day
// it expires. The flight review already has its date in the FAA text.
export function datedText(id, expires) {
  const { text } = ENDORSEMENTS[id];
  if (id === 'a69') return text;
  const dated = text.replace(/\[First name, MI, Last name\](, \[grade of pilot certificate\], \[certificate number\])?(,?)(.)/,
    (_, more = '', comma, next) => `[First name, MI, Last name]${more}${next === '.' ? ' on [signed on].' : `, on [signed on],${next}`}`);
  return expires ? `${dated} This endorsement expires on [end date].` : dated;
}

// The aircraft is the same for every endorsement; the other fields belong to one endorsement.
export const fieldKey = (id, field) => (field === 'model' ? 'model' : `${id}.${field}`);

export const labelOf = (id, part) => ENDORSEMENTS[id].labels?.[part.field] || part.label;

export function fieldsOf(id) {
  const e = ENDORSEMENTS[id];
  const found = textParts(`${e.text} ${e.missing?.add || ''}`).filter(p => p.field);
  return [...new Map(found.map(p => [p.field, { key: fieldKey(id, p.field), label: labelOf(id, p) }])).values()];
}

// `kinds`: the category and class, such as ['rotorcraft', 'helicopter'].
export const conditionsOf = (id, kinds = []) => {
  const { conditions, differs = {} } = ENDORSEMENTS[id];
  return Object.assign([...conditions], ...kinds.map(k => differs[k]));
};

export const allConfirmed = (id, confirmed, kinds) => conditionsOf(id, kinds).every((_, i) => confirmed.includes(`${id}:${i}`));

// Finds situations by name, by number in the circular ("A.6") and by regulation ("61.87(n)").
export function searchEndorsements(query) {
  const typed = query.toLowerCase().trim();
  const code = typed.replace(/\s/g, '');
  const rules = s => s.list.map(id => ENDORSEMENTS[id]);
  if (/^a\.?\d+$/.test(code)) return situations.filter(s => rules(s).some(e => e.ac.toLowerCase().replace('.', '') === code.replace('.', '')));
  if (/^(61|49)\W/.test(code)) return situations.filter(s => rules(s).some(e => e.rule.toLowerCase().replace(/\s/g, '').startsWith(code)));
  const words = typed.split(/[^a-z0-9]+/).filter(w => w.length > 1).map(w => (w.length > 3 ? w.replace(/([^s])s$/, '$1') : w));
  if (!words.length) return [];
  return situations.filter(s => {
    const text = `endorsement ${s.title} ${s.words} ${rules(s).map(e => e.title).join(' ')}`.toLowerCase().split(/[^a-z0-9]+/);
    return words.every(w => text.some(t => t.startsWith(w)));
  });
}
