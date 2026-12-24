# Crystal Forest — 2D Fantasy Platformer

A self-contained 2D fantasy platformer built with HTML5 Canvas 2D and the Web Audio API (zero external asset dependencies), packaged both as a standalone offline HTML5 file and a native macOS `.app` bundle.

## Direct Links
- **Play Online (HTML5):** https://avdezign.github.io/crystal-forest/
- **Download Standalone HTML5 File:** https://github.com/avdezign/crystal-forest/releases/download/v1.0.0/Crystal-Forest-Web.html
- **Download Native macOS App (`Crystal Forest.app`):** https://github.com/avdezign/crystal-forest/releases/download/v1.0.0/Crystal-Forest-macOS.zip
  *(If macOS Gatekeeper warns on first launch, right-click `Crystal Forest.app` → **Open** → **Open**.)*

## Features
- **3 Playable Characters with Unique Attacks:**
  - **Hero** — Fast Emerald Sword slash
  - **Wizard** — Ranged Arcane Bolt spell projectile
  - **Orc** — Wide, heavy Spiked Club smash
- **12 Handcrafted Levels Across 4 Biomes:**
  - **Levels 1–3 — Crystal Forest:** *Sunlit Glade*, *Whispering Canopy*, *Ancient Shrine* (mushroom slimes & glowing wisps)
  - **Levels 4–6 — Sky Clouds:** *Nimbus Drift*, *Golden Horizon*, *Storm Spire* (cloud platforms, sky owls & swooping sky hawks)
  - **Levels 7–9 — Molten Depths:** *Ember Caverns*, *Magma Forge*, *Inferno Core* (lava & fire hazards, lava imps & winged fire devils)
  - **Levels 10–12 — Frozen Frontier:** *Frostbound Glade*, *Glacier Peaks*, *Aurora Citadel* (northern lights, snowfall, icy platforms, polar bears & penguins)
- **Endless Speed-Up Loop Mode:** Completing Level 12 loops back to Level 1 at increasing speed (`Loop 2`, `Loop 3`, ...).
- **Responsive Platforming:** Fixed `1/60s` timestep physics, coyote time, jump buffering, variable jump height, moving platforms, checkpoints, hidden illusory alcoves, and `localStorage` best-record persistence.

## Controls
- **Move:** `A` / `D` or `←` / `→`
- **Jump (hold for higher):** `Space`, `W`, or `↑`
- **Attack:** `X`, `J`, `F`, or `Shift`
- **Pause:** `P` or `Esc`
- **Restart Level:** `R`
- **Mute Audio:** `M`

## Quick Start & Build
- **Play Offline in Browser:** Open `dist/web/index.html` directly in any browser.
- **Dev Server:** `npm run dev`
- **Verify All 12 Levels:** `npm run verify`
- **Build Standalone Web HTML:** `npm run build:web` → `dist/web/index.html`
- **Build Native macOS App:** `npm run build:mac` → `dist/mac/Crystal Forest.app`
- **Build Both:** `npm run build`
