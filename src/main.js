import * as THREE from 'three';
import {
  QUALITY_PRESETS,
  TIME_PRESETS,
  PAINT_COLORS,
  BIOMES,
  CAMERA_MODES,
  PHYSICS,
  getUpcomingTurn,
  getZoneLabel,
  getZoneStateAt,
  getBiomeForDistance,
  detectDefaultQuality,
} from './core/config.js';
import { createSkyEnvMap } from './core/textures.js';
import { EngineAudio } from './core/audio.js';
import { createSportsCar } from './entities/car.js';
import { InfiniteWorld } from './world/infiniteWorld.js';
import { ParticleSystem } from './systems/particles.js';
import { CarPhysics } from './systems/physics.js';
import { createUI } from './systems/ui.js';

const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
const MAP_OPTIONS = [{ id: 'auto', shortLabel: 'Auto', label: 'AUTO TOUR' }, ...BIOMES];

const container = document.getElementById('gameContainer');
let qualityId = detectDefaultQuality();
let quality = QUALITY_PRESETS[qualityId];
let timeIndex = 1; // Bright Daylight showcase default
let mapIndex = 1; // Alpine Pass default
let paintIndex = 0;
let cameraIndex = 3; // Orbit showcase behind title screen
let started = false;
let paused = false;
let headlightsOn = TIME_PRESETS[timeIndex].headlightsOn;
let lastBiome = '';
let orbitAngle = 0.78;
let endShown = false;
let crashTimer = 0;

const renderer = new THREE.WebGLRenderer({
  antialias: quality.antialias,
  powerPreference: 'high-performance',
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = quality.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.appendChild(renderer.domElement);

const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 900);

const hemiLight = new THREE.HemisphereLight(0xb0d9ff, 0x3b4e34, 1.25);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffaf0, 3.1);
sunLight.castShadow = quality.shadows;
sunLight.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 160;
const shadowBound = 36;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight, sunLight.target);

const audio = new EngineAudio();
const car = createSportsCar(PAINT_COLORS[paintIndex].hex);
scene.add(car.group);

const world = new InfiniteWorld(scene, quality, TIME_PRESETS[timeIndex], maxAniso);
const particles = new ParticleSystem(scene, quality);
const physics = new CarPhysics();

let currentEnvMap = null;

function applyTimePreset(idx) {
  timeIndex = (idx + TIME_PRESETS.length) % TIME_PRESETS.length;
  const p = TIME_PRESETS[timeIndex];
  scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
  scene.background = new THREE.Color(p.fogColor);
  renderer.toneMappingExposure = p.exposure;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;

  const nextEnv = createSkyEnvMap(renderer, p);
  if (currentEnvMap) currentEnvMap.dispose();
  currentEnvMap = nextEnv;
  scene.environment = currentEnvMap;

  headlightsOn = p.headlightsOn;
  world.applyTimePreset(p);
  world.setLampsOn(p.lampsOn);
  const activeMap = MAP_OPTIONS[mapIndex];
  if (activeMap?.lakeColor && p.id !== 'night') {
    world.setMap(activeMap.id);
  }

  ui.setTimeLabel(p.label, p.id);
  ui.setLightsLabel(headlightsOn);
}

function applyMap(mapId, showToast = true) {
  const idx = MAP_OPTIONS.findIndex((m) => m.id === mapId);
  if (idx < 0) return;
  mapIndex = idx;
  const m = MAP_OPTIONS[mapIndex];
  world.setMap(m.id);
  lastBiome = world.getCurrentBiomeLabel(physics.distance);
  ui.setMapLabel(m.id, m.shortLabel);
  if (showToast && started) ui.pushToast(m.label);
}

function applyQuality(nextId) {
  if (!QUALITY_PRESETS[nextId]) return;
  qualityId = nextId;
  quality = QUALITY_PRESETS[nextId];

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.shadowMap.enabled = quality.shadows;
  sunLight.castShadow = quality.shadows;
  if (quality.shadows) {
    sunLight.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
    sunLight.shadow.map?.dispose();
    sunLight.shadow.map = null;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);

  world.rebuildForQuality(quality);
  world.applyTimePreset(TIME_PRESETS[timeIndex]);
  world.setLampsOn(TIME_PRESETS[timeIndex].lampsOn);
  world.setMap(MAP_OPTIONS[mapIndex].id);

  particles.rebuild(quality);
  ui.setQualityLabel(quality.id, quality.label);
  if (started) ui.pushToast(`GFX ${quality.id.toUpperCase()}`);
}

function applyPaint(idx) {
  paintIndex = (idx + PAINT_COLORS.length) % PAINT_COLORS.length;
  car.setPaintColor(PAINT_COLORS[paintIndex].hex);
  ui.setPaintIndex(paintIndex);
}

