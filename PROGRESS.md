# Progress — Wonder Elevator (أسانسير العجايب)

## Current Milestone
**Step 2 Complete (Live on GitHub Pages):** Applied all 4 polish fixes (unified 0-9 numerals, compact non-blocking tutorial card, clean opaque HUD with zero sky bleed, framed brass shaft wall lanterns) + In-Run Power-Ups (Turbo, Calm Music, Cab +2, Remove Strike), 1-of-3 Run Upgrades every 10 deliveries, Passenger Combos (Genie+VIP 3x, Onion+Giant Chaos), Combo Fire effect, and funny Arabic/English speech bubbles. Next up: Step 3 (30-Level Map with 1-3 Stars & Boss Moments every 5 levels + Offline Daily Missions & Daily Reward).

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
