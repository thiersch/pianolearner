# [sightread](http://sightread.dev)

A free and open-source webapp for learning to play Piano. Play music without needing to learn sheet music. Plug in your MIDI keyboard for the optimal experience. See full details on the [website](https://sightread.dev/about).

<img alt="app screenshot" src="./public/images/mode_sheet_hero_readme.png" style="max-width: 100%"/>

## About this fork

Based on the last open-source version of Sightread (GPL-3.0). It adds:

- **Fingering**: every note shows which finger plays it (1 = thumb … 5 = little finger, or 0 to 4 if you switch that on), with a color for each finger. MIDI files contain no fingering, so it's a computed suggestion.
- **Position shifts**: arrows between the falling notes show when a hand moves to a new position, which finger leads and by how many white keys.
- **Staff**: a small staff next to the falling notes shows the notes to play now and the next ones in the same colors, so you learn to read them along the way. It sits where it covers no notes if possible, and can be switched off in the settings of a song. See `src/features/SongVisualization/staff-layout.ts`.
- **Practice fingers**: pick any of the ten fingers, e.g. both index fingers. You play their notes and the app plays all others.
- **Finger exercises**: five-finger patterns, two-hand coordination, rhythms, scales, chords, black keys and more with their proper fingering. A switch adds a random part with the same fingers to the end of each. They are defined in `src/features/exercises`; run `npx bun scripts/generate-exercises.ts` after changing them.
- **Own songs**: "When the Saints Go Marching In", "Cuckoo, Cuckoo", "Frère Jacques" and "Hey, Ho, Nobody Home" were arranged for this app, with few hand positions. The last two are canons: first a melody with chords, then the left hand leads and the right hand follows. Four more are melodies that football fans sing with their own words: "Glory, Glory, Hallelujah", "She'll Be Coming 'Round the Mountain", the march from Aida and the Toreador Song. Ten more are well-known melodies from very easy to medium, such as "Mary Had a Little Lamb", "Amazing Grace", "Silent Night" and the Largo from the New World Symphony: the left hand first holds two keys per chord and moves in the second verse. "Klein Häschen", "Heinrich der Vogler" and "Bella Ciao" are arranged the same way. Such songs are written as text in `scripts/generate-songs.ts`; run `npx bun scripts/generate-songs.ts` after changing them.
- **Difficulty**: the list of songs shows how hard each one is, in five levels, and can be sorted by it. It is computed from speed, chords, jumps, black keys and how independent the hands are, also for your own MIDI files. The daily session leaves out songs that are much too hard for now. See `src/features/difficulty`.
- **Practice history**: how long you practiced each week, how accuracy and tempo of every exercise and song developed, and which fingers got better. It is linked from the exercises page and part of the backup. See `src/features/history`.
- **Summary**: at the end of a song or exercise you see which fingers and measures went wrong, and which exercise trains exactly that. It also tells you about your rhythm (uneven, too early or late, one hand or finger ahead of the others) and, if your keyboard measures how hard you press, about fingers that are louder or softer than the others.
- **Automatic tempo**: turn on _Auto tempo_ next to _Loop_. Each pass through the loop is rated: from 90 % right notes it gets 5 % faster, below 70 % it gets 10 % slower, between 40 % and full tempo.
- **Hard measures**: the app remembers which measures of a song went wrong, for each hand, and newer runs count more. It suggests looping the hardest ones with automatic tempo: first the hand that has trouble, then both. The list of songs shows how many are left. It learns from complete runs and from loops with automatic tempo. See `src/features/song-progress`.
- **Practice paths**: the exercises in a recommended order, with your progress saved in the browser. After each run the app tells you whether to repeat, play faster, move on or try something else, and it reminds you to refresh what you haven't played for a week. The paths are defined in `src/features/progress`. Save your progress and the settings of your songs (including corrected fingers) as a file at the end of the exercises page to keep them or to load them on another device.
- **Learn a song step by step**: the app leads through a new song. One phrase of about four measures at a time, first with the right hand, then the left, then both, with automatic tempo; then it joins them with the measures before, and at the end you play the whole song. It skips what already works and goes on where you stopped, also in the daily session. Phrases are found by long notes, rests and repeated parts of the melody. See `lesson.ts` and `phrases.ts` in `src/features/song-progress`.
- **Daily session**: choose 10, 15 or 20 minutes on the exercises page, and the app puts together what to refresh, what to practice, something new, notes to read, ear training (both can be switched off) and a song at the end, preferably one that you have started to learn. Songs go on step by step until they are learned. It leads from part to part and counts your days of practice in a row. See `src/features/session`.
- **Hands-free**: with this switch, the daily session needs only one click. After each run you see the result in large letters and a countdown to what comes next: once more, slower, faster or the next part. In these breaks the highest key of your piano goes on right away, and the lowest one stops. If nothing was played, the session waits. Needs a MIDI keyboard with at least 49 keys. See `src/features/session/hands-free.ts`.
- **Read notes**: a note appears and you play its key, on your keyboard or on the screen. Four levels lead from the treble clef to sharps and flats in both clefs. Notes that go wrong or take long come up more often. See `src/features/reading`.
- **Play at sight**: a new short melody every time, only as sheet music and without sound until you play it. Six levels lead from five notes in one hand to both hands in other keys. Three good melodies in a row at full tempo master a level. Choose them on the page for reading notes; the daily session adds them once you know their notes. See `src/features/sight`.
- **Ear training**: the app plays something and you play it back: single notes, intervals, major and minor chords or short melodies. Only the first key is shown. What goes wrong comes up more often. See `src/features/ear`.
- **Sustain pedal**: a pedal on your keyboard holds the notes you play, in the whole app and in recordings. Pedaling in MIDI files is played too. The rating only looks at the keys. See `src/features/synth/key-sound.ts`.
- **Offline**: after the first visit the app works without internet, with all exercises, songs and the piano. Other instruments are stored once you have used them. Install it from the menu of your browser to start it like any other app. When a new version is ready, the app offers to update. See `src/features/offline`.
- **English and German**: the app follows the language of your browser, and the button in the header switches it. In German the notes are called H and B. The texts are in `src/features/i18n`.
- **Score**: engraved sheet music with a cursor, rendered by [Verovio](https://www.verovio.org) (LGPL-3.0). Click a note to correct its finger or to play from there.

Choose the view and the fingering in the settings of a song, or press `Shift` + `'` to switch views.

Start it with `npx bun install` and `npx bun run dev`. The first start downloads the sounds of the instruments and stores them in `public/soundfonts` as plain JSON data.

Every push to `main` is published at <https://thiersch.github.io/pianolearner/> by `.github/workflows/deploy.yml`. This needs _Settings → Pages → Source_ set to _GitHub Actions_.

## Project Status Update (March 2026)

Effective March 4, 2026, Sightread is transitioning to a **private development phase** while we iterate faster on product and sustainability. We are actively thinking about which parts of the project can stay open long-term, and will open source as much as possible in 2027.

Thank you for supporting the project and helping shape what comes next.

### What this means

- The code in this repository remains available under its current open-source license.
- The code and feature set in this snapshot will remain **free forever**.
- Pull requests are disabled. New development is happening in a private repository.
- We intend to open-source the core again in the future, and ideally as much of the full app as possible.
