# Character Maxing

A personal habit game (PWA). React + TypeScript + Vite. Data is stored on the phone in IndexedDB.

```bash
npm install
npm run dev      # try it on your computer
npm test         # the rule tests
npm run build    # make the installable app in dist/
npm run preview  # try the built app (works offline after the first load)
```

All XP, level, streak, shield and penalty numbers are calculated from the daily log by pure functions in `src/engine/`.
