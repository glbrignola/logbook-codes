// What the instructor can choose on the start page: category, class, then the training.
// Source: 14 CFR 61.5(b) for categories, classes and instrument ratings; 61.31 for additional training.
// Only the trainings in BUILT have codes in the app; the others can be seen but not opened yet.
export const CATEGORIES = [
  {
    id: 'airplane', label: 'Airplane',
    classes: [
      { id: 'asel', label: 'Single-engine land' },
      { id: 'amel', label: 'Multiengine land' },
      { id: 'ases', label: 'Single-engine sea' },
      { id: 'ames', label: 'Multiengine sea' },
    ],
    additional: {
      ref: '61.31(e,f,g,h,i,k,l)',
      text: 'Complex, high-performance, high altitude, type-specific, tailwheel, night vision goggles, simplified flight controls',
    },
  },
  {
    id: 'rotorcraft', label: 'Rotorcraft',
    classes: [
      { id: 'helicopter', label: 'Helicopter' },
      { id: 'gyroplane', label: 'Gyroplane', noInstrument: true },
    ],
    additional: {
      ref: '61.31(g,h,k,l)',
      text: 'High altitude, type-specific, night vision goggles, simplified flight controls',
    },
  },
];

const BUILT = ['airplane/asel/private'];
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
    { id: 'commercial', label: 'Commercial Pilot', ref: 'Part 61, subpart F' },
    // One rating for the whole category, whatever the class. There is none for gyroplanes.
    ...(cls.noInstrument ? [] : [{ id: 'instrument', label: 'Instrument rating', ref: '61.65' }]),
    { id: 'additional', label: 'Additional training', ...category.additional },
  ].map(t => ({ ...t, built: isBuilt(`${category.id}/${cls.id}/${t.id}`) }));
}

export const isBuilt = id => BUILT.includes(id);

// Reads an id such as 'airplane/asel/private'. Gives null when the combination does not exist.
export function readProgram(id) {
  const { category, class: cls, trainingId } = parts(id);
  const training = cls && trainingsFor(category, cls).find(t => t.id === trainingId);
  return training ? { category, class: cls, training, title: `${training.label}, ${category.label.toLowerCase()}, ${cls.label.toLowerCase()}` } : null;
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
