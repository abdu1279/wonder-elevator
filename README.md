# أسانسير العجايب — Wonder Elevator

A charming cutaway-dollhouse arcade elevator game built with **Phaser 3**, **TypeScript**, **Vite**, **Capacitor**, and a **Google Cloud Run + Cloud Firestore** backend. Features Arabic (RTL) & English localization, 10 unique illustrated rooms + 4 unlockable special floors, 8 special passenger types, 30-level map with bosses, 8-skin shop, 15 achievements, offline Daily Missions & Rewards, Guest Mode, Online Player Profiles, and a Global Leaderboard.

## Play Online
- **Playable Web App (GitHub Pages):** https://abdu1279.github.io/wonder-elevator/
- **Leaderboard API (Google Cloud Run + Firestore):** `https://wonder-elevator-api-1040570983357.europe-west2.run.app`

## Online Profiles, Privacy & Security
- **Guest Mode:** Fully playable offline without an account; local save data is always preserved.
- **Create Player / Log In:** Unique nickname + 4-digit numeric PIN. The PIN is hashed server-side with `scrypt` and a random per-player salt — never stored in plain text and never returned to clients.
- **Rate Limiting & Score Validation:** Login attempts are rate-limited on the server; direct Firestore client writes are blocked by strict deny-all `firestore.rules`; every score submission requires a unique `runId` (preventing duplicates) and passes server-side plausibility validation (duration, deliveries, stars, and max score bounds).
- **Privacy & Deletion:** Only nickname, best score, total stars, and total deliveries are stored online (no email or private info). Players can delete their online profile and leaderboard entry anytime after PIN confirmation.

## Controls
- **Mobile / Touch:** Drag vertically anywhere to move the elevator smoothly, tap any floor, or use the `1`–`5` 3D floor buttons at the bottom.
- **PC / Desktop:** Mouse drag or click any floor, `↑` / `↓` arrow keys, `1`–`5` number keys for direct floor selection, and `Esc` to pause/resume.

## Development
```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit tests (30 tests covering gameplay, save/load, profiles & leaderboard)
npm run build    # Type-check & build production PWA bundle to dist/
```

## Documentation
- [PROGRESS.md](./PROGRESS.md) — Milestone progress & checklist
- [SOURCES.md](./SOURCES.md) — Third-party asset & library attributions and licenses
