# Progress — Wonder Elevator (أسانسير العجايب)

## Current Milestone
**Kenney Toon Characters HD Passengers Live:** Replaced all v2 character SVGs everywhere (`GameScene`, `MainMenuScene`, Passenger Album, Passenger Intro Cards) with 48 customized **Kenney Toon Characters HD** (CC0) sprites (`8 passenger types × 6 poses` in `public/assets/characters_hd/`), featuring uniform thick `#1A263C` navy outlines, warm lighting, larger mobile-readable proportions, custom outfits, and all 8 signature props (coffee cup, magic glow & turban, onion hat & onion, large navy overalls for 2-slot Giant, chicken & eggs basket, bandit mask & `$` money bag, police cap & gold star badge, sunglasses & royal gold crown). Space-aware 2-slot Giant cabin layout, compact non-overlapping in-cabin destination bubbles, all passenger rules, and **30/30 Vitest unit tests** verified and published to GitHub Pages.

### Kenney Toon Characters HD Passenger Upgrade (Approved & Published)
- [x] Built 48 HD sprites from attached Kenney Toon Characters HD (`public/assets/characters_hd/*.png`, CC0) with uniform thick navy outlines, custom outfits, and signature props
- [x] Replaced v2 characters everywhere (`AssetLoader.ts`, `GameScene.ts`, `MainMenuScene.ts`, `ProgressionOverlays.ts`) and removed unused `public/assets/characters_v2/`
- [x] Approved via live mobile (`390×844`) gameplay screenshot (`0` console/runtime errors), verified `30/30` tests & production build, updated `SOURCES.md`/`PROGRESS.md`, and published to GitHub Pages

### Online Player Profile & Global Leaderboard (Complete)
- [x] Provisioned Google Cloud Starter Tier project (`linear-indexer-vw1rw`), Firestore Enterprise database (`wonder-elevator-db`, `europe-west2`, `--free-tier-limited`), and released strict deny-all `firestore.rules`
- [x] Built & deployed secure Cloud Run API (`server/core.mjs`, `server/index.mjs` -> `https://wonder-elevator-api-1040570983357.europe-west2.run.app`) with zero committed secrets
- [x] Implemented `src/services/profileApi.ts` and `src/ui/ProfileDomModal.ts` (Create Player, 4-digit PIN + confirm, Login, Logout, Change Nickname if available, Guest Mode, Privacy Notice, confirmed Delete Online Profile, Global Leaderboard ranked by highest score -> total stars -> total deliveries with highlighted current player rank, AR RTL & EN)
- [x] Wired automatic validated score submission on run completion in `GameScene.ts` and Profile/Leaderboard top bar + new-player onboarding in `MainMenuScene.ts`
- [x] Verified **30/30 Vitest unit tests** (`src/core/ElevatorSim.test.ts` + `src/services/profileAndLeaderboard.test.ts`), live Cloud Run + Firestore E2E smoke test, production build, and mobile/desktop screenshots (`0` errors)

### Asset Upgrade Pass 1 (Approved & Published)
- [x] Inspected `game-icons-free-png-icons.zip` (Karja Studio) and `Cozy_Room_Free_v1.0.zip` (Goba Games) licenses; verified commercial-safe, no pack redistribution, full attribution recorded in `SOURCES.md`
- [x] **Shop Screen:** Real mobile game shop layout with Karja cart header emblem, coin balance & owned counter pills, All/Owned/Locked filter tabs, 8 elevator skins with cab swatch previews + Karja icons + corner verified/check/lock badges, chunky 3D action buttons, earned coins only, purchase/equip confirmation banner, local save persistence
- [x] **Achievements Screen:** Polished mobile layout with Karja trophy header, overall completion progress bar, dedicated Karja icons for all 15 achievements, clear locked/unlocked contrast, progress bars, AR RTL & EN text, local save persistence
- [x] **ONE Elevator Room (Floor 3 Right — Bedroom):** Upgraded using 10 cel-shaded outlined Cozy Room Pack FREE furniture/decor sprites (`bed_double`, `nightstand`, `lamp_table`, `plant_rubber`, `wardrobe`, `teddy_bear`, `clock_alarm`, `frame_picture`, `shelf_wall`, `rug_round`) with striped cream wallpaper, wainscoting, twilight window, floor shadows, open left doorway for passengers, pulsing amber lamp halo, swaying rubber plant, and dust motes
- [x] Approved by user and published to GitHub Pages (`HTTP/2 200`)