function restartRun() {
  audio.unlock();
  physics.reset();
  particles.clearSkids?.();
  camFollowAngle = physics.heading;
  camRoll = 0;
  world.update(0, 0, 0.016);
  endShown = false;
  crashTimer = 0;
  paused = false;
  started = true;
  cameraIndex = 0;
  ui.hideEndScreen();
  ui.setOverlayVisible(false);
  ui.setHudVisible(true);
  ui.setCameraLabel(CAMERA_MODES[cameraIndex]);
  ui.updateTurnAlert(null);
}

const ui = createUI({
  onStart() {
    audio.unlock();
    if (!started) {
      started = true;
      cameraIndex = 0;
      camFollowAngle = physics.heading;
      camRoll = 0;
      ui.setCameraLabel(CAMERA_MODES[cameraIndex]);
    }
    paused = false;
    ui.setOverlayVisible(false);
    ui.setHudVisible(true);
  },
  onRestart() {
    restartRun();
  },
  onToggleOverlay() {
    if (!started || endShown) return;
    paused = !paused;
    ui.setOverlayVisible(paused, true);
    ui.setHudVisible(!paused);
  },
  onGesture() {
    audio.unlock();
  },
  onCycleMap() {
    const next = MAP_OPTIONS[(mapIndex + 1) % MAP_OPTIONS.length];
    applyMap(next.id, true);
  },
  onSetMap(id) {
    applyMap(id, true);
  },
  onCycleCamera() {
    cameraIndex = (cameraIndex + 1) % CAMERA_MODES.length;
    ui.setCameraLabel(CAMERA_MODES[cameraIndex]);
  },
  onCycleTime() {
    applyTimePreset(timeIndex + 1);
  },
  onToggleLights() {
    headlightsOn = !headlightsOn;
    world.setLampsOn(headlightsOn);
    ui.setLightsLabel(headlightsOn);
  },
  onCyclePaint() {
    applyPaint(paintIndex + 1);
    if (started) ui.pushToast(PAINT_COLORS[paintIndex].label);
  },
  onSetPaint(idx) {
    applyPaint(idx);
  },
  onToggleMute() {
    audio.unlock();
    audio.setMuted(!audio.muted);
    ui.setMuteIcon(audio.muted);
  },
  onCycleQuality() {
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(qualityId) + 1) % QUALITY_ORDER.length];
    applyQuality(next);
  },
  onSetQuality(id) {
    applyQuality(id);
  },
});

