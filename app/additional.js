// Additional training for airplane, single-engine land: 61.31(e,f,g,i) and the flight review of 61.56.
// The flight review is a choice of its own on the start page (`own`), with the same screen.
// The endorsements themselves are in endorsements.js. Part 61 wording: see CHECKED in data.js.
// Draft: not reviewed by an instructor yet. Add `confirmed: true` to a training after the review.
import { endOfMonth } from './checklist.js';

// `groups`: what the regulation asks for, per paragraph. `whole`: the paragraph has no numbers, so the code is only its prefix.
// `or`: what also counts instead of the training. `except`: who does not need it.
const groundAndFlight = (prefix, kind) => [{
  prefix, whole: true, title: 'Training',
  items: { ground: `Ground training on ${kind} airplanes`, flight: `Flight training in ${kind} airplanes` },
}];

export const TRAININGS = [
  {
    id: 'complex', title: 'Complex airplane', rule: '61.31(e)', endorsement: 'a72',
    help: 'Retractable landing gear, flaps and a controllable pitch propeller.',
    groups: groundAndFlight('61.31(e)(1)(i)', 'complex'),
    except: ['Logged pilot-in-command time in a complex airplane before August 4, 1997', 'Trained under an approved program and passed a 135.293 competency check in a complex airplane'],
  },
  {
    id: 'highperf', title: 'High-performance airplane', rule: '61.31(f)', endorsement: 'a73',
    help: 'An engine of more than 200 horsepower.',
    groups: groundAndFlight('61.31(f)(1)(i)', 'high-performance'),
    except: ['Logged pilot-in-command time in a high-performance airplane before August 4, 1997', 'Trained under an approved program and passed a 135.293 competency check in a high-performance airplane'],
  },
  {
    id: 'tailwheel', title: 'Tailwheel airplane', rule: '61.31(i)', endorsement: 'a75',
    help: 'Flight training in a tailwheel airplane.',
    groups: [{
      prefix: '61.31(i)(1)', title: 'Flight training',
      items: { i: 'Normal and crosswind takeoffs and landings', ii: 'Wheel landings', iii: 'Go-around procedures' },
      or: { ii: 'or the manufacturer recommends against them' },
    }],
    except: ['Logged pilot-in-command time in a tailwheel airplane before April 15, 1991'],
  },
  {
    id: 'altitude', title: 'High altitude', rule: '61.31(g)', endorsement: 'a74',
    help: 'Pressurized aircraft with a service ceiling or maximum operating altitude, whichever is lower, above 25,000 feet MSL.',
    groups: [{
      prefix: '61.31(g)(1)', title: 'Ground training',
      items: {
        i: 'High-altitude aerodynamics and meteorology',
        ii: 'Respiration',
        iii: 'Hypoxia and other high-altitude sickness: effects, symptoms and causes',
        iv: 'Duration of consciousness without supplemental oxygen',
        v: 'Effects of prolonged use of supplemental oxygen',
        vi: 'Gas expansion and gas bubble formation: causes and effects',
        vii: 'Preventing gas expansion, gas bubble formation and high-altitude sickness',
        viii: 'Decompression: physical phenomena and incidents',
        ix: 'Other physiological aspects of high-altitude flight',
      },
    }, {
      prefix: '61.31(g)(2)', title: 'Flight training',
      items: {
        i: 'Normal cruise flight above 25,000 feet MSL',
        ii: 'Emergency procedures for simulated rapid decompression, without depressurizing the aircraft',
        iii: 'Emergency descent procedures',
      },
    }],
    except: ['Pilot in command, or passed a pilot proficiency check, before April 15, 1991', 'Passed an official pilot-in-command check of the U.S. military', 'Passed a pilot-in-command proficiency check under part 121, 125 or 135'],
    exceptNote: 'Each of these must have been in a pressurized aircraft, or in a simulator or training device that represents one.',
  },
  {
    id: 'review', own: true, title: 'Flight review', rule: '61.56', endorsement: 'a69',
    help: 'At least 1 hour of ground training and 1 hour of flight training. When the result is not satisfactory, log the training but do not write the endorsement; the FAA asks for no entry about the result.',
    groups: [{
      prefix: '61.56(a)', title: 'Review',
      items: { 1: 'Current general operating and flight rules of part 91', 2: 'Maneuvers and procedures that you find necessary for this pilot' },
    }],
    except: ['Passed a pilot proficiency check or a practical test in the same period, 61.56(d)', 'Completed a phase of the FAA WINGS program in the same period, 61.56(e)', 'A student pilot in training with a current solo endorsement, 61.56(g)'],
    // Shown only for that category or class.
    warnings: {
      glider: 'In a glider, at least 3 instructional flights can replace the hour of flight training. Each must include a flight to traffic pattern altitude, 61.56(b).',
      helicopter: 'For a Robinson R-22 or R-44 this page is not enough. SFAR 73 asks for the review in that model, with extra subjects, by an instructor who is authorized for it, and with another endorsement (A.64 or A.68). Some pilots need that review every 12 months. The app does not have it.',
    },
  },
];

export const findTraining = id => TRAININGS.find(t => t.id === id);

// Every item once, with its own key, such as '61.31(g)(1):iii'.
export const trainingItems = t => t.groups.flatMap(g => Object.entries(g.items).map(([item, text]) => ({
  key: `${g.prefix}:${item}`, code: g.whole ? g.prefix : `${g.prefix}(${item})`, text, or: g.or?.[item],
})));

// The logbook line of this lesson: one entry per paragraph.
export const trainingLines = (t, done) => t.groups.flatMap(g => {
  const items = Object.keys(g.items).filter(i => done.includes(`${g.prefix}:${i}`));
  return items.length ? [g.whole ? g.prefix : `${g.prefix}(${items.join(',')})`] : [];
});

// What still has to be done, in this lesson or earlier, before the endorsement can be given.
export const trainingMissing = (t, done, earlier) => trainingItems(t).filter(i => !done.includes(i.key) && !earlier.includes(i.key));

// 61.56(c): a review counts from the beginning of the 24th calendar month before the month of the flight.
export const reviewLastDay = date => endOfMonth(date, 24);