## Checklist

### Stage 1: Grey-box Elevator & Core Mechanics
- [x] Unzip `game_assets.zip` into `public/assets/` (`/characters` and `/ui`) and verify CC0 licenses
- [x] Record assets and licenses in `SOURCES.md`
- [x] Scaffold Phaser 3 + TypeScript + Vite + Vitest + Capacitor + Baloo Bhaijaan 2 font
- [x] Centralized balance config (`src/config/gameConfig.ts`)
- [x] Versioned local save system (`src/state/saveManager.ts`)
- [x] Localization system: Arabic (RTL default) + English (`src/i18n/translations.ts`)
- [x] Pure TypeScript core simulation (`src/core/ElevatorSim.ts`) with acceleration, deceleration, snapping, automatic doors (0.3s), boarding, capacity (4), patience, scoring (+10/+5 bonus, combo x5 within 6s), strikes (3 max), spawn pacing (6s → 3s)
- [x] Controls: touch/mouse vertical drag, tap/click floor, Up/Down arrows, number keys, Esc to pause

### Stage 2: Main Menu & Finished Game Screen (Approval Checkpoint)
- [x] Cutaway dollhouse building renderer (5 distinct apartments with wallpapers, furniture, moving details, day→sunset→night sky cycle)
- [x] Decorated PC side panels framing centered 1080×1920 viewport
- [x] Splash screen (elevator doors opening to reveal logo)
- [x] Main Menu (living building behind, Play, Daily Challenge, Album, Shop, Achievements, Settings, best score)
- [x] Finished Game Screen (Kenney characters & UI, HUD with coins, combo, 3 strikes, pause, walking animations, emotion bubbles, flying coins, combo text, squash & stretch, swinging cable, sliding doors)
- [x] Visual verification screenshots (Main Menu + Game Screen, mobile & desktop aspect ratios, Arabic RTL)
- [x] Visual redesign mockup: ONE finished illustrated SVG Cozy Cafe room (4 depth layers + living animation), redesigned Main Menu (custom elevator logo, Coral/Gold/Navy-Cream unified buttons, waving character), and full-height Game Screen framing (+40% characters, larger bubbles/patience bars)
- [x] Main Menu v3 approved by user: living hero-elevator scene, Lalezar gold-gradient logo, 3D brass control panel, outlined characters, juice
- [x] All 10 unique illustrated SVG rooms created with zero repeats (Cafe, Pet Shop, Plant Room, Kitchen, Library, Bedroom, Music Studio, Art Studio, Game Room, Laundry) + living per-room animations (`RoomManager.ts`)
- [x] Game Screen upgraded to match Main Menu style: brushed navy-and-brass HUD, 3D floor & pause buttons, Lalezar & Baloo Bhaijaan 2 ExtraBold fonts, outlined characters with ground shadows positioned cleanly without hiding key furniture
- [x] **Game Screen approved by user!**
- [x] Elevator shaft polish: warm masonry brick texture, cross-braced steel beams, pulleys, warm wall sconce lamps per floor, and clear glass-framed cabin doors showing passengers inside

### Stage 3: All Passengers & Rules (Published & Verified)
- [x] All 8 passenger types (Resident, Shy Genie, Onion Man, Giant, Chicken Lady, Thief, Policeman, VIP) with distinct sprites/tints, prop icon medallions, reactions, and one-at-a-time intro cards
- [x] All 3 random events (Power Cut spotlight, Party Floor 2× coins & extra spawns, Stuck Button slower 8s) with 2-second warning banner
- [x] 14/14 Vitest unit tests covering core loop, all 8 passenger rules, all 3 random events, and SaveManager
- [x] Publish playable web link on GitHub Pages (`https://abdu1279.github.io/wonder-elevator/`, repo `https://github.com/abdu1279/wonder-elevator`)