applyTimePreset(timeIndex);
applyMap(MAP_OPTIONS[mapIndex].id, false);
ui.setQualityLabel(quality.id, quality.label);
ui.setCameraLabel(CAMERA_MODES[cameraIndex]);
ui.setHudVisible(false); // Unobstructed full-bleed car showcase on title screen!

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const targetCamPos = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
const localCockpit = car.getCockpitCameraOffset();
let camFollowAngle = physics.heading;
let camRoll = 0;
let lastTime = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;
let smoothFps = 0;

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function updateCamera(dt) {
  const mode = CAMERA_MODES[cameraIndex];
  car.setDriverHeadVisible?.(mode !== 'Cockpit');
  const x = car.group.position.x;
  const y = car.group.position.y;
  const z = car.group.position.z;
  const h = physics.heading;
  const sx = physics.shake > 0 ? (Math.random() - 0.5) * physics.shake * 0.55 : 0;
  const sy = physics.shake > 0 ? (Math.random() - 0.5) * physics.shake * 0.42 : 0;

  const isDrifting = Boolean(physics.drifting);
  const driftIntensity = Math.max(0, Math.min(1, physics.driftIntensity ?? (isDrifting ? 1 : 0)));
  const isChase = mode === 'Chase';

  const baseFov = physics.nitroActive ? 72 : 58 + Math.min(10, Math.abs(physics.speed) * 0.14);
  const driftFovBoost = mode === 'Orbit' ? 0 : driftIntensity * (isChase ? 4.8 : 3.0);
  const targetFov = baseFov + driftFovBoost;
  if (Math.abs(targetFov - camera.fov) > 0.001) {
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6.5 * dt));
    camera.updateProjectionMatrix();
  }

  const fx = -Math.sin(h);
  const fz = -Math.cos(h);

  if (!isChase) {
    camFollowAngle = wrapAngle(camFollowAngle + wrapAngle(h - camFollowAngle) * (1 - Math.exp(-10 * dt)));
    camRoll += (0 - camRoll) * (1 - Math.exp(-8 * dt));
  }

  if (mode === 'Cockpit') {
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);
    camera.position.set(
      x + rightX * localCockpit.x + fx * -localCockpit.z + sx,
      y + localCockpit.y + sy,
      z + rightZ * localCockpit.x + fz * -localCockpit.z
    );
    camera.lookAt(
      x + rightX * localCockpit.x + fx * 30,
      y + 0.96 + Math.sin(physics.roadPitch) * 30,
      z + rightZ * localCockpit.x + fz * 30
    );
    return;
  }

  if (mode === 'Hood') {
    camera.position.set(x + fx * 0.8 + sx, y + 1.18 + sy, z + fz * 0.8);
    camera.lookAt(x + fx * 32, y + 0.92 + Math.sin(physics.roadPitch) * 32, z + fz * 32);
    return;
  }

  if (mode === 'Orbit') {
    orbitAngle += dt * 0.24;
    const dist = started ? 6.4 : 6.1;
    // Frame car slightly right of center on title screen so editorial title breathes on the left!
    const offsetRight = started ? 0 : -1.1;
    targetCamPos.set(
      x + Math.sin(orbitAngle) * dist,
      y + (started ? 2.05 : 1.72),
      z + Math.cos(orbitAngle) * dist
    );
    camera.position.lerp(targetCamPos, Math.min(1, dt * 4));
    camera.lookAt(x + offsetRight, y + 0.72, z);
    return;
  }

  const hasVel = Number.isFinite(physics.vx) && Number.isFinite(physics.vz);
  const velMag = hasVel ? Math.hypot(physics.vx, physics.vz) : 0;
  const fwdDot = hasVel ? physics.vx * fx + physics.vz * fz : 0;
  let clampedSlip = 0;
  let targetFollowAngle = h;
  if (hasVel && velMag > 3 && fwdDot > 0) {
    const velAngle = Math.atan2(-physics.vx, -physics.vz);
    clampedSlip = Math.max(-0.72, Math.min(0.72, wrapAngle(velAngle - h)));
    if (isDrifting) {
      // Blend toward velocity vector so the camera swings outside the corner during a slide
      targetFollowAngle = wrapAngle(h + clampedSlip * (0.58 + 0.24 * driftIntensity));
    }
  }

  const followRate = physics.crashed ? 3.0 : isDrifting ? 5.4 : 8.2;
  const angleDiff = wrapAngle(targetFollowAngle - camFollowAngle);
  camFollowAngle = wrapAngle(camFollowAngle + angleDiff * (1 - Math.exp(-followRate * dt)));

  const dist = (physics.nitroActive ? 8.2 + driftIntensity * 0.65 : 6.8 + Math.min(0.85, Math.abs(physics.speed) * 0.01) + driftIntensity * 0.95);
  const camHeight = 2.5 + driftIntensity * 0.18 - Math.sin(physics.roadPitch) * 1.5;
  targetCamPos.set(
    x + Math.sin(camFollowAngle) * dist,
    y + camHeight,
    z + Math.cos(camFollowAngle) * dist
  );
  camera.position.lerp(targetCamPos, 1 - Math.exp(-(isDrifting ? 8.6 : 8.2) * dt));
  camera.position.x += sx;
  camera.position.y += sy;

  const lookDist = isDrifting ? 11.5 : 14;
  const lookAngle = isDrifting
    ? wrapAngle(camFollowAngle + wrapAngle(h - camFollowAngle) * 0.35)
    : h;
  const lfx = -Math.sin(lookAngle);
  const lfz = -Math.cos(lookAngle);
  lookTarget.set(
    x + lfx * lookDist,
    y + 0.86 + Math.sin(physics.roadPitch) * lookDist,
    z + lfz * lookDist
  );
  camera.lookAt(lookTarget);

  const rawTargetRoll = -clampedSlip * 0.055 * (0.4 + 0.6 * driftIntensity) + (physics.steerAngle || 0) * 0.025;
  const targetRoll = physics.crashed ? 0 : Math.max(-0.048, Math.min(0.048, rawTargetRoll));
  camRoll += (targetRoll - camRoll) * (1 - Math.exp(-6.5 * dt));
  if (Math.abs(camRoll) > 0.0001) {
    camera.rotateZ(camRoll);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  fpsFrames += 1;
  fpsAccum += dt;
  let reportFps = null;
  if (fpsAccum >= 0.5) {
    const instFps = fpsFrames / fpsAccum;
    smoothFps = smoothFps === 0 ? instFps : smoothFps * 0.55 + instFps * 0.45;
    reportFps = Math.round(smoothFps);
    fpsFrames = 0;
    fpsAccum = 0;
  }

  const activePlay = started && !paused;
  if (activePlay) {
    physics.update(ui.input, dt);

    if (physics.railScrape) {
      particles.emitSparks(physics.railScrape.x, physics.railScrape.y, physics.railScrape.z, 8);
      audio.playImpact(0.32);
    }

    if (physics.crashed) {
      if (!endShown) {
        endShown = true;
        crashTimer = 2.4;
        if (physics.crashInfo) {
          particles.emitSparks(
            physics.crashInfo.x,
            physics.crashInfo.y,
            physics.crashInfo.z,
            28
          );
        }
        audio.playImpact(1.0);
        ui.triggerCrashFlash();
        ui.showEndScreen({ finished: false, distanceMeters: physics.distance, countdownSec: 2 });
      } else {
        crashTimer -= dt;
        ui.updateCrashCountdown(Math.max(1, Math.ceil(crashTimer)));
        if (crashTimer <= 0) {
          restartRun();
        }
      }
    } else if (physics.finished && !endShown) {
      endShown = true;
      ui.showEndScreen({ finished: true, distanceMeters: physics.distance });
    }
  }

  car.group.position.set(physics.x, physics.y, physics.z);
  car.group.rotation.order = 'YXZ';
  car.group.rotation.y = physics.heading;
  car.group.rotation.x = physics.roadPitch;

  const { gear, rpmRatio } = physics.getGearAndRpm();

  car.updateVisuals({
    speed: physics.speed,
    steerAngle: physics.steerAngle,
    braking: physics.braking,
    nitroActive: physics.nitroActive,
    headlightsOn,
    pitch: physics.pitch,
    roll: physics.roll,
    dt,
  });

  const preset = TIME_PRESETS[timeIndex];
  sunLight.position.set(
    physics.x + preset.sunDir[0] * 78,
    physics.y + preset.sunDir[1] * 78,
    physics.z + preset.sunDir[2] * 78
  );
  sunLight.target.position.set(physics.x, physics.y, physics.z);

  world.update(physics.z, physics.distance, dt);

  const biomeLabel = world.getCurrentBiomeLabel(physics.distance);
  if (biomeLabel !== lastBiome) {
    lastBiome = biomeLabel;
    if (started && MAP_OPTIONS[mapIndex].id === 'auto') {
      ui.pushToast(biomeLabel);
    }
  }

  const zoneLabel = getZoneLabel(physics.z);
  const activeZone = zoneLabel === 'TUNNEL' ? 'tunnel' : getZoneStateAt(physics.z).primary.zone;
  const activeBiomeId = world.forcedBiomeId === 'auto' ? getBiomeForDistance(physics.distance).id : world.forcedBiomeId;

  // #8 Cloud Summit & Tunnel Atmosphere: crystal-clear crisp air above sea-of-clouds; cozy denser fog in tunnels
  if (scene.fog) {
    let targetFogDensity = preset.fogDensity;
    if (activeZone === 'cloud_summit' || physics.y > 54.0) {
      targetFogDensity *= 0.80;
    } else if (physics.y > 38.0) {
      // Brief soft mist crossing through the cloud inversion layer
      const band = 1 - Math.abs((physics.y - 46.0) / 8.0);
      targetFogDensity *= 1 + Math.max(0, band) * 0.35;
    }
    if (zoneLabel === 'TUNNEL') {
      targetFogDensity = Math.max(targetFogDensity * 1.45, preset.fogDensity * 1.75);
    }
    scene.fog.density += (targetFogDensity - scene.fog.density) * (1 - Math.exp(-3.5 * dt));
  }

  particles.update(dt, {
    carGroup: car.group,
    carY: physics.y,
    drifting: activePlay && physics.drifting,
    driftIntensity: activePlay ? (physics.driftIntensity ?? (physics.drifting ? 1 : 0)) : 0,
    nitroActive: activePlay && physics.nitroActive,
    timePresetId: preset.id,
    speed: physics.speed,
    zone: activeZone,
    biomeId: activeBiomeId,
  });

  updateCamera(dt);

  audio.update({
    rpmRatio,
    throttle: ui.input.gas ? 1 : 0,
    nitro: physics.nitroActive,
    drifting: physics.drifting,
    active: activePlay,
  });

  if (activePlay) {
    ui.updateTurnAlert(getUpcomingTurn(physics.z));
  }

  ui.updateStats({
    biome: `${biomeLabel} • ${zoneLabel}`,
    distance: physics.distance,
    speedKmh: physics.getSpeedKmh(),
    gear,
    rpmRatio,
    nitro: physics.nitro,
    fps: reportFps,
    speedRatio: Math.min(1, Math.abs(physics.speed) / PHYSICS.maxSpeed),
    nitroActive: physics.nitroActive,
  });

  ui.updateMinimap(physics.x, physics.z);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
