# Logbook Codes

Phone app (PWA) for a flight instructor: tick what was done in a lesson, get the 14 CFR Part 61 codes to
write in the student's logbook. Plain HTML, CSS and JavaScript: no framework, build step, server or login.
The app stores no student data; only the current ticks and the details of the flight are kept, on the device itself.

## Files

- `app/data.js`: the codes, their descriptions, and which activity gives which codes
- `app/programs.js`: the choices on the start page (category, class, training) and which of them are built
- `app/endorsements.js`: the endorsements, their conditions and their search
- `app/checklist.js`: which endorsements a student should have at each stage, and until when they are valid
- `app/additional.js`: Additional training: what each one asks for, with codes, exceptions and its endorsement
- `app/requirements.js`: the Training checklist: 61.103, 61.105, 61.87, 61.93, 61.107, 61.109 and the ACS tasks as lists to tick
- `app/acs.js`: the knowledge, risk management and skills of every ACS task
- `app/sources.js`: the documents and versions behind the app, and the check for changes
- `app/logic.js`: builds the logbook line; no screen code
- `app/lookup.js`: the reverse, from pasted codes to the topics that go with them
- `app/app.js`, `index.html`, `style.css`: the screens
- `app/review.html`, `review-page.js`, `review.js`: the review page for the instructor (decision 22)
- `app/sw.js`: makes the app work offline. Add every new app file to its list (a test checks this)
- `test/`: `npm test`. The instructor's real entries are test cases and must always match exactly (without 61.93(e), see
  decision 10). `python test/phone.py [address]` checks the screens in Edge at phone size, also offline;
  `python test/phone_review.py [address]` checks the review page, `phone_requirements.py` the Training checklist, `phone_flight_review.py` the flight review for all aircraft, `phone_additional.py` Additional
  training. Run them at the same time
- `local/`: not in Git. `private_airplane_acs_6.pdf` is the ACS of the FAA, `acs6c-faa.json` its words per code (made by
  `python -I local/tools/faa.py <pdf> <json>`); `acs6c.txt` is an older reprint with errors; `ac61-65k.txt` is the endorsement circular
- `npm start`: runs the app on http://localhost:4173
- `.github/workflows/pages.yml`: every push to `main` runs the tests and publishes `app/` to GitHub Pages.
  The repository is public: no names, email addresses or student data in files or commits

## Working method

Public app: https://glbrignola.github.io/logbook-codes/

1. Change the app; add or update tests. New or changed codes: check the source first.
2. `npm test` and the five `test/phone*.py` on the local app, at the same time. Look at a screenshot when a screen changed
   (320 px wide must fit).
3. Commit and push to `main`: this publishes the next version. Put `[skip ci]` in the message when only notes changed.
4. Wait for the run (`gh run list`), then the five phone checks with the address
   https://glbrignola.github.io/logbook-codes/.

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
14. "Look up code" shows the topics for a pasted code or entry. It only informs and never changes the lesson.
    61.87(c) is only in this look-up (see 13).
15. The start page chooses category (61.5(b)(1)), class (61.5(b)(2-4)) and training: Private (subpart E), Commercial
    (subpart F), Instrument (61.65), Additional training (61.31) or Flight review (61.56). What is not built is shown as "Not available yet" and
    cannot be opened. The app remembers the choice; Back opens the page again and keeps the ticks.
    All seven categories of 61.5(b) are listed. Rocket is not one of them. Glider and powered-lift have no classes, so the
    class step is skipped. The instrument rating exists only for airplane, helicopter and powered-lift; subpart F has
    nothing for powered parachute and weight-shift-control. 61.31(e,f,i) are for airplanes only, (j) for gliders only: only those
    two show Additional training. (g,h,k,l) are for any aircraft, but need special equipment or a special model,
    and (m) holds exceptions, not training.
    Facts for later: technically advanced airplane needs no 61.31 training, it counts for Commercial (61.129(a)(3)(ii)
    and (j)). Single-engine land and sea
    share 61.109(a) and 61.129(a); multiengine is (b), helicopter (c), gyroplane (d).