### Stage 4: Progression, Screens & Audio (Complete & Deployed)
- [x] Unlockable floors: Rooftop Farm (10 deliveries), Underwater Floor (25), Space Floor (45), Ghost Attic (70) — 8 unique illustrated SVG halves, per-floor ambient animations, passenger reactions, live unlock toast, persisted locally
- [x] Interactive Tutorial (<45s, 4 hands-on steps: move, board, deliver, patience/strikes; skippable, first play only, AR RTL + EN, respects reduced motion, persisted locally)
- [x] Shop: 8 elevator skins bought with earned coins only, equipped/locked states, live cabin rendering, persisted locally
- [x] Album: all 8 passengers with portraits, funny AR/EN bios, silhouettes when locked, unlocks on encounter
- [x] 15 Achievements with clear requirements, progress bars, locked/unlocked states, persisted locally
- [x] Audio: cheerful offline Web Audio background music + complete SFX (doors, buttons, boarding, delivery, coins, warnings, pause, game over, fanfare) wired to Settings toggles (music, sound, vibration, reduced motion)
- [x] 19/19 Vitest unit tests passing (including backward-compatible save migration)

### Stage 5: Polish, Testing & Deployment (Pending Approval)
- [ ] Full automated test suite (Vitest)
- [ ] Input testing (mouse, keyboard, touch), responsive sizes, pause/resume
- [ ] Two visual review passes + two difficulty balancing passes
- [ ] PWA offline support, GitHub Pages & GitHub Actions Android APK release (after user confirmation before making public)

## Big Update v2 (2027-01-01)
- **Name-Only Auth (No PIN) & Numbered Guests:** Single first-visit field (`"اكتب اسمك"`), secret random device token (`wonder_elevator_profile_session_v2`), unique names, and server-numbered `"Guest 1"`, `"Guest 2"`, ... who also appear on the leaderboard.
- **Confirmed Full Reset:** Deleted **4** online profiles/leaderboard entries (`profilesDeleted: 4`, `nicknamesDeleted: 4`, `runsDeleted: 8`, `rateLimitsDeleted: 4`) via Cloud Run `wonder-elevator-api-00002-9h6`, and bumped `SAVE_VERSION = 2` to reset all local saves cleanly on next launch.
- **2-Tab Leaderboard:** `"الأساطير"` (all-time) and `"أبطال اليوم"` (daily reset at midnight `Asia/Riyadh`), showing rank, name, and score with current player highlight.
- **Harder Difficulty & New Shy Genie:** Lower base coins (`6` + `3` fast), faster patience/spawn ramp, rare VIP (~5%, max 1 active, never 2 in a row), no same special passenger twice in a row, Thief steals `12` coins/floor unless Policeman is aboard, and Shy Genie never vanishes (locks cabin only if he boarded an empty cabin; can ride alongside others if he boards an occupied cabin).
- **6 New Passengers (14 Total, Kenney Toon HD):** Grandma, Delivery Man, Balloon Kid, Chef, Astronaut, and Diver — 36 new HD PNG sprites (`84` total), each with rules, intro card, and album entry.
- **Lifetime-Score Unlocks & 5→12 Scrolling Floors:** Start with Resident only; unlock passengers one by one by `lifetimeScore` (`300` → `35,000`) and grow the building from 5 up to 12 floors with smooth vertical camera scrolling and 2-row mobile floor buttons.
- **60 Timed Levels:** 60 levels with rising goals & time limits, bosses every 10 levels (`10, 20, 30, 40, 50, 60`), while Endless mode remains untimed.
- **Raised Speech Bubbles:** Positioned above destination bubbles and patience bars and clear of shaft floor numbers.
- **Verification:** `npm test` (34/34 passing), `npm run build` (clean), 180-run balance simulation across Casual/Skilled/Expert bots, and Playwright mobile (`390×844`) & desktop (`1280×800`) checks with `0` console/page errors.

## Unlock Pacing Update (2027-01-01)
- Scaled all passenger unlocks (`PASSENGER_UNLOCK_SCORES`), floor-count unlocks (`FLOOR_COUNT_UNLOCKS`), and special themed floor unlocks (`UNLOCKABLE_FLOORS`) to take ~3× longer after keeping the first two unlocks quick:
  - Passengers: `0, 300, 800` (first two quick) → `4500, 8500, 13500, 19500, 27000, 36000, 46500, 58500, 72000, 87000, 105000`.
  - Building floors (5→12): `0, 500, 1400` (first two quick) → `9000, 16500, 27000, 42000, 63000`.
  - Special themed floors: `10, 25` (first two quick) → `135, 210` deliveries.
- Preserved `SAVE_VERSION = 2` and online data (no save reset).
