// What the instructor can choose on the start page: category, class, then the training.
// Source: 14 CFR 61.5(b) for categories, classes and instrument ratings; 61.31 for additional training.
// Only the trainings in BUILT have codes in the app; the others can be seen but not opened yet.
// 61.31(g,h,k,l) are written for any aircraft; (e,f,i) for airplanes only and (j) for gliders only.
const ANY_AIRCRAFT = {
  ref: '61.31(g,h,k,l)',
  text: 'High altitude, type-specific, night vision goggles, simplified flight controls',
};
// What the app has for airplane, single-engine land: see additional.js.
const ADDITIONAL_ASEL = { ref: '61.31(e,f,g,i)', text: 'Complex, high-performance, tailwheel, high altitude' };
// A category without classes. The start page skips the class step.
const NO_CLASS = { id: 'none', label: '' };

// In the order of 61.5(b). `instrument`: 61.5(b)(8) has an instrument rating for it.
// `noCommercial`: subpart F has no requirements for the category.
export const CATEGORIES = [
  {
    id: 'airplane', label: 'Airplane',
    classes: [
      { id: 'asel', label: 'Single-engine land', instrument: true, additional: ADDITIONAL_ASEL },
      { id: 'amel', label: 'Multiengine land', instrument: true },
      { id: 'ases', label: 'Single-engine sea', instrument: true },
      { id: 'ames', label: 'Multiengine sea', instrument: true },
    ],
    additional: {
      ref: '61.31(e,f,g,h,i,k,l)',
      text: 'Complex, high-performance, high altitude, type-specific, tailwheel, night vision goggles, simplified flight controls',
    },
  },
  {
    id: 'rotorcraft', label: 'Rotorcraft',
    classes: [{ id: 'helicopter', label: 'Helicopter', instrument: true }, { id: 'gyroplane', label: 'Gyroplane' }],
    additional: ANY_AIRCRAFT,
  },
  {
    id: 'glider', label: 'Glider', classes: [NO_CLASS],
    additional: {
      ref: '61.31(g,h,j,k,l)',
      text: 'High altitude, type-specific, ground-tow, aerotow and self-launch, night vision goggles, simplified flight controls',
    },
  },
  {
    id: 'lta', label: 'Lighter-than-air',
    classes: [{ id: 'airship', label: 'Airship' }, { id: 'balloon', label: 'Balloon' }],
    additional: ANY_AIRCRAFT,
  },
  { id: 'poweredlift', label: 'Powered-lift', classes: [{ ...NO_CLASS, instrument: true }], additional: ANY_AIRCRAFT },
  {
    id: 'parachute', label: 'Powered parachute', noCommercial: true,
    classes: [{ id: 'land', label: 'Land' }, { id: 'sea', label: 'Sea' }],
    additional: ANY_AIRCRAFT,
  },
  {
    id: 'weightshift', label: 'Weight-shift-control aircraft', noCommercial: true,
    classes: [{ id: 'land', label: 'Land' }, { id: 'sea', label: 'Sea' }],
    additional: ANY_AIRCRAFT,
  },
];

const BUILT = ['airplane/asel/private', 'airplane/asel/additional', 'airplane/asel/review'];
// 61.56 is the same for every aircraft; what differs is in additional.js and endorsements.js.
const BUILT_FOR_ALL = ['review'];
export const DEFAULT_PROGRAM = BUILT[0];

const parts = id => {
  const [categoryId, classId, trainingId] = String(id).split('/');
  const category = CATEGORIES.find(c => c.id === categoryId);
  return { category, class: category?.classes.find(c => c.id === classId), trainingId };
};

// The trainings that exist for a category and class.
export function trainingsFor(category, cls) {
  return [
    { id: 'private', label: 'Private Pilot', ref: 'Part 61, subpart E' },
    ...(category.noCommercial ? [] : [{ id: 'commercial', label: 'Commercial Pilot', ref: 'Part 61, subpart F' }]),
    ...(cls.instrument ? [{ id: 'instrument', label: 'Instrument rating', ref: '61.65' }] : []),
    { id: 'additional', label: 'Additional training', ...(cls.additional || category.additional) },
    { id: 'review', label: 'Flight review', ref: '61.56' },
  ].map(t => ({ ...t, built: isBuilt(`${category.id}/${cls.id}/${t.id}`) }));
}

export function isBuilt(id) {
  const { class: cls, trainingId } = parts(id);
  return BUILT.includes(id) || Boolean(cls && BUILT_FOR_ALL.includes(trainingId));
}

// Reads an id such as 'airplane/asel/private'. Gives null when the combination does not exist.
export function readProgram(id) {
  const { category, class: cls, trainingId } = parts(id);
  const training = cls && trainingsFor(category, cls).find(t => t.id === trainingId);
  if (!training) return null;
  const title = [training.label, category.label.toLowerCase(), cls.label.toLowerCase()].filter(Boolean).join(', ');
  return { category, class: cls, training, title };
}

// Changes one level. Lower levels stay when they still exist, otherwise they take their first choice.
export function changeProgram(id, level, value) {
  const now = readProgram(id);
  const category = level === 'category' ? CATEGORIES.find(c => c.id === value) : now.category;
  const cls = category.classes.find(c => c.id === (level === 'class' ? value : now.class.id)) || category.classes[0];
  const trainings = trainingsFor(category, cls);
  const training = trainings.find(t => t.id === (level === 'training' ? value : now.training.id)) || trainings[0];
  return `${category.id}/${cls.id}/${training.id}`;
}