16. Endorsements have their own screen, separate from the logbook line, chosen by situation. The text is the FAA sample, word
    for word, with the dates of 29 added; where the regulation asks for more (A.5, A.10), a note and an extra sentence stand below it. The text appears
    when every condition is confirmed; they stay until Clear, Home, another training or a new start of the app. Clear
    empties every field, also the aircraft.
17. Student name, document number and signature are always blank lines in an endorsement, never a field.
18. The endorsement checklist, below the list on the Endorsements screen, shows per training stage which endorsements are needed now, only sometimes, or from earlier stages. It is
    about one student, so nothing on it is saved, not even the dates. It never says that a student is ready.
19. The app asks the public eCFR service once a day whether a section it uses changed after the version in `sources.js`, and
    shows a warning. 61.14 names the valid ACS edition, so it stands for the ACS. The FAA site refuses automated reading, so
    the circular is checked by hand; after 90 days the app says so. A monthly scheduled task on the development
    computer (`check-faa-circular-61-65`) searches the web for a new version; it only reports.
20. High-performance, complex and tailwheel (61.31(e,f,i)) are listed for solo students too, under "Only if it applies".
    61.31(m)(2) frees student pilots from "rating limitations"; no FAA interpretation was found that says this includes
    endorsements, so the app takes the safe reading and says so.

21. Ground rule for the structure: category, then class, then training. A new training gets its own codes, endorsements and
    checklist, and is added to `BUILT` (or `BUILT_FOR_ALL`) in `programs.js`. `data.js` and `checklist.js` hold only Private
    Pilot, single-engine land; `additional.js` holds Additional training for the same class.
22. The instructor reviews the drafts on a page of its own, `review.html`, not linked from the app. It lists everything
    without `confirmed: true` (endorsements, activities, stages). His answers stay on his phone; he copies them into a
    message. When an item changes in the app, its old answer no longer counts and he is asked to look again. After an answer:
    check a change against the regulation first, then set `confirmed: true`, and the item leaves the page.
23. Additional training is for pilots who already have a certificate: complex, high-performance, tailwheel and high
    altitude. The flight review (61.56) is a choice of its own under Training on the first page (`own` in `additional.js`),
    with the same screen. One screen per training: what was done in this lesson gives the logbook line; what was done
    in earlier lessons is ticked separately and counts only for the endorsement, which appears when nothing is missing.
    The lesson ticks are kept on the device; earlier lessons, conditions and the date of the review are not. Endorsements
    with `additional: true` are not offered under Private Pilot. Look up, Endorsements and Training checklist are hidden here,
    because they are about Private Pilot. Left out: night vision goggles, simplified flight controls, type-specific
    training (the circular has no sample text), and the instrument proficiency check (belongs with Instrument).
24. Buttons, decided by the user. Home (top): goes to the first page, where category, class and training are chosen, and
    erases everything that was filled in; when there is something to erase, it asks first. Back (bottom): goes to the previous level and keeps everything; from the lesson
    or the list of trainings that is the first page. Clear (bottom): erases the open screen and the data behind it. Only the
    chosen training and the instructor's kind of certificate survive Home. In the list, a training with ticks shows
    "started".
25. Same function, same look and place: Back left with a border, Clear next to it in red, and the next step (Show codes,
    Continue) right in blue, the only blue button at the bottom. Erase in the question of Home is red too.
26. The flight review is open for every category and class: 61.56 is the same for all. Two differences, each shown only
    there: 3 instructional flights can replace the flight hour in a glider (61.56(b)), and SFAR 73 has its own flight review
    for the Robinson R-22 and R-44. For a helicopter the instructor must confirm that the review is not for those two; their
    endorsements (A.64, A.68) are not in the app.
27. The Training checklist holds seven lists, six of Part 61 and the tasks of the ACS, for one moment, such as before the first solo or the checkride: the instructor
    ticks what is in the logbook and sees what is missing. Nothing is saved, not even on the device; a record per student is
    a later option, together with a login. 61.109 asks for the hours and shows what is left. 61.103(g) follows from the
    61.109 list, and repeated flights within 50 NM replace the endorsement for each flight. It never says a student is ready.
    The overview says "x of y completed": green with a check mark when complete, orange with a quiet grey circle when
    not. The ACS tasks have the same colors.
