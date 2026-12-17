# Mr. Gymnastic: progress and remaining work
Slogan: In da Gym
Spec: Personal Gym App v1.0 (17 December 2026). To continue in a new chat, upload the spec, this file and the project zip.

## Done (code written, NOT yet installed, built or tested)
- Project setup: React, TypeScript, Vite, Tailwind, Dexie, React Router, vite-plugin-pwa
- PWA manifest, icons, update button (hidden during an active workout)
- Dark, Light and Follow phone themes, saved in the database
- Bottom navigation with placeholder Workout and Progress screens
- Database version 1 with all tables from spec section 7
- Persistent storage request
- Rest timer test screen (Settings > Test the rest timer alert)

## Your next steps
1. `npm install`, then `npm run build` (fix any errors), then `npm run preview`
2. Push to a Git repository and connect it to Cloudflare Pages (build command `npm run build`, output `dist`)
3. Commit `package-lock.json`
4. Install on the phone from Chrome
5. Run the timer test with the screen locked, then with another app open

Timer result: ______ (if it fails and matters, wrap with Capacitor and use local notifications)

- UI restyle: condensed headings, nav icons, home week strip and muscle tiles, muscle chips, exercise thumbnails (untested)

- Style: dark by default (changes the spec's Follow phone default), slanted headings, bigger start button, record animation
- [ ] Add the logo to the home screen and app icons once it is ready

### Coach (code written, not built or tested)
- [x] Plans, routines, goal and level, progression tips, set effort, muscle balance, check-in, body weight
- [ ] Body weight chart, routine editing
- [ ] Test the v1 to v2 database upgrade and backup restore

### Workout system update (builds and passes 2 unit tests; not tried in a browser)
- [x] Programs: create, rename, edit, duplicate, delete, reorder (arrows), sets/kg/reps per exercise
- [x] One exercise at a time, exercise list panel, previous/next/skip
- [x] Empty inputs with placeholders (last time, else target); auto-complete 1.5 s after both values are entered
- [x] Workout pause (stops the timer, the rest timer and auto-complete), rest timer pause/reset/±15/skip/manual start
- [x] Icon-only navigation
- [ ] Muscle group label on programs, drag-and-drop, "Set X of Y" indicator, moving to the next set after rest
- [ ] Rest timer state is in localStorage, not Dexie
- [ ] Browser tests: auto-complete, refresh recovery, timers

## To be made
### Phase 1, remaining
- [ ] Build, deploy, confirm install opens full screen

### Phase 2: Library (code written, not built or tested)
- [x] Fixed dataset copy, WebP images, offline search, filters, detail pages, custom exercises, type suggestion and lock
- [ ] Build and check on the phone; spot-check suggested types

### Phase 3: Logging (code written, not built or tested)
- [x] Start/resume, saved on every change, prefill, inputs per type, warm-ups, reorder/remove, rest time setting, summary, history edit/delete
- [ ] Build and test on the phone, including closing the app mid-workout
- [ ] Add new records to the finish summary (with phase 4)

### Phases 4 to 6 (code written, not built or tested)
- [x] Rest timer, wake lock, record alerts and summary records
- [x] Progress charts, ranges, day details, records
- [x] Export, restore, backup reminder, default rest, download all images, a few Vitest tests
- [ ] `npm install`, `npm test`, `npm run build`; fix errors
- [ ] Tests for backup restore; migration tests when the database first changes
- [ ] Offline testing and the checklist below on the phone

## Acceptance checklist (spec section 10)
- [ ] Installs and opens full screen
- [ ] Full workout logs in airplane mode
- [ ] Closing mid-workout loses no ticked sets
- [ ] Last session values are correct
- [ ] Warm-ups never affect records or charts
- [ ] Export, clear, import restores identical history
- [ ] Each type shows the right inputs and records
- [ ] Updates keep history and never interrupt a workout
