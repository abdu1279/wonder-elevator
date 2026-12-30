# Progress — Wonder Elevator (أسانسير العجايب)

## Current Milestone
**Asset Upgrade Checkpoint (Awaiting User Approval — Not Yet Published):** Upgraded **Shop Screen**, **Achievements Screen**, and **ONE Elevator Room (Floor 3 Right — Bedroom)** using verified commercial-safe assets from **Game Icons FREE** (Karja Studio) and **Cozy Room Pack FREE v1.0** (Goba Games, cel-shaded with thick `#1A263C` outlines to match Wonder Elevator's cartoon dollhouse style). Full license attribution recorded in `SOURCES.md`. Production build passes cleanly (`tsc --noEmit && vite build`), **25/25 Vitest unit tests pass** (including all 8 skins, duplicate purchase guard, all 15 achievement progress/lock states, and backward-compatible save/load), and Before/After screenshots verified at mobile (`390×844`) and desktop (`1280×800`) with `0` console/runtime errors. Waiting for user approval before applying Cozy Room style to other rooms or publishing a new live version.

### Asset Upgrade Pass 1 (Complete — Pending Approval)
- [x] Inspected `game-icons-free-png-icons.zip` (Karja Studio) and `Cozy_Room_Free_v1.0.zip` (Goba Games) licenses; verified commercial-safe, no pack redistribution, full attribution recorded in `SOURCES.md`
- [x] **Shop Screen:** Real mobile game shop layout with Karja cart header emblem, coin balance & owned counter pills, All/Owned/Locked filter tabs, 8 elevator skins with cab swatch previews + Karja icons + corner verified/check/lock badges, chunky 3D action buttons, earned coins only, purchase/equip confirmation banner, local save persistence
- [x] **Achievements Screen:** Polished mobile layout with Karja trophy header, overall completion progress bar, dedicated Karja icons for all 15 achievements, clear locked/unlocked contrast, progress bars, AR RTL & EN text, local save persistence
- [x] **ONE Elevator Room (Floor 3 Right — Bedroom):** Upgraded using 10 cel-shaded outlined Cozy Room Pack FREE furniture/decor sprites (`bed_double`, `nightstand`, `lamp_table`, `plant_rubber`, `wardrobe`, `teddy_bear`, `clock_alarm`, `frame_picture`, `shelf_wall`, `rug_round`) with striped cream wallpaper, wainscoting, twilight window, floor shadows, open left doorway for passengers, pulsing amber lamp halo, swaying rubber plant, and dust motes
- [x] Verified production build, **25/25 Vitest unit tests**, and mobile (`390×844`) + desktop (`1280×800`) screenshots with `0` errors
- [ ] Awaiting user approval before applying Cozy Room style to remaining rooms or publishing to GitHub Pages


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
