# ALPINE HORIZON

**Play Online:** https://chipdragonz.github.io/alpine-horizon/

An infinite procedural 3D highway driving & scenic cruising game built with **Three.js** and **Vite**, featuring a real Draco-compressed **Ferrari 458 Italia** (`.glb`), real-world crest airtime & suspension physics, 6 selectable biomes, 6 continuously cycling sky moods (including Aurora Borealis), straight multi-km mountain tunnels, ocean bridges, mobile tilt-to-steer, and a minimal Gran Turismo–inspired HUD.

---

## Features

- **Hero Supercar (`ferrari.glb`):**
  - Sculpted Ferrari 458 Italia with physical clearcoat metallic paint (**6 colors**: `Đỏ Crimson`, `Xanh Sapphire`, `Xanh Emerald`, `Vàng Solar`, `Trắng Ngọc`, `Xám Titan`), forged alloy rims, baked AO contact shadow (`ferrari_ao.png`), and local Draco WASM decoding.
  - Emissive real 3D taillight lenses (`lights_red`) wired to braking/headlights, dual forward `SpotLight` headlights (auto-on in dark tunnels and night skies), triple-exhaust Nitro flames, and a clear unobstructed windshield in Cockpit view.
  - Realistic wheel spin/steering, tilted steering-column rotation, and body-roll/pitch suspension compensation so all 4 tires stay firmly planted on the asphalt.
- **Physics & Driving Feel:**
  - **Speed & Nitro:** Smooth cruising up to **`180 km/h`**, hold-to-ramp Nitro smoothly capped at **`360 km/h`** with realistic coast/overspeed bleed-off and hill gravity acceleration.
  - **2D Velocity-Vector Drift:** Independent world velocity `(vx, vz)` and chassis heading with slip angle, `Shift` rear-grip drop, tire scrub, counter-steer stability, skid marks, and rear-tire smoke.
  - **Real-World Crest Airtime:** Computes normal force at convex crests using real gravity (`g = 9.81 m/s²`) and tuned GT3/GTE-class aerodynamic downforce (`~1.02 g` at `360 km/h`). Stays planted below `300 km/h`; launches into smooth parabolic hops (`~0.1–2.0 m` high) over steep crests at `330–360 km/h` with velocity-aligned pitch, wheel/bumper ground clearance protection, damped landing suspension, impact audio, sparks, and camera shake.
  - **Collisions & Goal:** Forgiving glancing rail scrapes vs. hard head-on crash; **`1,000 KM`** goal distance with a persistent shareable **Achievement Card** (distance, top speed, drive time, best drift, `localStorage` personal best — no auto-restart countdown).
- **Infinite Procedural World (`InfiniteWorld`):**
  - Steep hardcore elevation changes, rolling meadows, canopy forests, sheer rock gorges, cliffside drops, curved steel arch bridges, **multi-km sea bridges**, and **arrow-straight multi-km bored tunnels** (pitch-black interior with ceiling lights and auto-headlights).
  - **6 Biomes / Maps:** `Alpine Pass`, `Autumn Ridge`, `Glacier Summit`, `Fjord Valley`, `Red Canyon`, and `Sakura Pass` (plus `Auto` tour).
  - **6 Sky Moods:** `Clear` (Quang đãng), `Cloudy` (Nhiều mây), `Afternoon` (Chiều tà), `Golden` (Hoàng hôn), `Moonlight` (Ánh trăng), and `Aurora` (Cực quang) — smooth continuous cycle (paused when idle/crashed/finished, reset cleanly on restart) with dry atmosphere (snow only in cold/high biomes, no rain).
- **Cameras, HUD & Audio:**
  - **4 Fixed Cameras (`C`):** `Chase`, `Hood`, `Cockpit`, and `Orbit` with locked `FOV = 58°` and slope-aware positioning (`localToWorld` chassis pitch/heading tracking + road elevation clamping).
  - Minimalist HUD with `16`-LED RPM strip, gear indicator (`R / N / 1–6`), live SVG track radar, FPS meter, **4 quality presets** (`LOW`, `MED`, `HIGH`, `ULTRA`), **`ENG` / `VIE`** localization, and Web Audio synthesized engine/drift/impact audio.
  - **Mobile Support:** Touch controls (`GAS`, `DRIFT`, `NOS`) plus optional **`TILT`** accelerometer steering (`DeviceOrientationEvent`, portrait & landscape aware, iOS 13+ permission prompt; requires HTTPS).

---

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake / Reverse |
| `A` / `D` or `←` / `→` | Steer |
| `Shift` | Drift |
| `Space` | Nitro (hold with throttle, up to `360 km/h`) |
| `C` | Cycle Camera (`Chase` / `Hood` / `Cockpit` / `Orbit`) |
| `B` | Cycle Map |
| `T` | Cycle Sky Mood / Time |
| `L` | Toggle Lights |
| `P` | Cycle Paint Color |
| `M` | Mute / Unmute Audio |
| `R` / `Enter` | Restart after crash / finish |
| `Esc` | Title / Pause Menu |

On touch devices, tap **`TILT`** to switch between `◀` / `▶` buttons and phone tilt steering (works over HTTPS on Android and iOS).

---

## Project Structure

```text
alpine-horizon/
├── public/
│   ├── draco/gltf/            # Local Draco WASM decoder
│   └── models/                # ferrari.glb & ferrari_ao.png
├── src/
│   ├── core/
│   │   ├── audio.js           # Web Audio engine, drift hiss & impact SFX
│   │   ├── config.js          # Physics, biomes, zones, tunnels, sky presets & road math
│   │   └── textures.js        # Procedural PBR & alpha-cutout foliage textures
│   ├── entities/
│   │   └── car.js             # Ferrari 458 GLB loader, suspension compensation, lights & Nitro
│   ├── systems/
│   │   ├── i18n.js            # ENG / VIE localization
│   │   ├── particles.js       # Skid marks, drift smoke, sparks & ambient snow
│   │   ├── physics.js         # Drift, hill gravity, crest airtime & landing physics
│   │   └── ui.js              # HUD, minimap, achievement card, touch & tilt steering
│   ├── world/
│   │   └── infiniteWorld.js   # Infinite road, bridges, tunnels, terrain, sky & instanced biomes
│   ├── main.js                # Renderer, loop, cameras, sky cycle & system wiring
│   └── style.css              # Minimalist HUD, title screen & mobile touch styles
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