28. An item that is in both checklists is one box (`same` in `requirements.js`, stored in `seen`): ticked or cleared in one
    place, it changes everywhere. Its Open button goes to that endorsement, and Back returns to the same place. The
    link with the conditions of an endorsement goes one way (decided by the user): a box means "found in the logbook" and
    never ticks a condition, because with a condition the instructor certifies something himself (see 5). When every
    condition is confirmed, the box is ticked; when one is taken away again, that box is empty, unless it was ticked by
    hand. Clear empties both. Additional training is not linked, and
    neither are the lesson ticks: a lesson is not the whole training.
29. Every endorsement has one date, "Date of the endorsement", asked when its conditions are confirmed and never saved. The
    user decided to put it in the text: "On 31 Dec 2026 I certify that ...", and at the end "This endorsement expires on ..."
    (A.5, A.6, A.7, A.12, A.13), so not in the signature line. `datedText` adds this; `text` stays the FAA text word for word,
    and a line below says what is not from the FAA. The flight review has only the date of the review, from the FAA text.
    Exception: A.10 (each solo cross-country flight) has the date of the flight in the FAA text. That is also the date of the
    endorsement (decided by the user), so there is no other date field, no date at the start and none in the signature line
    (`hasOwnDate`). It is chosen in a date field and may be in the future.
30. The endorsements that expire (A.1, A.5, A.6, A.7, A.12, A.13; `expires` in `CHECK_ITEMS`) show with that date until when
    they are valid; the checklist shares it. For solo and the practical test the regulation counts from the training. No
    separate training date, decided by the user: the endorsement is given on the day the training is complete.
31. In the ACS list every knowledge, risk management and skills point (`acs.js`) has its own box; the name of a task shows
    them. A task is complete when every point is, and its own box ticks or clears them all; a point with parts (K2 with K2a,
    K2b) works the same. Only the smallest boxes are stored. The words are
    those of the FAA PDF; two typing errors of the FAA are corrected (see the top of `acs.js`).

## Sources

- Part 61: eCFR (public API: `https://www.ecfr.gov/api/versioner/v1/full/<date>/title-14.xml?part=61&section=61.87`),
  version of 2026-12-22. Ask for one section at a time with a short pause: many at once gives "429 Too Many Requests"
- ACS: FAA-S-ACS-6C, November 2023, from the FAA PDF in `local/`, downloaded by hand because faa.gov blocks automated
  reading. All points were compared with it on 31 December 2026
- Endorsements: AC 61-65K, 14 November 2025 (it replaced J, and J replaced H). The PDF and `ac61-65k.txt` are in `local/`;
  a test compares the texts and is skipped where that file is missing. A new revision has to be downloaded by hand

Never add a code from memory: check it against the source and update `CHECKED` in `data.js` and `since` or `checked` in
`sources.js`. When a warning appears: compare the changed section with the app, correct the app, then set the new date.

## To confirm with the instructor

- All activities without `confirmed: true` in `data.js` are a draft
- All situations in `data.js` are a draft
- The stages in `checklist.js` are a draft (`confirmed: true` on a stage after the review)
- All 22 endorsements and their conditions are a draft (`confirmed: true` in `endorsements.js` after the review)
- The five trainings in `additional.js` and the seven lists in `requirements.js` are a draft
- Medical topics (hypoxia, disorientation, fitness to fly) give 61.105(b)(12), the closest line; the regulation has none for them

## Open

- The instructor reviews on https://glbrignola.github.io/logbook-codes/review.html: 22 endorsements, 65 activities, 6 stages,
  5 additional trainings, 7 training checklists.
  The situations are not on that page. Process the text he sends back as decision 22 says
- Next for endorsements: let a lesson point to a matching endorsement, after the instructor has used the screen
- Additional training could follow for the other airplane classes: the same rules apply
- Not in the app: 61.87(b) as a logbook code, Part 91, and the Instrument and Commercial ratings
  (starting points: 61.65, 61.125, 61.127, 61.129). Not asked for yet
