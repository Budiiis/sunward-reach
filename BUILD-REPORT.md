# Build Report — Sunward Reach

**Bounty:** `best-open-world-game-20261224-0000` ("Make the best open world game")  
**Game Name:** **Sunward Reach**  
**Runtime:** Pure offline static HTML5 Canvas 2D + WebAudio ES Modules (zero external libraries, zero network requests, zero build step)

---

## Overview & Features

**Sunward Reach** is an original 2.5D open-world exploration game set across a sunlit coastal continent and offshore sea archipelago (`4800 × 4800` world units). Players roam seamlessly on foot, race along cobbled highways in a **Wind-Skiff Cart**, and sail across Azure Sound in a **Timber Sailboat** to discover and awaken eight handcrafted landmarks.

### Core Systems
- **Procedural High-Res Open World (`terrain.js`, `world.js`, `random.js`):** Seeded island-continent with smooth organic biome transitions across 8 regions (Azure Sound, Turquoise Shallows, Sunlit Shore, Emerald Meadow, Amber Highlands, Misty Pinewoods, Redrock Mesa, and Starpeak Ridge), carved canyon river, smooth vector cobbled highway network, hillshading, contour lines, animated ocean waves, drifting cloud shadows, and a continuous day/golden-hour/sunset/starlight lighting cycle.
- **8 Named Landmarks (`landmarks.js`, `render-entities.js`):** Each with custom multi-story 2.5D architecture, ambient animations, discovery rewards (Coins + Sunshards), and interactive beacon activation:
  1. **Sunhearth Outpost** — Crossroads Village & Wayfarer Bazaar
  2. **Solspire Lighthouse** — Crimson-and-ivory coastal tower with sweeping light beam
  3. **Tidecrest Harbor** — Sheltered wooden docks & sailboat launch cove
  4. **Sunken Sun-Ruins** — Eastern sea archipelago temple & sundial (reached by boat)
  5. **Ambermill Ridge** — Golden wheat highlands with twin spinning windmills
  6. **Redrock Viaduct** — Western crimson sandstone canyon bridge & waystone
  7. **Amethyst Hollow** — Misty pinewoods crystal cavern with glowing amethyst spires
  8. **Starpeak Observatory** — Northern alpine summit with rotating brass telescope dome
- **On-Foot & Dual Vehicle Traversal (`player.js`, `vehicles.js`):**
  - Weighted Wayfarer foot movement with sprinting, stamina regeneration, cobbled road speed bonus (`+24%`), Moonherb healing, fluttering scarf trail, and toggleable lantern.
  - **Wind-Skiff Cart** (land): Fast highway cruiser with road speed bonus, wind-sail boost, turning inertia, and wheel dust plumes.
  - **Timber Sailboat** (sea): Maritime gliding across deep water and coves with billowing striped mainsail, foam V-wake rings, and shore-safe disembarking.
- **Chained Quest & Route Navigation (`quests.js`, `minimap.js`):**
  - 6 chained quests leading across every biome and vehicle mode, tracked in the live HUD card and **Wayfarer's Journal (`J`)**.
  - Dijkstra shortest-path route planner computing road- and sea-guided golden route ribbons rendered both in the world and 1:1 on the **Minimap** and interactive **Cartographer's World Atlas (`M`)** (click anywhere to drop custom waypoints).
  - Top-center **Horizon Compass Ribbon** and edge-of-view landmark pull indicators.
- **Living World, Upgrades & Persistence (`npcs.js`, `particles.js`, `save.js`, `audio.js`, `ui.js`):**
  - 8 named landmark villagers with contextual dialogue, plus wandering meadow deer, highland foxes, soaring coastal seagulls, and drifting sunlit motes/fireflies.
  - Scattered collectibles (Sunshards, Moonherbs, Gold Coins, Ancient Relics) and 5 purchasable gear upgrades in the **Outfitter Bazaar (`B`)** (Strider Boots, Gale-Silk Sail, Sunfire Lantern, Cartographer's Spyglass, Wayfarer's Whistle).
  - LocalStorage auto-save/continue/reset and 100% procedural WebAudio ambience & sound effects with mute toggle (`V`).

---

## Controls

