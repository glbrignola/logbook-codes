// The documents behind the app, with the version that was used. After checking a new version against the app: change the
// version and the date here, and CHECKED in data.js.
// `ecfr`: the app asks the public eCFR service which sections changed after `since`. Only the sections the app uses count.
// `byHand`: the FAA site does not allow automated reading, so somebody has to look; `checked` is the last time.
export const SOURCES = [
  {
    id: 'part61', name: '14 CFR Part 61', version: 'eCFR of 22 December 2026', since: '2026-12-22',
    link: 'https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61',
    ecfr: {
      title: 14, part: 61,
      sections: ['61.1', '61.5', '61.19', '61.31', '61.35', '61.39', '61.49', '61.56', '61.65', '61.87', '61.93', '61.95', '61.103', '61.105', '61.107', '61.109', '61.110', '61.189', 'Special Federal Aviation Regulation No. 73'],
    },
  },
  {
    id: 'acs', name: 'Private Pilot Airplane test standards (ACS)', version: 'FAA-S-ACS-6C, November 2023', since: '2026-12-22',
    note: '61.14 names the edition that is valid. The app watches that section; a change there can also be about another certificate.',
    link: 'https://www.faa.gov/training_testing/testing/acs',
    ecfr: { title: 14, part: 61, sections: ['61.14'] },
  },
  {
    id: 'tsa', name: '49 CFR Part 1552 (U.S. citizenship)', version: 'eCFR of 22 December 2026', since: '2026-12-22',
    link: 'https://www.ecfr.gov/current/title-49/subtitle-B/chapter-XII/subchapter-C/part-1552',
    ecfr: { title: 49, part: 1552, sections: ['1552.7', '1552.15'] },
  },
  {
    id: 'endorsements', name: 'AC 61-65, sample endorsements', version: 'AC 61-65K, 14 November 2025', checked: '2026-12-28', byHand: true,
    note: 'The FAA site does not allow automatic checks. Open the link and look for a letter after K.',
    link: 'https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/61-65',
  },
];

const HAND_CHECK_DAYS = 90;
const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Dates are texts such as 2026-12-28, so time zones play no part.
export const addDays = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export const showDate = date => { const [y, m, d] = date.split('-'); return `${Number(d)} ${MONTHS[m - 1]} ${y}`; };
export const dayOf = now => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');

// Changes with every new version of the sources, so an old result is never used for them.
export const SOURCES_KEY = SOURCES.map(s => s.since || s.checked).join('|');

export const questionsFor = () => [...new Map(SOURCES.filter(s => s.ecfr).map(s => {
  const { title, part } = s.ecfr;
  return [`${title}/${part}/${s.since}`, `https://www.ecfr.gov/api/versioner/v1/versions/title-${title}.json?part=${part}&issue_date%5Bgte%5D=${addDays(s.since, 1)}`];
})).values()];

// Gives per source the used sections that changed after the version in the app: { part61: [{ section, date }] }.
export function readChanges(answers) {
  const all = answers.flatMap(a => a.content_versions);
  return Object.fromEntries(SOURCES.filter(s => s.ecfr).map(s => {
    const latest = new Map();
    for (const v of all) {
      const mine = v.title === String(s.ecfr.title) && s.ecfr.sections.includes(v.identifier) && v.issue_date > s.since;
      if (mine && !(latest.get(v.identifier) > v.issue_date)) latest.set(v.identifier, v.issue_date);
    }
    return [s.id, [...latest].map(([section, date]) => ({ section, date }))];
  }));
}

export const handCheckDue = (source, today) => Boolean(source.byHand) && today > addDays(source.checked, HAND_CHECK_DAYS);
