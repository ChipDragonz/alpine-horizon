# ALPINE HORIZON

**Play Online:** https://chipdragonz.github.io/alpine-horizon/

An infinite procedural 3D highway driving & drifting game built with **Three.js** and **Vite**, featuring a real Draco-compressed **Ferrari 458 Italia** (`.glb`) with an animated racing driver, 2D velocity-vector drift physics, 6 selectable biomes, ridged multifractal alpine terrain, and a minimal Gran Turismo–inspired HUD.

---

## Features

- **Real Hero Supercar (`ferrari.glb`):**
  - Sculpted Ferrari 458 Italia with physical clearcoat metallic paint (6 selectable colors), forged alloy rims, baked AO contact shadow (`ferrari_ao.png`), and local Draco WASM decoding.
  - Animated racing driver with full-face helmet, tinted visor, and steering-wheel-tracking arms (auto-hidden in Cockpit camera).
  - Working wheel spin/steer, tilted steering-column rotation, dual forward `SpotLight` headlights, brake lights, and dual-layer Nitro exhaust flames.
- **2D Velocity-Vector Drift Physics & VFX:**
  - Separate world velocity `(vx, vz)` and chassis `heading` with realistic slip angle, rear-grip drop (`Shift`), tire-scrub slowdown, counter-steer stability, and drift-exit alignment.
  - Persistent twin rubber tire skid marks (`InstancedMesh` ring buffer) and billowing rear-tire smoke clouds.
  - Guardrail scrape vs. hard wall-impact crash (`WRECKED` recoil + auto-restart from `0.00 km`) and `1000.00 km` finish goal.
- **Truly Infinite Procedural World (`InfiniteWorld`):**
  - Deterministic winding S-curves, periodic sharp hairpin bends with co-driver turn alerts, and rolling elevation hills.
  - **6 Biomes / Maps:** `Alpine Pass`, `Autumn Ridge`, `Glacier Summit`, `Fjord Valley`, `Red Canyon`, and `Sakura Pass` (plus `Auto` tour every `1.5 km`).
  - **Multi-species 3D foliage:** SpeedTree-style alpha-cutout pine boughs, serrated broadleaf oak/maple clusters, 5-petal sakura blossoms, feathered cypress sprigs, Saguaro cacti, desert mesa buttes, and glacial ice spires.
  - **4 Time-of-Day Presets:** Dawn, Daylight, Sunset, and Night (with GLSL sky dome, baked PMREM reflections, animated lake ripples, street lamps, and KM gantry signs).
- **Minimal Motorsport HUD & Audio:**
  - `16`-LED RPM shift-light strip, gear indicator (`R / N / 1–6`), live SVG track radar, FPS meter, and **4 quality presets** (`LOW`, `MED`, `HIGH`, `ULTRA`).
  - Instant **`ENG` / `VIE`** language toggle and Web Audio synthesized engine, drift hiss, and impact audio.

---

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake / Reverse |
| `A` / `D` or `←` / `→` | Steer |
| `Shift` | Drift |
| `Space` | Nitro |
| `C` | Cycle Camera (`Chase` / `Hood` / `Cockpit` / `Orbit`) |
| `B` | Cycle Map |
| `T` | Cycle Time of Day |
| `L` | Toggle Lights |
| `P` | Cycle Paint Color |
| `M` | Mute / Unmute Audio |
| `R` / `Enter` | Restart after crash |
| `Esc` | Title / Pause Menu |

Mobile touch controls are automatically enabled on touch devices.

---

## Project Structure

```text
alpine-horizon/
├── public/
│   ├── draco/gltf/            # Local Draco WASM decoder
│   └── models/                # ferrari.glb & ferrari_ao.png
├── src/
│   ├── core/
│   │   ├── audio.js           # Web Audio engine & SFX synthesizer
│   │   ├── config.js          # Physics, biomes, road math, quality & time presets
│   │   └── textures.js        # Procedural PBR & alpha-cutout botanical textures
│   ├── entities/
│   │   └── car.js             # Ferrari 458 GLB loader, lights, Nitro & driver rig
│   ├── systems/
│   │   ├── i18n.js            # ENG / VIE localization
│   │   ├── particles.js       # Tire skid marks, drift smoke, sparks & ambient motes
│   │   ├── physics.js         # 2D velocity-vector drift & crash/finish physics
│   │   └── ui.js              # HUD, minimap, turn alerts & input bindings
│   ├── world/
│   │   └── infiniteWorld.js   # Infinite highway, ridged terrain, sky & instanced biomes
│   ├── main.js                # Renderer, loop, cameras & system wiring
│   └── style.css              # Motorsport HUD & title screen styles
├── index.html
└── package.json
```

---

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Credits

- 3D Rendering: [Three.js](https://threejs.org/) (`r170`)
- Bundler: [Vite](https://vite.dev/)
- Hero Car Model: `ferrari.glb` & `ferrari_ao.png` from [Three.js official examples](https://github.com/mrdoob/three.js)