| Input | Action |
|---|---|
| `WASD` / `Arrow Keys` | Walk, steer Wind-Skiff Cart, or sail Timber Sailboat |
| `Shift` | Sprint on foot or engage Wind-Sail boost in vehicles |
| `E` | Board/dismount vehicles, talk to villagers, ignite beacons & shrines |
| `Mouse Click` | Aim compass, interact nearby, or plot custom waypoints on the World Atlas |
| `M` | Toggle full **Cartographer's World Atlas** |
| `J` | Toggle **Wayfarer's Journal** (quest chain) |
| `B` | Toggle **Outfitter Bazaar & Satchel** (gear upgrades & save/reset) |
| `H` | Steep a Moonherb to restore Health & Stamina |
| `L` | Toggle Wayfarer's Lantern |
| `T` | Rest at camp (advance day/night cycle & restore vitals) |
| `R` | Summon Wind-Skiff Cart on land (after purchasing Wayfarer's Whistle) |
| `V` | Toggle procedural WebAudio sound On/Off |
| `?` | Toggle Controls & Field Guide overlay |

---

## Source Architecture (`game/`)

22 clean, single-responsibility source files (zero vendored libraries):
- `game/index.html`, `game/styles.css` — Page shell, HUD, modals, and cartographer styling
- `game/src/main.js` — Game loop, initialization, interactions, and state orchestration
- `game/src/config.js` — World constants, biomes, landmark/quest/upgrade catalogs
- `game/src/random.js` — Seeded PRNG and 2D FBM noise
- `game/src/terrain.js` — Elevation, organic biome blending, river, road splines, and 1280×1280 terrain bake
- `game/src/landmarks.js` — Landmark discovery, beacon activation, and distance/bearing helpers
- `game/src/world.js` — Flora, lanterns, sea buoys, collectibles, and spatial hash queries
- `game/src/player.js` — Weighted foot movement, stamina, collectibles, scarf physics, upgrades
- `game/src/vehicles.js` — Wind-Skiff Cart and Timber Sailboat physics, boarding, and summoning
- `game/src/quests.js` — 6-quest chain progression and Dijkstra road/sea route planning
- `game/src/npcs.js` — 8 named NPCs and roaming deer, foxes, and seagulls
- `game/src/particles.js` — Dust, boat wakes, sparkles, discovery rings, and floating popups
- `game/src/camera.js` — Spring-damped lookahead camera, dynamic speed/vehicle zoom, and shake
- `game/src/render-world.js` — 2.5D terrain, waves, vector roads, route ribbon, depth-sorted props, clouds, and lighting
- `game/src/render-entities.js` — Wayfarer character, vehicles, all 8 landmark structures, NPCs, and wildlife
- `game/src/minimap.js` — Live Minimap, Horizon Compass Ribbon, and interactive World Atlas
- `game/src/audio.js` — Procedural WebAudio wind ambience, footsteps, vehicle hum, chimes, and fanfares
- `game/src/input.js` — Keyboard and mouse input controller
- `game/src/save.js` — LocalStorage persistence
- `game/src/ui.js` — HUD, banners, dialogue, Journal, Atlas sidebar, Bazaar, and Title Screen
- `game/src/shots.js` — Deterministic scene presets (`?shot=cover|sailing|atlas|highlands&seed=42`)

---

## Screenshots (`screenshots/`)

All 4 screenshots are real headless Brave Chromium renders at `1280×720` (`shots.json`), verified under the 256 KiB cap:

1. **`screenshots/1-cover.jpg`** (`129.0 KiB`, `1280×720`) — Cover shot: Wayfarer mid-stride along the coastal highway approaching towering **Solspire Lighthouse** with golden route ribbon, parked Wind-Skiff Cart, moored sailboat, Keeper Cal, active quest tracker, Horizon Compass, and matching Minimap.
2. **`screenshots/2-sailing.jpg`** (`117.3 KiB`, `1280×720`) — Sailing the **Timber Sailboat** across Azure Sound with trailing foam wake, floating sea buoys, and seagulls toward the **Sunken Sun-Ruins** archipelago.
3. **`screenshots/3-atlas.jpg`** (`117.5 KiB`, `1280×720`) — **Cartographer's World Atlas (`M`)** open over twilight Amethyst Hollow, displaying the full island-continent, all 8 landmarks, routes, and 1:1 map-to-world fidelity.
4. **`screenshots/4-highlands.jpg`** (`126.4 KiB`, `1280×720`) — Sunset crossing by **Wind-Skiff Cart** along the cobbled highland road to the twin spinning windmills of **Ambermill Ridge**, with dust trails, glowing Sunshards, and Landmark Discovery banner.

---

## Verification Results

- **ES Module Syntax (`node --check game/src/*.js`):** PASS — all 20 JavaScript modules parsed cleanly.
- **Headless Browser & Playtest (Brave Chromium via CDP against `node serve.ts`):**
  - Console errors: `0`
  - Uncaught page exceptions: `0`
  - External network requests: `0` (100% local static assets)
  - Interactive playtest verified: Title screen start -> sprint movement on cobbled highway -> collectible pickup -> boarding Wind-Skiff Cart with `E` -> opening Wayfarer's Journal (`J`) and Bazaar (`B`).
- **Screenshot Gate Limits:** PASS — 4 valid JPEGs, `1280×720`, sizes `117.3–129.0 KiB` (all `<= 256 KiB`).
- **Dossier Packaging (`MAKEFUN_OUTPUT_DIR=... node main.ts`):**
  - Executed twice into separate temp directories: exit code `0`, output `dossier.json` (`839,517 bytes`, `< 1.5 MiB`) verified **byte-for-byte identical** across runs via `cmp`.
  - `vendor/makefun-game.ts` and `LICENSE` verified unchanged via `git diff --exit-code`.
