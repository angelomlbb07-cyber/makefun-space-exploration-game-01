[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/angelomlbb07-cyber/makefun-space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/angelomlbb07-cyber/makefun-space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# STELLAR HARVEST — Survey of the Veyr Sector

A 2D top-down space exploration game for the [make.fun best-space-exploration-game-20261204-1200 bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). You are the survey pilot of the Veyr Sector: chart all 8 bodies and deliver 100 ore to Veyr Harbor before your fuel — or your nerve — runs out.

## How to play

- **Fly:** WASD or arrow keys to thrust. Thrust burns fuel; drifting is free.
- **Scan:** fly close to a body and press **E** (or click it) to scan it — its resource, value and ore reserves are revealed and logged.
- **Mine:** hold **E** near a scanned body to pull ore into your cargo (120 max). Mining drains fuel slowly.
- **Dock:** slow down near Veyr Harbor to refuel and sell ore automatically. Deliver 100 ore to win.
- **Dangers:** the Ember Reef is the richest ore in the sector and the roughest flying — asteroid impacts cost hull. Hull 0 or drifting out of fuel ends the survey.
- **Keys:** P pause, M mute, R restart, Enter/click to launch.

## The sector

Eight destinations: Veyr Harbor (home station), Veyr Prime (helium-3 gas giant), Kethra (iron), Ilun (lumen crystals), the Ember Reef (dense ore), Sarnok (water ice), the Nyx Derelict (salvage) and Aurelia (bio samples). The HUD tracks fuel, hull, ore, credits, charted bodies and delivered ore; the discovery log (right) timestamps everything you find; the minimap (bottom right) shows the whole sector at a glance.

## Screenshots

Real renders of the game's own code, taken headless in Chrome:

1. `1-start.jpg` — launch: the ship burning toward Veyr Prime with the first scans logged.
2. `2-play.jpg` — mid-survey: Kethra scanned, its resource panel open.
3. `3-mine.jpg` — mining the Ember Reef with a near-full cargo.
4. `4-win.jpg` — sector charted, 100 ore delivered.

The `?shot=` states are visual-only staging for these photos: they pose real game states (ship, cargo, log, scan panel) for the camera and do not change score or progress.

## Run it

Serve `game/` with any static server — `node serve.ts` then open http://localhost:8080 — and play in desktop Chrome. No network requests, no assets: everything is drawn on canvas and synthesised with WebAudio.
