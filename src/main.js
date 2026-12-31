import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  QUALITY_PRESETS,
  TIME_PRESETS,
  PAINT_COLORS,
  BIOMES,
  CAMERA_MODES,
  PHYSICS,
  getZoneLabel,
  getZoneStateAt,
  getTunnelSpan,
  roadElevationY,
  roadSlopeY,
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
let timeIndex = 0; // Start on Clear Cloudless Blue Sky showcase default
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
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 2500);

// Stages 11 & 12: HDR Post-Processing Composer (Speed Radial Motion Blur + Subtle Bloom + ACES Filmic OutputPass)
const composerTarget = new THREE.WebGLRenderTarget(
  window.innerWidth,
  window.innerHeight,
  {
    type: THREE.HalfFloatType,
    samples: quality.antialias ? 4 : 0,
  }
);
const composer = new EffectComposer(renderer, composerTarget);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.20, // subtle glare on headlights, lamps, taillights, sun & wet road highlights
  0.42,
  1.08
);
composer.addPass(bloomPass);

const SpeedMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.52) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;
    void main() {
      if (uStrength < 0.0005) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - uCenter;
      float dist = length(dir);
      // Keep the Ferrari & central vanishing point tack-sharp; blur only peripheral speed rush!
      float edgeMask = smoothstep(0.18, 0.68, dist);
      vec2 stepUv = dir * (uStrength * edgeMask / 8.0);
      vec3 sum = vec3(0.0);
      float wSum = 0.0;
      for (int i = 0; i < 9; i++) {
        float t = float(i) - 4.0;
        float w = 1.0 - abs(t) * 0.14;
        sum += texture2D(tDiffuse, clamp(vUv + stepUv * t, 0.001, 0.999)).rgb * w;
        wSum += w;
      }
      gl_FragColor = vec4(sum / wSum, 1.0);
    }
  `,
};
const motionBlurPass = new ShaderPass(SpeedMotionBlurShader);
composer.addPass(motionBlurPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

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
sunLight.shadow.bias = -0.00035;
sunLight.shadow.normalBias = 0.025;
sunLight.shadow.radius = 2.8;
scene.add(sunLight, sunLight.target);

const audio = new EngineAudio();
const car = createSportsCar(PAINT_COLORS[paintIndex].hex);
scene.add(car.group);

const world = new InfiniteWorld(scene, quality, TIME_PRESETS[timeIndex], maxAniso);
const particles = new ParticleSystem(scene, quality);
const physics = new CarPhysics();

let currentEnvMap = null;
let skyCycleTime = 0; // Start on Clear Sky -> Cloudy -> Afternoon -> Sunset -> Moonlight -> Aurora (~8.5 min full cycle!)
const SKY_CYCLE_ORDER = [0, 1, 2, 3, 4, 5];
const SKY_PHASE_SEC = 85;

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
  const cyclePosIdx = SKY_CYCLE_ORDER.indexOf(timeIndex);
  if (cyclePosIdx >= 0) {
    skyCycleTime = cyclePosIdx * SKY_PHASE_SEC;
  }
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
  composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);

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

let snapCameraNow = false;
const BEST_DIST_KEY = 'alpine_horizon_best_m';

function getBestMeters() {
  try {
    return Number(localStorage.getItem(BEST_DIST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBestMeters(m) {
  try {
    localStorage.setItem(BEST_DIST_KEY, String(Math.round(m)));
  } catch {
    // ignore storage errors
  }
}

function restartRun() {
  audio.unlock();
  physics.reset();
  particles.clearSkids?.();
  applyTimePreset(0);
  skyCycleTime = 0;
  camFollowAngle = physics.heading;
  camPitchLag = physics.roadPitch;
  camRoll = 0;
  snapCameraNow = true;
  world._lastSnapZ = null;
  world.update(0, 0, 0);
  endShown = false;
  crashTimer = 0;
  paused = false;
  started = true;
  cameraIndex = 0;
  camera.fov = 58;
  camera.updateProjectionMatrix();
  ui.hideEndScreen();
  ui.setOverlayVisible(false);
  ui.setHudVisible(true);
  ui.setCameraLabel(CAMERA_MODES[cameraIndex]);
}

const VOL_STORAGE_KEY = 'alpine_horizon_volume';
try {
  const savedVol = localStorage.getItem(VOL_STORAGE_KEY);
  if (savedVol !== null) {
    const parsed = Number(savedVol);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      audio.setVolume(parsed);
    }
  }
} catch {
  // ignore storage errors
}

const ui = createUI({
  onStart() {
    audio.unlock();
    if (!started) {
      started = true;
      cameraIndex = 0;
      camFollowAngle = physics.heading;
      camPitchLag = physics.roadPitch;
      camRoll = 0;
      snapCameraNow = true;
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
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    if (!nextMuted && audio.volume === 0) audio.setVolume(0.72);
    ui.setMuteIcon(audio.muted, audio.volume);
  },
  onSetVolume(vol01) {
    audio.unlock();
    audio.setVolume(vol01);
    ui.setVolumeUI(audio.volume, audio.muted);
    try {
      localStorage.setItem(VOL_STORAGE_KEY, String(audio.volume));
    } catch {
      // ignore storage errors
    }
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
ui.setVolumeUI(audio.volume, audio.muted);
ui.setHudVisible(false); // Unobstructed full-bleed car showcase on title screen!

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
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

const tmpSkyColA = new THREE.Color();
const tmpSkyColB = new THREE.Color();
let camPitchLag = 0;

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

  // Rock-solid fixed FOV (ZERO zoom-in/out when accelerating, braking, or holding Nitro!)
  const targetFov = 58;
  if (Math.abs(targetFov - camera.fov) > 0.001) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  const fx = -Math.sin(h);
  const fz = -Math.cos(h);

  if (!isChase) {
    camFollowAngle = wrapAngle(camFollowAngle + wrapAngle(h - camFollowAngle) * (1 - Math.exp(-10 * dt)));
    camRoll += (0 - camRoll) * (1 - Math.exp(-8 * dt));
  }

  car.group.updateMatrixWorld(true);

  if (mode === 'Cockpit') {
    // True chassis-attached Cockpit camera: rotates cleanly with car pitch & heading on hardcore slopes!
    targetCamPos.set(localCockpit.x, localCockpit.y, localCockpit.z);
    car.group.localToWorld(targetCamPos);
    camera.position.set(targetCamPos.x + sx, targetCamPos.y + sy, targetCamPos.z);
    lookTarget.set(localCockpit.x, localCockpit.y - 0.08, -32);
    car.group.localToWorld(lookTarget);
    camera.lookAt(lookTarget);
    return;
  }

  if (mode === 'Hood') {
    // True chassis-attached Hood camera: never sinks into hood/roof on steep uphills or downhills!
    targetCamPos.set(0, 1.12, -1.25);
    car.group.localToWorld(targetCamPos);
    camera.position.set(targetCamPos.x + sx, targetCamPos.y + sy, targetCamPos.z);
    lookTarget.set(0, 0.94, -34);
    car.group.localToWorld(lookTarget);
    camera.lookAt(lookTarget);
    return;
  }

  if (mode === 'Orbit') {
    orbitAngle += dt * 0.24;
    const dist = started ? 6.4 : 6.1;
    // Frame car slightly right of center on title screen so editorial title breathes on the left!
    const offsetRight = started ? 0 : -1.1;
    const ox = x + Math.sin(orbitAngle) * dist;
    const oz = z + Math.cos(orbitAngle) * dist;
    const oy = Math.max(y + (started ? 2.05 : 1.72), roadElevationY(oz) + 1.15);
    camera.position.set(ox, oy, oz);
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

  // Rigidly lock camera distance directly to car AND sample real road height under camera!
  // Prevents clipping under the asphalt behind the car on steep downhill drops OR sinking into the car roof!
  const dist = 6.9;
  const camX = x + Math.sin(camFollowAngle) * dist;
  const camZ = z + Math.cos(camFollowAngle) * dist;
  const roadUnderCam = roadElevationY(camZ);
  const camY = Math.max(y + 2.45, roadUnderCam + 2.25);
  camera.position.set(camX + sx, camY + sy, camZ);
  snapCameraNow = false;

  const lookDist = 14;
  const lookAngle = isDrifting
    ? wrapAngle(camFollowAngle + wrapAngle(h - camFollowAngle) * 0.35)
    : h;
  const lfx = -Math.sin(lookAngle);
  const lfz = -Math.cos(lookAngle);
  const lookZ = z + lfz * lookDist;
  const roadAhead = roadElevationY(lookZ);
  camPitchLag = physics.roadPitch;
  const targetLookY = physics.airborne
    ? (y - 0.35) * 0.52 + (roadAhead + 0.88) * 0.48
    : roadAhead + 0.88;
  lookTarget.set(
    x + lfx * lookDist,
    targetLookY,
    lookZ
  );
  camera.lookAt(lookTarget);

  const rawTargetRoll = -clampedSlip * 0.055 * (0.4 + 0.6 * driftIntensity) + (physics.steerAngle || 0) * 0.025;
  const targetRoll = physics.crashed ? 0 : Math.max(-0.048, Math.min(0.048, rawTargetRoll));
  camRoll += (targetRoll - camRoll) * (1 - Math.exp(-6.5 * dt));
  if (Math.abs(camRoll) > 0.0001) {
    camera.rotateZ(camRoll);
  }
}

const tmpCarNormal = new THREE.Vector3();
const tmpCarFwd = new THREE.Vector3();
const tmpCarRight = new THREE.Vector3();
const tmpCarBack = new THREE.Vector3();
const tmpCarBasis = new THREE.Matrix4();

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

    if (physics.landingEvent) {
      audio.playImpact(Math.min(0.8, physics.landingEvent.strength * 0.65));
      if (physics.landingEvent.impactVy > 3.2) {
        particles.emitSparks(
          physics.landingEvent.x,
          physics.landingEvent.y + 0.14,
          physics.landingEvent.z,
          Math.min(18, Math.round(physics.landingEvent.impactVy * 2.2))
        );
      }
    }

    if (physics.crashed) {
      if (!endShown) {
        endShown = true;
        if (physics.crashInfo) {
          particles.emitSparks(
            physics.crashInfo.x,
            physics.crashInfo.y,
            physics.crashInfo.z,
            32
          );
        }
        audio.playImpact(1.0);
        ui.triggerCrashFlash();
        const prevBest = getBestMeters();
        const isNewRecord = physics.distance > prevBest;
        const bestMeters = isNewRecord ? physics.distance : prevBest;
        if (isNewRecord) saveBestMeters(bestMeters);
        // Leave shareable Achievement Card on screen — NO auto-restart countdown!
        ui.showEndScreen({
          finished: false,
          distanceMeters: physics.distance,
          topSpeedKmh: physics.maxSpeedKmh,
          driveTime: physics.driveTime,
          maxDriftTime: physics.maxDriftTime,
          bestMeters,
          isNewRecord,
        });
      }
    } else if (physics.finished && !endShown) {
      endShown = true;
      // 10 km finish celebration spark burst!
      for (const side of [-2.4, 0, 2.4]) {
        particles.emitSparks(physics.x + side, physics.y + 1.8, physics.z - 2.0, 24);
      }
      const prevBest = getBestMeters();
      const isNewRecord = physics.distance > prevBest;
      const bestMeters = isNewRecord ? physics.distance : prevBest;
      if (isNewRecord) saveBestMeters(bestMeters);
      ui.showEndScreen({
        finished: true,
        distanceMeters: physics.distance,
        topSpeedKmh: physics.maxSpeedKmh,
        driveTime: physics.driveTime,
        maxDriftTime: physics.maxDriftTime,
        bestMeters,
        isNewRecord,
      });
    }
  }

  // Snap car height smoothly to never sink below rendered road strip when grounded;
  // when airborne over a crest, follow exact ballistic height & velocity arc!
  const roadSegLen = world.segLen || 10;
  const rz0 = Math.floor(physics.z / roadSegLen) * roadSegLen;
  const rz1 = rz0 + roadSegLen;
  const ry0 = roadElevationY(rz0);
  const ry1 = roadElevationY(rz1);
  const rFrac = (physics.z - rz0) / roadSegLen;
  const roadMeshY = ry0 + (ry1 - ry0) * rFrac;
  const sh = Math.sin(physics.heading);
  const ch = Math.cos(physics.heading);
  const activeSlopeY = physics.airborne
    ? Math.max(-0.55, Math.min(0.55, Math.tan(-physics.roadPitch)))
    : roadSlopeY(physics.z);
  tmpCarNormal.set(0, 1, -activeSlopeY).normalize();
  tmpCarFwd.set(-sh, -ch * activeSlopeY, -ch).normalize();
  tmpCarRight.crossVectors(tmpCarFwd, tmpCarNormal).normalize();
  tmpCarBack.copy(tmpCarFwd).negate();

  // Guarantee NO part of the Ferrari (front wheels/bumper OR rear wheels/bumper) ever clips under the road!
  let minCarY = physics.airborne
    ? physics.y + 0.004
    : Math.max(physics.y, roadMeshY) + 0.004;
  for (const [sBack, clearance] of [
    [-2.20, -0.10],
    [-1.16, 0.004],
    [1.50, 0.004],
    [2.20, -0.10],
  ]) {
    const pz = physics.z + tmpCarBack.z * sBack;
    const pyOff = tmpCarBack.y * sBack;
    const reqY = roadElevationY(pz) + clearance - pyOff;
    if (reqY > minCarY) minCarY = reqY;
  }

  car.group.position.set(physics.x, minCarY, physics.z);
  tmpCarBasis.makeBasis(tmpCarRight, tmpCarNormal, tmpCarBack);
  car.group.quaternion.setFromRotationMatrix(tmpCarBasis);

  const { gear, rpmRatio } = physics.getGearAndRpm();

  car.updateVisuals({
    speed: physics.speed,
    steerAngle: physics.steerAngle,
    braking: physics.braking,
    nitroActive: physics.nitroActive,
    nitroHoldTime: physics.nitroHoldTime || 0,
    headlightsOn,
    pitch: physics.pitch,
    roll: physics.roll,
    suspensionY: physics.suspOffset || 0,
    dt,
  });

  // Smooth continuous dynamic Day -> Golden Sunset -> Night -> Dawn sky cycle (only ticks while actively driving!)
  if (activePlay && !physics.crashed && !physics.finished) {
    skyCycleTime += dt;
  }
  const totalCycle = SKY_CYCLE_ORDER.length * SKY_PHASE_SEC;
  const cyclePos = (skyCycleTime % totalCycle) / SKY_PHASE_SEC;
  const idxA = Math.floor(cyclePos) % SKY_CYCLE_ORDER.length;
  const idxB = (idxA + 1) % SKY_CYCLE_ORDER.length;
  const blendT = cyclePos - Math.floor(cyclePos);
  const pA = TIME_PRESETS[SKY_CYCLE_ORDER[idxA]];
  const pB = TIME_PRESETS[SKY_CYCLE_ORDER[idxB]];
  const lerpVal = (a, b) => a + (b - a) * blendT;

  const zStateNow = getZoneStateAt(physics.z);
  const tSpanNow = getTunnelSpan(zStateNow.primary.idx);
  const distToTunnelExit =
    tSpanNow.active && tSpanNow.isEnd ? Math.max(0, tSpanNow.end - zStateNow.localDist) : 9999;
  const zoneLabel = getZoneLabel(physics.z);
  const inTunnel = zoneLabel === 'TUNNEL';
  const activeZone = inTunnel ? 'tunnel' : zStateNow.primary.zone;
  const tunnelDarkTarget = inTunnel ? 1.0 : 0.0;
  animate._tunnelDark =
    animate._tunnelDark === undefined
      ? tunnelDarkTarget
      : animate._tunnelDark + (tunnelDarkTarget - animate._tunnelDark) * (1 - Math.exp(-5.0 * dt));
  const tDark = animate._tunnelDark;

  world.applyBlendedTime(pA, pB, blendT);
  // Stage 5: Texel-snapped directional sun shadow frustum eliminates swimming/shimmering soft shadows!
  const texelSize = (shadowBound * 2) / Math.max(256, quality.shadowMapSize || 1024);
  const snapSX = Math.round(physics.x / texelSize) * texelSize;
  const snapSY = Math.round(physics.y / texelSize) * texelSize;
  const snapSZ = Math.round(physics.z / texelSize) * texelSize;
  sunLight.position.set(
    snapSX + lerpVal(pA.sunDir[0], pB.sunDir[0]) * 78,
    snapSY + lerpVal(pA.sunDir[1], pB.sunDir[1]) * 78,
    snapSZ + lerpVal(pA.sunDir[2], pB.sunDir[2]) * 78
  );
  sunLight.target.position.set(snapSX, snapSY, snapSZ);
  sunLight.target.updateMatrixWorld();
  tmpSkyColA.setHex(pA.sunColor);
  tmpSkyColB.setHex(pB.sunColor);
  sunLight.color.copy(tmpSkyColA).lerp(tmpSkyColB, blendT);
  // Pitch-black tunnel: cut daylight sun/hemi almost completely when inside!
  sunLight.intensity = lerpVal(pA.sunIntensity, pB.sunIntensity) * (1 - tDark * 0.96);

  tmpSkyColA.setHex(pA.hemiSky);
  tmpSkyColB.setHex(pB.hemiSky);
  hemiLight.color.copy(tmpSkyColA).lerp(tmpSkyColB, blendT);
  tmpSkyColA.setHex(pA.hemiGround);
  tmpSkyColB.setHex(pB.hemiGround);
  hemiLight.groundColor.copy(tmpSkyColA).lerp(tmpSkyColB, blendT);
  hemiLight.intensity = lerpVal(pA.hemiIntensity, pB.hemiIntensity) * (1 - tDark * 0.92);
  renderer.toneMappingExposure = lerpVal(pA.exposure, pB.exposure, blendT) * (1 + tDark * 0.14);

  if (scene.fog) {
    tmpSkyColA.setHex(pA.fogColor);
    tmpSkyColB.setHex(pB.fogColor);
    scene.fog.color.copy(tmpSkyColA).lerp(tmpSkyColB, blendT);
    if (tDark > 0.01) {
      tmpSkyColA.setHex(0x030407);
      scene.fog.color.lerp(tmpSkyColA, tDark * 0.96);
    }
    if (scene.background?.isColor) {
      scene.background.copy(scene.fog.color);
    }
  }
  // Auto-turn ON Ferrari headlights the moment you enter the dark tunnel!
  const skyHeadlights = blendT < 0.5 ? pA.headlightsOn : pB.headlightsOn;
  headlightsOn = inTunnel || tDark > 0.15 || skyHeadlights;
  const preset = {
    id: blendT < 0.5 ? pA.id : pB.id,
    // Deep inside long tunnels, dense dark fog hides the clipped 460m mesh end seamlessly;
    // opens up cleanly only when approaching the REAL exit portal (< 260m)!
    fogDensity: inTunnel
      ? distToTunnelExit < 260
        ? 0.0022 + (distToTunnelExit / 260) * 0.0052
        : 0.0074
      : lerpVal(pA.fogDensity, pB.fogDensity),
  };

  world.update(physics.z, physics.distance, dt);

  const biomeLabel = world.getCurrentBiomeLabel(physics.distance);
  if (biomeLabel !== lastBiome) {
    lastBiome = biomeLabel;
    if (started && MAP_OPTIONS[mapIndex].id === 'auto') {
      ui.pushToast(biomeLabel);
    }
  }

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
    if (inTunnel) {
      targetFogDensity = preset.fogDensity;
    }
    scene.fog.density += (targetFogDensity - scene.fog.density) * (1 - Math.exp(-3.5 * dt));
  }

  particles.update(dt, {
    carGroup: car.group,
    carY: physics.y,
    drifting: activePlay && physics.drifting && !physics.airborne,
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

  // Stage 6: Planar reflection pass for ocean / fjord lake (automatically skipped on Low or inside tunnels)
  world.setTunnelDark(tDark);
  world.renderPlanarReflection(renderer, camera, physics.z, tDark);

  // Stage 11: Smooth speed-adaptive radial motion blur (sharp center, silky rush on periphery at high speed!)
  const normSpd = activePlay && !physics.crashed
    ? Math.max(0, Math.min(1, (Math.abs(physics.speed) - 18) / (PHYSICS.nitroMaxSpeed - 18)))
    : 0;
  const targetBlur = normSpd * normSpd * (physics.nitroActive ? 0.032 : 0.019);
  motionBlurPass.uniforms.uStrength.value +=
    (targetBlur - motionBlurPass.uniforms.uStrength.value) * (1 - Math.exp(-8.0 * dt));

  // Slightly dial bloom down inside low quality for peak FPS
  const useComposer = quality.id !== 'low' || motionBlurPass.uniforms.uStrength.value > 0.001;
  bloomPass.enabled = quality.id !== 'low';

  // Fast direct render on default LOW when idle/cruising slow; full HDR EffectComposer on MED/HIGH/ULTRA or high-speed blur!
  if (useComposer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

requestAnimationFrame(animate);
