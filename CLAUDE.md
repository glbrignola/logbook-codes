# Logbook Codes

Phone app (PWA) for a flight instructor: tick what was done in a lesson, get the 14 CFR Part 61 codes to
write in the student's logbook. Plain HTML, CSS and JavaScript: no framework, build step, server or login.
The app stores no student data; only the current ticks are kept, on the device itself.

## Files

- `app/data.js`: the codes, their descriptions, and which activity gives which codes
- `app/logic.js`: builds the logbook line; no screen code
- `app/lookup.js`: the reverse, from pasted codes to the topics that go with them
- `app/app.js`, `index.html`, `style.css`: the screens
- `app/sw.js`: makes the app work offline. Add every new app file to its list (a test checks this)
- `test/`: `npm test`. The instructor's real entries are test cases and must always match exactly
- `npm start`: runs the app on http://localhost:4173
- `.github/workflows/pages.yml`: every push to `main` runs the tests and publishes `app/` to GitHub Pages.
  The repository is public: no names, email addresses or student data in files or commits

## Version

Publishing sets the version: the number of the publishing run plus the date, in `app/version.js` and `app/sw.js`.
Keep both on `'dev'` in the repository. The app compares its own version with the published one and shows an
Update button when they differ.

## Decisions

1. First version: Private Pilot, airplane, single-engine land. Instrument and Commercial come later.
2. Lesson type is one choice: with instructor pre-solo, with instructor post-solo, or solo.
3. Knowledge codes (61.105) that go with a flight activity are already ticked; the instructor removes what
   was not discussed.
4. Extra codes are suggested below, not ticked; one tap adds them.
5. A code with legal conditions is only given when the instructor confirms each condition.
6. Every logbook code shows its meaning next to it, so it can be checked.
7. ACS codes are shown separately from the logbook line, with their own Copy button.
8. The logbook is on paper: codes are large, one regulation section per line.

9. Search finds activities by name, by situation (`SITUATIONS` in `data.js`, e.g. engine fire), and by code or meaning.
   Without a result it corrects misspelled words and says so.
   It never ticks anything.
10. Every activity gives all the codes that fit it, whatever kind of lesson it was. A takeoff or landing gives 61.93(e)(5,10)
   wherever it is made. Ground topics can give 61.93(e) too: 61.93(a)(3) asks for ground and flight training. Codes that
   only fit sometimes are suggested. The instructor's example entries date from before this decision: the tests compare
   them without 61.93(e). "Training for solo cross-country" offers all twelve 61.93(e) codes.
11. The main screen shows only the topics that represent Part 61. Detailed subjects (`searchOnly` in `data.js`, e.g.
   magnetos) and situations appear with the search. A ticked subject stays on the main screen under "Added with search".
12. 61.87(d) codes appear only with the lesson type pre-solo, not in the line and not as a suggestion otherwise.
13. A specific code always replaces the general one in the logbook line: 61.109(a)(2) for night replaces 61.109(a), and
    61.87(d) replaces 61.87(c).
14. "Look up logbook codes" shows the topics for a pasted code or entry. It only informs and never changes the lesson.
    61.87(c) is only in this look-up (see 13).

## Sources

- Part 61: eCFR (public API: `https://www.ecfr.gov/api/versioner/v1/full/<date>/title-14.xml?part=61&section=61.87`),
  version of 2026-12-22
- ACS: FAA-S-ACS-6C, November 2023, read from the Gleim reprint because faa.gov blocks automated reading.
  That reprint has some numbering errors in the risk items, so check new `R` codes against the FAA PDF

Never add a code from memory: check it against the source and update `CHECKED` in `data.js`.

## To confirm with the instructor

- All activities without `confirmed: true` in `data.js` are a draft
- All situations in `data.js` are a draft
- Medical topics (hypoxia, disorientation, fitness to fly) give 61.105(b)(12), the closest line; the regulation has none for them
