import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ROAD_WIDTH,
  SHOULDER_WIDTH,
  GUARDRAIL_X,
  roadCenterX,
  roadSlopeX,
  roadElevationY,
  roadSlopeY,
  sampleTerrainOffsetY,
  getBiomeForDistance,
  getBiomeById,
  getZoneStateAt,
  getZoneWaterInfo,
  getArchChasmFactor,
  CHUNK_LEN,
  TUNNEL_START,
  TUNNEL_END,
  ARCH_CENTER,
  ARCH_SPAN_HALF,
  ARCH_CAMBER_AMP,
  getTunnelSpan,
  getChunkMeta,
} from '../core/config.js';
import {
  createAsphaltPBR,
  createTerrainPBR,
  createGuardrailPBR,
  createWaterBumpTexture,
  createWaterNormalTexture,
  createCloudTexture,
  createGantrySignTexture,
  createBarkTexture,
  createPineBoughTexture,
  createLeafClusterTexture,
  createSakuraClusterTexture,
  createCypressSprigTexture,
} from '../core/textures.js';

function makeCurvedLeafCard(w, h, bend = 0.25) {
  const geo = new THREE.PlaneGeometry(w, h, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (w * 0.5);
    const ny = y / (h * 0.5);
    pos.setZ(i, -(nx * nx * 0.35 + ny * ny * 0.65) * bend);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildAlphaPineCanopyGeo() {
  const cards = [];
  // 5 spiraled tiers of drooping radiating pine-needle bough cards + top tuft
  const tiers = [
    { y: 2.35, count: 6, w: 3.1, h: 3.0, droop: 1.24, r: 0.9 },
    { y: 3.9, count: 6, w: 2.65, h: 2.6, droop: 1.12, r: 0.72 },
    { y: 5.3, count: 5, w: 2.15, h: 2.25, droop: 0.98, r: 0.54 },
    { y: 6.65, count: 4, w: 1.65, h: 1.9, droop: 0.82, r: 0.35 },
    { y: 7.85, count: 3, w: 1.15, h: 1.5, droop: 0.56, r: 0.16 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t];
    for (let i = 0; i < tr.count; i++) {
      const ang = (i / tr.count) * Math.PI * 2 + t * 0.61;
      const g = makeCurvedLeafCard(tr.w, tr.h, 0.28);
      g.translate(0, tr.h * 0.42, 0);
      g.rotateX(tr.droop);
      g.translate(0, 0, tr.r);
      g.rotateY(ang);
      g.translate(0, tr.y, 0);
      cards.push(g);
    }
  }
  // Vertical crossed tip sprig
  for (let i = 0; i < 2; i++) {
    const g = makeCurvedLeafCard(1.1, 1.85, 0.08);
    g.rotateY((i * Math.PI) / 2);
    g.translate(0, 8.85, 0);
    cards.push(g);
  }
  return mergeGeometries(cards);
}

function buildLeafyCrownCardsGeo() {
  const cards = [];
  // 24 multi-angle overlapping curved leaf-cluster cards arranged naturally on branch tips
  const rings = [
    { y: 4.5, count: 8, rad: 2.15, size: 2.6, tilt: 0.52 },
    { y: 5.55, count: 7, rad: 1.55, size: 2.55, tilt: 0.36 },
    { y: 6.5, count: 5, rad: 0.85, size: 2.35, tilt: 0.18 },
    { y: 5.15, count: 4, rad: 0.15, size: 2.75, tilt: 0.05 },
  ];
  for (let r = 0; r < rings.length; r++) {
    const rg = rings[r];
    for (let i = 0; i < rg.count; i++) {
      const ang = (i / rg.count) * Math.PI * 2 + r * 0.83;
      const g = makeCurvedLeafCard(rg.size, rg.size, 0.36);
      const jitterY = Math.sin(i * 3.1 + r * 1.7) * 0.32;
      g.rotateZ(Math.sin(i * 2.4 + r) * 0.45);
      g.rotateX(-rg.tilt + Math.cos(i * 1.9 + r) * 0.35);
      g.rotateY(ang);
      g.translate(Math.sin(ang) * rg.rad, rg.y + jitterY, Math.cos(ang) * rg.rad);
      cards.push(g);
    }
  }
  return mergeGeometries(cards);
}

function buildCypressCardsGeo() {
  const cards = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI;
    const g = makeCurvedLeafCard(2.65, 9.2, 0.18);
    g.rotateY(ang);
    g.translate(0, 5.4, 0);
    cards.push(g);
  }
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.35;
    const g = makeCurvedLeafCard(2.2, 5.4, 0.25);
    g.rotateX(0.18);
    g.translate(0, 4.3, 0.52);
    g.rotateY(ang);
    cards.push(g);
  }
  return mergeGeometries(cards);
}

const HALF_ROAD = ROAD_WIDTH * 0.5;
const SHOULDER_OUTER = GUARDRAIL_X + 0.55;
const SHOULDER_SKIRT = GUARDRAIL_X + 1.05;
const RAIL_TOP_Y = 0.78;
const RAIL_BOT_Y = 0.42;
const LAKE_INNER_LAT = 16.5;
const LAKE_OUTER_LAT = 88.5;
const LAKE_OFFSET_Y = -2.15;
const GANTRY_SPACING = 450;

const ROAD_TILE_Z = 18;
const SHOULDER_TILE_Z = 12;
const RAIL_TILE_Z = 8;
const TERRAIN_TILE_Z = 24;
const WATER_TILE_Z = 32;

const _dummy = new THREE.Object3D();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _colorAlt = new THREE.Color();
const _tmpColor = new THREE.Color();

// Fast deterministic integer hash returning [0, 1)
function hash1(n, salt = 0) {
  let x = (Math.imul(n | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpArr3(out, a, b, t) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}

function unwrapTexture(res, preferredKey = 'map') {
  if (!res) return null;
  if (res.isTexture) return res;
  return res[preferredKey] || res.map || res.bumpMap || null;
}

function safeRepeat(tex, clampT = false) {
  if (!tex) return;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.needsUpdate = true;
}

function safeUvBase(z, period) {
  return Math.floor(z / period) * period;
}

function disposeObjectTextures(obj, seen) {
  if (!obj) return;
  if (obj.isTexture) {
    if (!seen.has(obj)) {
      seen.add(obj);
      obj.dispose();
    }
    return;
  }
  if (typeof obj === 'object') {
    for (const val of Object.values(obj)) {
      if (val && val.isTexture && !seen.has(val)) {
        seen.add(val);
        val.dispose();
      }
    }
  }
}

// Smoothly blends biome palettes across 1500m transitions, or returns forced map biome
function sampleBlendedBiome(distMeters, forcedBiomeId = null) {
  if (forcedBiomeId && forcedBiomeId !== 'auto') {
    const fixed = getBiomeById(forcedBiomeId);
    if (fixed) {
      return {
        grass: fixed.grass,
        meadow: fixed.meadow,
        rock: fixed.rock,
        snow: fixed.snow,
        foliage: fixed.foliage,
        foliageAlt: fixed.foliageAlt,
        snowShift: fixed.snowShift ?? 0,
      };
    }
  }
  const d = Math.max(0, distMeters);
  const blendHalf = 130;
  const bA = getBiomeForDistance(Math.max(0, d - blendHalf));
  const bB = getBiomeForDistance(d + blendHalf);
  if (bA.id === bB.id) {
    return {
      grass: bA.grass,
      meadow: bA.meadow,
      rock: bA.rock,
      snow: bA.snow,
      foliage: bA.foliage,
      foliageAlt: bA.foliageAlt,
      snowShift: bA.snowShift ?? (bA.id === 'glacier' ? -15 : bA.id === 'autumn' ? 4 : 0),
    };
  }
  const mod = d % 1500;
  const distToBoundary = mod > 750 ? mod - 1500 : mod;
  const t = smoothstep(-blendHalf, blendHalf, distToBoundary);
  return {
    grass: lerpArr3([0, 0, 0], bA.grass, bB.grass, t),
    meadow: lerpArr3([0, 0, 0], bA.meadow, bB.meadow, t),
    rock: lerpArr3([0, 0, 0], bA.rock, bB.rock, t),
    snow: lerpArr3([0, 0, 0], bA.snow, bB.snow, t),
    foliage: _color.setHex(bA.foliage).lerp(_colorAlt.setHex(bB.foliage), t).getHex(),
    foliageAlt: _color.setHex(bA.foliageAlt).lerp(_colorAlt.setHex(bB.foliageAlt), t).getHex(),
    snowShift: lerp(bA.snowShift ?? 0, bB.snowShift ?? 0, t),
  };
}

function createLampPoolTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 224, 155, 0.85)');
  g.addColorStop(0.28, 'rgba(255, 194, 110, 0.42)');
  g.addColorStop(0.62, 'rgba(255, 156, 70, 0.12)');
  g.addColorStop(1.0, 'rgba(255, 130, 40, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Hash quantized position so coincident shared vertices stay welded (zero cracks)
    const key =
      Math.round(x * 100) * 73856093 ^
      Math.round(y * 100) * 19349663 ^
      Math.round(z * 100) * 83492791;
    const n = 0.78 + hash1(key, 17) * 0.42;
    const flatten = y < -0.1 ? 0.62 : 0.86;
    pos.setXYZ(i, x * n, y * n * flatten, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLampArmGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 6.2, 0),
    new THREE.Vector3(0.18, 7.15, 0),
    new THREE.Vector3(0.95, 7.62, 0),
    new THREE.Vector3(2.15, 7.68, 0),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.075, 6, false);
}

// Compute lateral offset along terrain width, distributing extra density near shoreline & cliffs
function terrainLateralOffset(col, terrainCols, side) {
  const u = col / terrainCols;
  if (side < 0) {
    // Left mountain wall: tight near road cut, stretching high up to snowy alpine ridge
    const dist = Math.pow(u, 1.55) * 265;
    return -(GUARDRAIL_X - 0.12) - dist;
  }
  // Right valley: dedicated shoreline bank -> lake basin -> rising far mountain peaks
  let dist;
  if (u <= 0.2) {
    dist = (u / 0.2) * 11.8;
  } else if (u <= 0.48) {
    const t = (u - 0.2) / 0.28;
    dist = 11.8 + t * 65.5;
  } else {
    const t = (u - 0.48) / 0.52;
    dist = 77.3 + Math.pow(t, 1.38) * 208;
  }
  return (GUARDRAIL_X - 0.12) + dist;
}

export class InfiniteWorld {
  constructor(scene, quality, timePreset, maxAniso = 4) {
    this.scene = scene;
    this.quality = quality;
    this.timePreset = timePreset;
    this.maxAniso = maxAniso;
    this.lampsOn = Boolean(timePreset?.lampsOn);
    this.elapsed = 0;
    this.forcedBiomeId = 'auto';

    this.root = new THREE.Group();
    this.root.name = 'InfiniteWorldRoot';
    this.scene.add(this.root);

    this.dynamicGroup = new THREE.Group();
    this.dynamicGroup.name = 'DynamicWorldChunks';
    this.root.add(this.dynamicGroup);

    // Persistent procedural textures shared across quality rebuilds
    this._rawAsphalt = createAsphaltPBR(maxAniso);
    this._rawGuardrail = createGuardrailPBR(maxAniso);
    this._rawTerrainDetail = createTerrainPBR(maxAniso);
    this._rawWaterBump = createWaterBumpTexture(maxAniso);
    this._rawWaterNormal = createWaterNormalTexture();
    this._cloudTex = createCloudTexture();
    this._lampPoolTex = createLampPoolTexture();

    this.asphaltMap = unwrapTexture(this._rawAsphalt, 'map');
    this.asphaltRough = this._rawAsphalt?.roughnessMap || null;
    this.asphaltBump = this._rawAsphalt?.bumpMap || null;
    this.asphaltNormal = this._rawAsphalt?.normalMap || null;

    this.railMap = unwrapTexture(this._rawGuardrail, 'map');
    this.railRough = this._rawGuardrail?.roughnessMap || null;
    this.railMetal = this._rawGuardrail?.metalnessMap || null;
    this.railBump = this._rawGuardrail?.bumpMap || null;
    this.railNormal = this._rawGuardrail?.normalMap || null;

    this.terrainDetailTex = unwrapTexture(this._rawTerrainDetail, 'map');
    this.terrainNormalTex = this._rawTerrainDetail?.normalMap || null;
    this.terrainRoughTex = this._rawTerrainDetail?.roughnessMap || null;
    this.waterBumpTex = unwrapTexture(this._rawWaterBump, 'bumpMap') || unwrapTexture(this._rawWaterBump, 'map');
    this.waterNormalTex = this._rawWaterNormal || null;

    safeRepeat(this.asphaltMap);
    safeRepeat(this.asphaltRough);
    safeRepeat(this.asphaltBump);
    safeRepeat(this.asphaltNormal);
    safeRepeat(this.railMap, true);
    safeRepeat(this.railRough, true);
    safeRepeat(this.railMetal, true);
    safeRepeat(this.railBump, true);
    safeRepeat(this.railNormal, true);
    safeRepeat(this.terrainDetailTex);
    safeRepeat(this.terrainNormalTex);
    safeRepeat(this.terrainRoughTex);
    safeRepeat(this.waterBumpTex);
    safeRepeat(this.waterNormalTex);

    if (this.terrainDetailTex) {
      this.terrainDetailTex.colorSpace = THREE.SRGBColorSpace;
    }

    // Shared uniforms for Aerial Perspective (Stage 9) & Planar Water Reflection (Stage 6)
    this._aerialUniforms = {
      uSunDir: { value: new THREE.Vector3(0.38, 0.62, -0.68).normalize() },
      uSunScatter: { value: new THREE.Color(0xffe8ba) },
      uHazeColor: { value: new THREE.Color(0xa6cfff) },
      uIsNight: { value: 0.0 },
      uCarY: { value: 6.0 },
      uTime: { value: 0.0 },
      uTunnelDark: { value: 0.0 },
    };

    // Planar reflection render target lazy-allocated when quality !== 'low' (fastest startup on default LOW!)
    this._reflTarget = null;
    this._reflCamera = new THREE.PerspectiveCamera();
    this._reflMatrix = new THREE.Matrix4();
    this._reflPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._reflTmpV = new THREE.Vector3();
    this._reflTmpDir = new THREE.Vector3();
    this._reflTmpUp = new THREE.Vector3();
    this._reflTargetPt = new THREE.Vector3();
    this._waterReflUniforms = {
      uReflTex: { value: null },
      uReflMatrix: { value: this._reflMatrix },
      uReflStrength: { value: 0.72 },
      uWaterTime: { value: 0.0 },
      uWaterSunDir: { value: new THREE.Vector3(0.38, 0.62, -0.68).normalize() },
      uWaterSunColor: { value: new THREE.Color(0xfffaf0) },
      uWaterActive: { value: 0.0 },
    };
    if (quality.id !== 'low') {
      this._ensureReflectionTarget(quality);
    }

    this._lastSnapZ = null;
    this._lastBiomeKey = '';
    this._gantries = [];
    this._disposables = [];

    this._buildSkyDome();
    this._buildHorizonRing();
    this._buildMaterials();
    this._buildDynamicWorld(quality);

    if (timePreset) this.applyTimePreset(timePreset);
    this.update(0, 0, 0);
  }

  _buildSkyDome() {
    this.skyUniforms = {
      uZenith: { value: new THREE.Color(0x165fae) },
      uMid: { value: new THREE.Color(0x5ca4e0) },
      uHorizon: { value: new THREE.Color(0xd8edff) },
      uSunColor: { value: new THREE.Color(0xfffaf0) },
      uSunGlow: { value: new THREE.Color(0xffe8ba) },
      uSunDir: { value: new THREE.Vector3(0.38, 0.62, -0.68).normalize() },
      uStarStrength: { value: 0.0 },
      uAuroraStrength: { value: 0.0 },
      uCloudColor: { value: new THREE.Color(0xffffff) },
      uCloudOpacity: { value: 0.5 },
      uIsNight: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = position;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunGlow;
        uniform vec3 uSunDir;
        uniform float uStarStrength;
        uniform float uAuroraStrength;
        uniform vec3 uCloudColor;
        uniform float uCloudOpacity;
        uniform float uIsNight;
        uniform float uTime;

        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float s = 0.0;
          float amp = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            s += amp * vnoise(p);
            p = rot * p * 2.03 + vec2(13.1, 7.7);
            amp *= 0.5;
          }
          return s;
        }

        float starField(vec3 dir, float time) {
          // Cube-like UV projection to eliminate polar distortion
          vec3 a = abs(dir);
          vec2 uv;
          float face;
          if (a.y >= a.x && a.y >= a.z) {
            uv = dir.xz / max(a.y, 0.001);
            face = 1.0;
          } else if (a.x >= a.z) {
            uv = dir.yz / max(a.x, 0.001);
            face = 2.0;
          } else {
            uv = dir.xy / max(a.z, 0.001);
            face = 3.0;
          }
          vec2 grid = uv * 68.0 + face * 17.3;
          vec2 id = floor(grid);
          vec2 gv = fract(grid) - 0.5;
          float rnd = hash21(id);
          if (rnd < 0.915) return 0.0;
          float bright = (rnd - 0.915) / 0.085;
          vec2 offset = (vec2(hash21(id + 3.1), hash21(id + 9.7)) - 0.5) * 0.62;
          float d = length(gv - offset);
          float twinkle = 0.68 + 0.32 * sin(time * (1.8 + bright * 4.0) + rnd * 62.8);
          float core = smoothstep(0.14, 0.0, d);
          return core * (0.45 + 0.55 * bright) * twinkle;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          float up = max(h, 0.0);
          vec3 sDir = normalize(uSunDir);
          float mu = dot(dir, sDir);
          float muPos = max(mu, 0.0001);

          // Stage 8: Physical Rayleigh + Henyey-Greenstein Mie Atmospheric Scattering
          // Optical depth grows steeply near horizon (reddening sunlight & deepening sky scatter)
          float sunElev = clamp(sDir.y, -0.1, 1.0);
          float twilight = 1.0 - smoothstep(0.05, 0.42, sunElev);
          float zenithOptical = exp(-up * 2.8);

          vec3 rayleighZenith = mix(uZenith, vec3(0.08, 0.16, 0.34), twilight * 0.25);
          vec3 rayleighHorizon = mix(uHorizon, uSunGlow * vec3(1.12, 0.86, 0.72), twilight * 0.42 * (0.35 + 0.65 * muPos));
          vec3 sky = mix(rayleighZenith, rayleighHorizon, pow(zenithOptical, 0.78));
          sky = mix(sky, uMid, smoothstep(0.0, 0.28, up) * (1.0 - smoothstep(0.24, 0.78, up)) * 0.42);

          if (h < 0.0) {
            sky = mix(rayleighHorizon * 0.86, uMid * 0.40, clamp(-h * 3.0, 0.0, 1.0));
          }

          // Henyey-Greenstein Mie phase function (g = 0.78 forward solar scatter)
          float g = 0.78;
          float g2 = g * g;
          float hgMie = (1.0 - g2) / (4.0 * 3.14159265 * pow(max(1.0 + g2 - 2.0 * g * mu, 0.001), 1.5));
          float horizonBand = exp(-abs(h) * 4.6);
          float mieAmount = (hgMie * 0.36 + pow(muPos, 6.0) * 0.26 * (0.5 + 0.5 * horizonBand));
          sky += uSunGlow * mieAmount * mix(1.0, 0.22, uIsNight);

          // Atmospheric ozone / horizon mist band
          sky = mix(sky, rayleighHorizon * 1.06, pow(max(1.0 - up, 0.0001), 7.2) * 0.42 * step(-0.08, h));

          // Blazing larger Sun with subtle limb-darkening vs delicate smaller crescent Moon
          float sunVis = 1.0 - smoothstep(0.08, 0.72, uIsNight);
          float moonVis = smoothstep(0.28, 0.92, uIsNight);
          float sunAngle = acos(clamp(mu, -1.0, 1.0));
          if (sunVis > 0.005) {
            float discR = 0.052;
            float normR = clamp(sunAngle / discR, 0.0, 1.0);
            float limb = pow(max(1.0 - normR * normR, 0.0), 0.35);
            float disc = smoothstep(discR, discR - 0.008, sunAngle) * (0.65 + 0.35 * limb);
            float corona = exp(-sunAngle * 9.5) * 0.72 + smoothstep(0.32, 0.03, sunAngle) * 0.28;
            sky += uSunColor * (disc * 3.1 + corona) * sunVis;
          }
          if (moonVis > 0.005) {
            vec3 mDir = normalize(vec3(-sDir.x * 0.85, max(0.22, sDir.y), sDir.z));
            float mAngle = acos(clamp(dot(dir, mDir), -1.0, 1.0));
            float moonMask = smoothstep(0.026, 0.020, mAngle);
            vec3 sideRef = abs(mDir.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : normalize(cross(mDir, vec3(0.0, 1.0, 0.0)));
            vec3 cutDir = normalize(mDir + sideRef * 0.011 + vec3(0.0, 0.007, 0.0));
            float cutAngle = acos(clamp(dot(dir, cutDir), -1.0, 1.0));
            float shadow = smoothstep(0.019, 0.025, cutAngle);
            float mMu = max(dot(dir, mDir), 0.0001);
            float moonGlow = pow(mMu, 36.0) * 0.22 + smoothstep(0.09, 0.01, mAngle) * 0.16;
            sky += vec3(0.62, 0.76, 1.0) * moonGlow * moonVis;
            sky += vec3(0.95, 0.98, 1.0) * moonMask * shadow * 1.65 * moonVis;
          }

          // Animated shimmering Aurora Borealis (emerald-teal -> violet-magenta ribbons)
          if (uAuroraStrength > 0.005 && h > 0.06) {
            vec2 aUV = dir.xz / (h + 0.28);
            float wave1 = sin(aUV.x * 2.4 + uTime * 0.18 + sin(aUV.y * 1.8 - uTime * 0.12) * 1.5);
            float wave2 = sin(aUV.x * 4.1 - uTime * 0.22 + cos(aUV.y * 2.6 + uTime * 0.15) * 1.2);
            float ribbon1 = exp(-abs(wave1) * 5.2) * smoothstep(0.08, 0.30, h) * (1.0 - smoothstep(0.55, 0.92, h));
            float ribbon2 = exp(-abs(wave2) * 6.5) * smoothstep(0.14, 0.38, h) * (1.0 - smoothstep(0.62, 0.95, h));
            float curtains = 0.62 + 0.38 * sin(aUV.x * 16.0 + uTime * 0.75);
            vec3 green = vec3(0.10, 0.95, 0.62);
            vec3 violet = vec3(0.58, 0.24, 0.98);
            vec3 aurColor = mix(green, violet, smoothstep(0.22, 0.62, h));
            sky += aurColor * (ribbon1 * 0.85 + ribbon2 * 0.55) * curtains * uAuroraStrength;
          }

          // Twinkling starfield
          if (uStarStrength > 0.005 && h > 0.01) {
            float starFade = smoothstep(0.03, 0.26, h) * (1.0 - smoothstep(0.02, 0.16, sunAngle));
            float st = starField(dir, uTime);
            sky += vec3(0.86, 0.92, 1.0) * st * uStarStrength * starFade * 1.25;
          }

          // Stage 10: Raymarched Volumetric Clouds (domain-warped fBM + Beer-Lambert + HG silver lining)
          if (uCloudOpacity > 0.02 && h > 0.025) {
            float cloudBase = 180.0;
            float cloudTop = 340.0;
            float invY = 1.0 / max(dir.y, 0.055);
            float tMin = cloudBase * invY;
            float tMax = cloudTop * invY;
            float tStep = (tMax - tMin) / 10.0;
            vec2 wind = vec2(uTime * 0.010, uTime * 0.0055);
            float coverage = mix(0.60, 0.36, clamp(uCloudOpacity, 0.0, 1.0));

            // Henyey-Greenstein silver lining inside cloud deck
            float cloudHG = (1.0 - 0.52 * 0.52) / (4.0 * 3.14159265 * pow(max(1.0 + 0.52 * 0.52 - 2.0 * 0.52 * mu, 0.01), 1.5));
            vec3 cAmbient = mix(uCloudColor * 0.54, uMid * 0.52, 0.38);
            vec3 cDirect = mix(uCloudColor * 1.28, uSunGlow * 1.35, 0.45 + twilight * 0.35);

            float transmittance = 1.0;
            vec3 cloudLight = vec3(0.0);
            float jitter = hash21(dir.xz * 213.7 + uTime * 0.01) * tStep;

            for (int i = 0; i < 10; i++) {
              float t = tMin + (float(i) + 0.25) * tStep + jitter * 0.45;
              vec3 p = dir * t;
              float hNorm = clamp((p.y - cloudBase) / (cloudTop - cloudBase), 0.0, 1.0);
              float shape = smoothstep(0.0, 0.26, hNorm) * (1.0 - smoothstep(0.55, 1.0, hNorm));
              vec2 uv = p.xz * 0.0019 + wind;
              float warp = fbm(uv * 0.65 - wind * 0.4);
              float n = fbm(uv + vec2(warp * 0.28, -warp * 0.22));
              float dens = smoothstep(coverage, coverage + 0.28, n) * shape;

              if (dens > 0.008) {
                // Cheap single-tap sunward self-shadowing sample for volumetric underbelly contrast
                vec2 sUv = uv + sDir.xz * 0.14;
                float sDens = smoothstep(coverage, coverage + 0.32, fbm(sUv));
                float lightEnergy = exp(-sDens * 2.2);
                float silver = cloudHG * exp(-dens * 1.6) * 1.4;
                vec3 sampleCol = mix(cAmbient * (0.68 + 0.32 * hNorm), cDirect, clamp(lightEnergy * (0.65 + 0.35 * hNorm) + silver * mix(0.6, 0.15, uIsNight), 0.0, 1.4));

                float alpha = 1.0 - exp(-dens * 1.15);
                cloudLight += sampleCol * alpha * transmittance;
                transmittance *= (1.0 - alpha);
                if (transmittance < 0.04) break;
              }
            }

            float horizonFade = smoothstep(0.025, 0.16, h) * (1.0 - smoothstep(0.75, 0.99, h) * 0.18);
            float cloudAmt = (1.0 - transmittance) * horizonFade * min(1.0, uCloudOpacity * 1.18);
            sky = sky * (1.0 - cloudAmt) + cloudLight * horizonFade * min(1.0, uCloudOpacity * 1.18);
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });

    const skyGeo = new THREE.SphereGeometry(1200, 40, 24);
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.name = 'SkyDome';
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.root.add(this.skyDome);
  }

  // Distant circular alpine mountain silhouette ring (128-seg craggy ridged peaks)
  _buildHorizonRing() {
    const radialSegs = 128;
    const radius = 780;
    const positions = new Float32Array((radialSegs + 1) * 2 * 3);
    const colors = new Float32Array((radialSegs + 1) * 2 * 3);
    const indices = [];

    for (let i = 0; i <= radialSegs; i++) {
      const a = (i / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const passGap = 0.42 + 0.58 * Math.pow(Math.abs(ca), 1.25);
      const r1 = 1.0 - Math.abs(Math.sin(a * 5.0 + 0.4));
      const r2 = 1.0 - Math.abs(Math.cos(a * 11.0 - 1.1));
      const r3 = 1.0 - Math.abs(Math.sin(a * 23.0 + 2.3));
      const jagged = r1 * r1 * 0.52 + r2 * r2 * 0.30 + r3 * r3 * 0.18;
      const peakH = 44 + passGap * (72 + jagged * 148);

      const topIdx = i * 2;
      const botIdx = topIdx + 1;
      positions[topIdx * 3] = ca * radius;
      positions[topIdx * 3 + 1] = peakH;
      positions[topIdx * 3 + 2] = sa * radius;

      positions[botIdx * 3] = ca * (radius - 28);
      positions[botIdx * 3 + 1] = -85;
      positions[botIdx * 3 + 2] = sa * (radius - 28);

      if (i < radialSegs) {
        const a0 = topIdx;
        const a1 = botIdx;
        const b0 = topIdx + 2;
        const b1 = botIdx + 2;
        indices.push(a0, a1, b0, b0, a1, b1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
      fog: true,
    });
    this._patchAerialPerspective(mat, 'horizon_aerial_v1');

    this.horizonRing = new THREE.Mesh(geo, mat);
    this.horizonRing.name = 'HorizonMountainRing';
    this.horizonRing.frustumCulled = false;
    this.root.add(this.horizonRing);
    this._updateHorizonColors(0);
  }

  _updateHorizonColors(distMeters) {
    const b = sampleBlendedBiome(distMeters, this.forcedBiomeId);
    const colAttr = this.horizonRing.geometry.attributes.color;
    const posAttr = this.horizonRing.geometry.attributes.position;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const y = posAttr.getY(i);
      if (y > 18) {
        // Rich dark stone/slate mountains with subtle frost ONLY on the very tallest peaks (never all white!)
        const snowMix = smoothstep(148 + b.snowShift * 0.6, 188 + b.snowShift * 0.6, y) * 0.72;
        const altShade = 0.72 + Math.min(0.42, (y - 18) / 220);
        colAttr.setXYZ(
          i,
          lerp(b.rock[0] * altShade, b.snow[0], snowMix),
          lerp(b.rock[1] * altShade, b.snow[1], snowMix),
          lerp(b.rock[2] * altShade * 1.05, b.snow[2], snowMix)
        );
      } else {
        colAttr.setXYZ(i, b.grass[0] * 0.78, b.grass[1] * 0.80, b.grass[2] * 0.82);
      }
    }
    colAttr.needsUpdate = true;
  }

  // Stage 9: Sun-direction & height-aware Aerial Perspective fog injection
  _patchAerialPerspective(mat, cacheKey) {
    const au = this._aerialUniforms;
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDirAP = au.uSunDir;
      shader.uniforms.uSunScatterAP = au.uSunScatter;
      shader.uniforms.uHazeColorAP = au.uHazeColor;
      shader.uniforms.uIsNightAP = au.uIsNight;
      shader.uniforms.uCarYAP = au.uCarY;
      shader.uniforms.uTunnelDarkAP = au.uTunnelDark;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vAPWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec4 apWp = vec4( transformed, 1.0 );
           #ifdef USE_INSTANCING
             apWp = instanceMatrix * apWp;
           #endif
           apWp = modelMatrix * apWp;
           vAPWorldPos = apWp.xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDirAP;
           uniform vec3 uSunScatterAP;
           uniform vec3 uHazeColorAP;
           uniform float uIsNightAP;
           uniform float uCarYAP;
           uniform float uTunnelDarkAP;
           varying vec3 vAPWorldPos;`
        )
        .replace(
          '#include <fog_fragment>',
          `#ifdef USE_FOG
             vec3 apRay = vAPWorldPos - cameraPosition;
             float apDist = length(apRay);
             vec3 apDir = apRay / max(apDist, 0.001);
             float apSunDot = max(dot(apDir, normalize(uSunDirAP)), 0.0);
             float altDrop = clamp((vAPWorldPos.y - uCarYAP) * 0.011, -0.5, 1.2);
             float heightAtten = exp(-max(0.0, altDrop) * 0.72);
             float densityScale = mix(heightAtten, 1.0, uTunnelDarkAP);
             float fogFactor = 1.0 - exp(-fogDensity * fogDensity * apDist * apDist * densityScale);
             vec3 baseHaze = mix(fogColor, uHazeColorAP, (1.0 - uIsNightAP) * (1.0 - uTunnelDarkAP) * 0.42);
             vec3 sunTint = mix(baseHaze, uSunScatterAP, pow(apSunDot, 4.0) * (1.0 - uIsNightAP) * (1.0 - uTunnelDarkAP) * 0.56);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, sunTint, clamp(fogFactor, 0.0, 1.0));
           #endif`
        );
    };
  }

  _buildMaterials() {
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.asphaltMap || null,
      roughnessMap: this.asphaltRough || null,
      bumpMap: this.asphaltBump || null,
      bumpScale: 0.02,
      normalMap: this.asphaltNormal || null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: this.asphaltRough ? 1.0 : 0.78,
      metalness: 0.08,
      envMapIntensity: 1.75,
      side: THREE.DoubleSide,
    });
    this._patchAerialPerspective(this.roadMat, 'road_aerial_v1');

    this.shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x9ca4ad,
      map: this.terrainDetailTex || null,
      normalMap: this.terrainNormalTex || null,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.90,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this._patchAerialPerspective(this.shoulderMat, 'shoulder_aerial_v1');

    this.railMat = new THREE.MeshStandardMaterial({
      color: this.railMap ? 0xffffff : 0xc6cdd6,
      map: this.railMap || null,
      roughnessMap: this.railRough || null,
      metalnessMap: this.railMetal || null,
      bumpMap: this.railBump || null,
      bumpScale: 0.03,
      normalMap: this.railNormal || null,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: this.railRough ? 1.0 : 0.34,
      metalness: this.railMetal ? 1.0 : 0.82,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    });
    this._patchAerialPerspective(this.railMat, 'rail_aerial_v1');

    this.postMat = new THREE.MeshStandardMaterial({
      color: 0x76808c,
      roughness: 0.48,
      metalness: 0.72,
    });

    this.reflectorAmberMat = new THREE.MeshStandardMaterial({
      color: 0xffaa22,
      emissive: 0xff9900,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.1,
    });

    this.reflectorWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf2f8ff,
      emissive: 0xdbeeff,
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.1,
    });

    this.lampPoleMat = new THREE.MeshStandardMaterial({
      color: 0x8d97a4,
      roughness: 0.42,
      metalness: 0.72,
    });

    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d0,
      emissive: 0xffbe63,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.05,
    });

    this.lampPoolMat = new THREE.MeshBasicMaterial({
      map: this._lampPoolTex,
      color: 0xffcb78,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Stage 3: Terrain PBR + Normal Map + GLSL World-Space Slope Blending + Aerial Perspective
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: this.terrainDetailTex || null,
      normalMap: this.terrainNormalTex || null,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.terrainRoughTex || null,
      roughness: this.terrainRoughTex ? 1.0 : 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const auTer = this._aerialUniforms;
    this.terrainMat.customProgramCacheKey = () => 'terrain_slope_aerial_v1';
    this.terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDirAP = auTer.uSunDir;
      shader.uniforms.uSunScatterAP = auTer.uSunScatter;
      shader.uniforms.uHazeColorAP = auTer.uHazeColor;
      shader.uniforms.uIsNightAP = auTer.uIsNight;
      shader.uniforms.uCarYAP = auTer.uCarY;
      shader.uniforms.uTunnelDarkAP = auTer.uTunnelDark;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vTerWorldPos;
           varying vec3 vTerWorldNorm;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec4 terWp = modelMatrix * vec4( transformed, 1.0 );
           vTerWorldPos = terWp.xyz;
           vTerWorldNorm = normalize( mat3( modelMatrix ) * objectNormal );`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDirAP;
           uniform vec3 uSunScatterAP;
           uniform vec3 uHazeColorAP;
           uniform float uIsNightAP;
           uniform float uCarYAP;
           uniform float uTunnelDarkAP;
           varying vec3 vTerWorldPos;
           varying vec3 vTerWorldNorm;

           float terHash(vec2 p) {
             return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
           }
           float terNoise(vec2 p) {
             vec2 i = floor(p);
             vec2 f = fract(p);
             f = f * f * (3.0 - 2.0 * f);
             return mix(
               mix(terHash(i), terHash(i + vec2(1.0, 0.0)), f.x),
               mix(terHash(i + vec2(0.0, 1.0)), terHash(i + vec2(1.0, 1.0)), f.x),
               f.y
             );
           }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // True world-space slope blending: flat grass -> scree -> stratified rock cliffs -> snow caps
           float slopeUp = clamp(abs(normalize(vTerWorldNorm).y), 0.0, 1.0);
           float nMacro = terNoise(vTerWorldPos.xz * 0.032);
           float nStrata = sin(vTerWorldPos.y * 0.58 + nMacro * 3.8) * 0.5 + 0.5;
           float rockMask = 1.0 - smoothstep(0.56, 0.84, slopeUp + (nMacro - 0.5) * 0.14);
           vec3 cliffCol = mix(vec3(0.14, 0.15, 0.17), vec3(0.32, 0.30, 0.28), nStrata * 0.7 + nMacro * 0.3);
           diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol, rockMask * 0.78);
           float highSnow = smoothstep(82.0, 138.0, vTerWorldPos.y - (1.0 - slopeUp) * 32.0 + nMacro * 18.0) * smoothstep(0.52, 0.78, slopeUp);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.96), highSnow * 0.72);`
        )
        .replace(
          '#include <fog_fragment>',
          `#ifdef USE_FOG
             vec3 apRay = vTerWorldPos - cameraPosition;
             float apDist = length(apRay);
             vec3 apDir = apRay / max(apDist, 0.001);
             float apSunDot = max(dot(apDir, normalize(uSunDirAP)), 0.0);
             float altDrop = clamp((vTerWorldPos.y - uCarYAP) * 0.011, -0.5, 1.2);
             float densityScale = mix(exp(-max(0.0, altDrop) * 0.72), 1.0, uTunnelDarkAP);
             float fogFactor = 1.0 - exp(-fogDensity * fogDensity * apDist * apDist * densityScale);
             vec3 baseHaze = mix(fogColor, uHazeColorAP, (1.0 - uIsNightAP) * (1.0 - uTunnelDarkAP) * 0.42);
             vec3 sunTint = mix(baseHaze, uSunScatterAP, pow(apSunDot, 4.0) * (1.0 - uIsNightAP) * (1.0 - uTunnelDarkAP) * 0.56);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, sunTint, clamp(fogFactor, 0.0, 1.0));
           #endif`
        );
    };

    // Stage 6: Lake / Ocean Water with Tangent-Space Normal Map + Real-Time Planar Reflection & Fresnel
    this.lakeMat = new THREE.MeshStandardMaterial({
      color: 0x0b6fa8,
      bumpMap: this.waterBumpTex || null,
      bumpScale: 0.14,
      normalMap: this.waterNormalTex || null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.08,
      metalness: 0.18,
      envMapIntensity: 1.45,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const wrU = this._waterReflUniforms;
    const auW = this._aerialUniforms;
    this.lakeMat.customProgramCacheKey = () => 'lake_planar_refl_v1';
    this.lakeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uReflTex = wrU.uReflTex;
      shader.uniforms.uReflMatrix = wrU.uReflMatrix;
      shader.uniforms.uReflStrength = wrU.uReflStrength;
      shader.uniforms.uWaterTime = wrU.uWaterTime;
      shader.uniforms.uWaterActive = wrU.uWaterActive;
      shader.uniforms.uSunDirAP = auW.uSunDir;
      shader.uniforms.uSunScatterAP = auW.uSunScatter;
      shader.uniforms.uHazeColorAP = auW.uHazeColor;
      shader.uniforms.uIsNightAP = auW.uIsNight;
      shader.uniforms.uCarYAP = auW.uCarY;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform mat4 uReflMatrix;
           varying vec4 vReflCoord;
           varying vec3 vWaterWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec4 wWp = modelMatrix * vec4( transformed, 1.0 );
           vWaterWorldPos = wWp.xyz;
           vReflCoord = uReflMatrix * wWp;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uReflTex;
           uniform float uReflStrength;
           uniform float uWaterTime;
           uniform float uWaterActive;
           uniform vec3 uSunDirAP;
           uniform vec3 uSunScatterAP;
           uniform vec3 uHazeColorAP;
           uniform float uIsNightAP;
           uniform float uCarYAP;
           varying vec4 vReflCoord;
           varying vec3 vWaterWorldPos;`
        )
        .replace(
          '#include <dithering_fragment>',
          `if (uWaterActive > 0.5 && vReflCoord.w > 0.0) {
             vec2 rUV = vReflCoord.xy / vReflCoord.w;
             float w1 = sin(vWaterWorldPos.x * 0.24 + uWaterTime * 1.4 + vWaterWorldPos.z * 0.14);
             float w2 = cos(vWaterWorldPos.z * 0.31 - uWaterTime * 1.9 + vWaterWorldPos.x * 0.12);
             rUV += vec2(w1 * 0.012, w2 * 0.008);
             rUV = clamp(rUV, 0.002, 0.998);
             vec3 reflCol = texture2D(uReflTex, rUV).rgb;
             vec3 viewVec = normalize(cameraPosition - vWaterWorldPos);
             float fresnel = 0.04 + 0.96 * pow(1.0 - max(viewVec.y, 0.0), 4.0);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, reflCol, clamp(fresnel * uReflStrength, 0.0, 0.88));
           }
           #include <dithering_fragment>`
        );
    };

    this.barkTex = createBarkTexture();
    this.pineBoughTex = createPineBoughTexture();
    this.leafClusterTex = createLeafClusterTexture();
    this.sakuraClusterTex = createSakuraClusterTexture();
    this.cypressSprigTex = createCypressSprigTexture();

    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.barkTex,
      roughness: 0.94,
      metalness: 0.0,
    });

    // IMPORTANT: vertexColors MUST be false so InstancedMesh.setColorAt multiplies cleanly!
    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.pineBoughTex,
      alphaTest: 0.34,
      vertexColors: false,
      roughness: 0.84,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.leafClusterTex,
      alphaTest: 0.38,
      vertexColors: false,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.sakuraBlossomMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.sakuraClusterTex,
      alphaTest: 0.36,
      vertexColors: false,
      roughness: 0.76,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.cypressLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.cypressSprigTex,
      alphaTest: 0.34,
      vertexColors: false,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: false,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });

    this.cloudMat = new THREE.MeshBasicMaterial({
      map: this._cloudTex || null,
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });

    this.gantrySteelMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.42,
      metalness: 0.74,
    });

    this.gantryFootingMat = new THREE.MeshStandardMaterial({
      color: 0x767d87,
      roughness: 0.9,
      metalness: 0.05,
    });

    this.gantryBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
  }

  _trackDisposable(res) {
    if (res) this._disposables.push(res);
    return res;
  }

  _clearDynamicWorld() {
    while (this.dynamicGroup.children.length > 0) {
      const child = this.dynamicGroup.children[0];
      this.dynamicGroup.remove(child);
      if (child.isInstancedMesh && typeof child.dispose === 'function') {
        child.dispose();
      }
    }
    for (const g of this._gantries) {
      if (g.signTex) g.signTex.dispose();
      if (g.signMat) g.signMat.dispose();
    }
    this._gantries = [];
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._disposables = [];
    this._lastSnapZ = null;
    this._lastBiomeKey = '';
  }

  _createStripMesh(rows, cols, mat, name, receiveShadow = false) {
    const vertCount = (rows + 1) * (cols + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint32Array(rows * cols * 6);

    let ptr = 0;
    const stride = cols + 1;
    // Winding (a, c, b, b, c, d) yields +Y upward normals when x increases with col & z increases with row
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = (i + 1) * stride + j;
        const d = c + 1;
        indices[ptr++] = a;
        indices[ptr++] = c;
        indices[ptr++] = b;
        indices[ptr++] = b;
        indices[ptr++] = c;
        indices[ptr++] = d;
      }
    }

    const geo = this._trackDisposable(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = receiveShadow;
    this.dynamicGroup.add(mesh);
    return mesh;
  }

  _buildDynamicWorld(quality) {
    this._clearDynamicWorld();
    this.quality = quality;

    const segCount = Math.max(24, quality.segCount || 64);
    const segLen = Math.max(6, quality.segLen || 10);
    const terrainCols = Math.max(8, quality.terrainCols || 14);
    const behindSegs = Math.max(7, Math.floor(segCount * 0.16));
    const aheadSegs = segCount - behindSegs;

    this.segCount = segCount;
    this.segLen = segLen;
    this.terrainCols = terrainCols;
    this.behindDist = behindSegs * segLen;
    this.aheadDist = aheadSegs * segLen;
    this.totalSpan = segCount * segLen;

    // 1. Highway corridor strips
    this.roadMesh = this._createStripMesh(segCount, 1, this.roadMat, 'RoadStrip', true);
    this.shoulderL = this._createStripMesh(segCount, 3, this.shoulderMat, 'ShoulderLeft', true);
    this.shoulderR = this._createStripMesh(segCount, 3, this.shoulderMat, 'ShoulderRight', true);
    this.railL = this._createStripMesh(segCount, 3, this.railMat, 'GuardrailLeft', false);
    this.railR = this._createStripMesh(segCount, 3, this.railMat, 'GuardrailRight', false);

    // 2. Seamless biome vertex-colored alpine terrains
    this.terrainL = this._createStripMesh(segCount, terrainCols, this.terrainMat, 'TerrainLeft', true);
    this.terrainR = this._createStripMesh(segCount, terrainCols, this.terrainMat, 'TerrainRight', true);
    const colorCount = (segCount + 1) * (terrainCols + 1) * 3;
    this.terrainL.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colorCount), 3));
    this.terrainR.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colorCount), 3));

    // 3. Curved alpine valley & causeway water strip (both sides: -88..+88)
    this.lakeMesh = this._createStripMesh(segCount, 4, this.lakeMat, 'AlpineLakeStrip', false);

    // 4. Instanced guardrail posts & cat-eye reflectors
    const postPairs = Math.max(12, Math.floor((quality.postCount || 72) * 0.5));
    this.postPairs = postPairs;
    this.postCount = postPairs * 2;
    this.postSpacing = this.totalSpan / postPairs;

    const postGeo = this._trackDisposable(new THREE.BoxGeometry(0.11, 0.96, 0.11));
    this.postsMesh = new THREE.InstancedMesh(postGeo, this.postMat, this.postCount);
    this.postsMesh.name = 'GuardrailPosts';
    this.postsMesh.frustumCulled = false;
    this.dynamicGroup.add(this.postsMesh);

    const refGeo = this._trackDisposable(new THREE.BoxGeometry(0.06, 0.13, 0.22));
    this.reflectorL = new THREE.InstancedMesh(refGeo, this.reflectorAmberMat, postPairs);
    this.reflectorL.name = 'ReflectorsLeft';
    this.reflectorL.frustumCulled = false;
    this.dynamicGroup.add(this.reflectorL);

    this.reflectorR = new THREE.InstancedMesh(refGeo, this.reflectorWhiteMat, postPairs);
    this.reflectorR.name = 'ReflectorsRight';
    this.reflectorR.frustumCulled = false;
    this.dynamicGroup.add(this.reflectorR);

    // Stage 4: GPU-Instanced yellow-black chevron curve warning signs on sharp bends
    const chevCanvas = document.createElement('canvas');
    chevCanvas.width = 128;
    chevCanvas.height = 128;
    const cCtx = chevCanvas.getContext('2d');
    cCtx.fillStyle = '#181a1f';
    cCtx.fillRect(0, 0, 128, 128);
    cCtx.strokeStyle = '#facc15';
    cCtx.lineWidth = 24;
    cCtx.lineCap = 'square';
    cCtx.beginPath();
    cCtx.moveTo(42, 18);
    cCtx.lineTo(94, 64);
    cCtx.lineTo(42, 110);
    cCtx.stroke();
    cCtx.strokeStyle = '#eab308';
    cCtx.lineWidth = 5;
    cCtx.strokeRect(3, 3, 122, 122);
    const chevTex = new THREE.CanvasTexture(chevCanvas);
    chevTex.colorSpace = THREE.SRGBColorSpace;
    const chevGeo = this._trackDisposable(new THREE.BoxGeometry(0.95, 0.95, 0.08));
    const chevMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        map: chevTex,
        emissive: 0xd99b00,
        emissiveMap: chevTex,
        emissiveIntensity: 0.65,
        roughness: 0.35,
        metalness: 0.25,
      })
    );
    this.chevronSpacing = 18;
    this.chevronCount = Math.ceil(this.totalSpan / this.chevronSpacing) + 2;
    this.chevronMesh = new THREE.InstancedMesh(chevGeo, chevMat, this.chevronCount);
    this.chevronMesh.name = 'CurveChevronSigns';
    this.chevronMesh.frustumCulled = false;
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < this.chevronCount; i++) {
      this.chevronMesh.setMatrixAt(i, _mat4);
    }
    this.chevronMesh.instanceMatrix.needsUpdate = true;
    this.dynamicGroup.add(this.chevronMesh);
    this._chevronSlots = new Array(this.chevronCount).fill(null);
    this._chevronMat = chevMat;

    this._postSlots = new Array(postPairs).fill(null);

    // 5. Curved alpine street lamps + warm road light pools
    this.lampCount = Math.max(8, quality.lampCount || 24);
    this.lampSpacing = this.totalSpan / this.lampCount;

    const poleGeo = this._trackDisposable(new THREE.CylinderGeometry(0.065, 0.125, 6.4, 7));
    poleGeo.translate(0, 3.2, 0);
    const armGeo = this._trackDisposable(createLampArmGeometry());
    const bulbGeo = this._trackDisposable(new THREE.BoxGeometry(0.68, 0.13, 0.34));
    bulbGeo.translate(2.15, 7.62, 0);
    const poolGeo = this._trackDisposable(new THREE.PlaneGeometry(11.5, 14.0));
    poolGeo.rotateX(-Math.PI * 0.5);

    this.lampPoles = new THREE.InstancedMesh(poleGeo, this.lampPoleMat, this.lampCount);
    this.lampArms = new THREE.InstancedMesh(armGeo, this.lampPoleMat, this.lampCount);
    this.lampBulbs = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, this.lampCount);
    this.lampPools = new THREE.InstancedMesh(poolGeo, this.lampPoolMat, this.lampCount);
    this.lampPoles.frustumCulled = false;
    this.lampArms.frustumCulled = false;
    this.lampBulbs.frustumCulled = false;
    this.lampPools.frustumCulled = false;
    this.lampPools.renderOrder = 2;

    this.dynamicGroup.add(this.lampPoles, this.lampArms, this.lampBulbs, this.lampPools);
    this._lampSlots = new Array(this.lampCount).fill(null);

    // 6. Lush SpeedTree-style alpha-cutout leafy conifer pines (bark trunk + radiating pine bough cards!)
    this.pineCount = Math.max(40, quality.pineCount || 190);
    this.pineSpacing = this.totalSpan / this.pineCount;

    const trunkGeo = this._trackDisposable(new THREE.CylinderGeometry(0.10, 0.34, 8.2, 7));
    trunkGeo.translate(0, 4.1, 0);
    const pineCanopyGeo = this._trackDisposable(buildAlphaPineCanopyGeo());
    const dummyEmptyGeo = this._trackDisposable(new THREE.BufferGeometry());

    this.pineTrunks = new THREE.InstancedMesh(trunkGeo, this.trunkMat, this.pineCount);
    this.pineTier1 = new THREE.InstancedMesh(pineCanopyGeo, this.foliageMat, this.pineCount);
    this.pineTier2 = new THREE.InstancedMesh(dummyEmptyGeo, this.foliageMat, 1);
    this.pineTier3 = new THREE.InstancedMesh(dummyEmptyGeo, this.foliageMat, 1);

    for (const m of [this.pineTrunks, this.pineTier1]) {
      m.frustumCulled = false;
      m.castShadow = Boolean(quality.shadows);
      m.receiveShadow = false;
      this.dynamicGroup.add(m);
    }
    this.pineTrunks.castShadow = false;
    this.pineTier2.visible = false;
    this.pineTier3.visible = false;

    // Seed instanceColor buffers immediately
    _tmpColor.setHex(0x285e38);
    for (let i = 0; i < this.pineCount; i++) {
      this.pineTier1.setColorAt(i, _tmpColor);
    }
    this._pineSlots = new Array(this.pineCount).fill(null);

    // 6b. Branching Broadleaf Trees (Oak/Maple leaf cards + separate 5-petal Sakura blossom cards!)
    const sTrunkMain = new THREE.CylinderGeometry(0.18, 0.42, 4.4, 7);
    sTrunkMain.translate(0, 2.2, 0);
    const sBranchSpecs = [
      { rx: 0.2, rz: 0.68, x: -0.95, y: 4.1, z: 0.25, len: 2.8 },
      { rx: -0.18, rz: -0.64, x: 0.92, y: 4.0, z: -0.22, len: 2.7 },
      { rx: 0.62, rz: 0.14, x: 0.12, y: 4.25, z: 0.9, len: 2.5 },
      { rx: -0.58, rz: -0.18, x: -0.2, y: 4.2, z: -0.85, len: 2.45 },
    ];
    const sBranches = sBranchSpecs.map((b) => {
      const g = new THREE.CylinderGeometry(0.06, 0.16, b.len, 6);
      g.rotateX(b.rx);
      g.rotateZ(b.rz);
      g.translate(b.x, b.y, b.z);
      return g;
    });
    const sakuraTrunkGeo = this._trackDisposable(mergeGeometries([sTrunkMain, ...sBranches]));
    const leafyCrownGeo = this._trackDisposable(buildLeafyCrownCardsGeo());

    this.sakuraTrunks = new THREE.InstancedMesh(sakuraTrunkGeo, this.trunkMat, this.pineCount);
    this.sakuraCrowns = new THREE.InstancedMesh(leafyCrownGeo, this.leafMat, this.pineCount);
    this.blossomCrowns = new THREE.InstancedMesh(leafyCrownGeo, this.sakuraBlossomMat, this.pineCount);
    for (const m of [this.sakuraTrunks, this.sakuraCrowns, this.blossomCrowns]) {
      m.frustumCulled = false;
      m.castShadow = Boolean(quality.shadows);
      this.dynamicGroup.add(m);
    }
    this.sakuraTrunks.castShadow = false;

    // 6c. Red Canyon Saguaro desert cacti (tall vertical trunk + 2 curved side arms)
    const cTrunk = new THREE.CylinderGeometry(0.32, 0.38, 6.2, 8);
    cTrunk.translate(0, 3.1, 0);
    const cCap = new THREE.SphereGeometry(0.32, 8, 6);
    cCap.translate(0, 6.2, 0);
    const cArmLHoriz = new THREE.CylinderGeometry(0.2, 0.22, 1.35, 7);
    cArmLHoriz.rotateZ(Math.PI / 2);
    cArmLHoriz.translate(-0.75, 3.25, 0);
    const cArmLVert = new THREE.CylinderGeometry(0.2, 0.22, 2.0, 7);
    cArmLVert.translate(-1.35, 4.2, 0);
    const cArmLCap = new THREE.SphereGeometry(0.2, 7, 5);
    cArmLCap.translate(-1.35, 5.2, 0);
    const cArmRHoriz = new THREE.CylinderGeometry(0.19, 0.21, 1.25, 7);
    cArmRHoriz.rotateZ(Math.PI / 2);
    cArmRHoriz.translate(0.7, 2.55, 0);
    const cArmRVert = new THREE.CylinderGeometry(0.19, 0.21, 1.85, 7);
    cArmRVert.translate(1.25, 3.45, 0);
    const cArmRCap = new THREE.SphereGeometry(0.19, 7, 5);
    cArmRCap.translate(1.25, 4.35, 0);
    const cactusGeo = this._trackDisposable(
      mergeGeometries([cTrunk, cCap, cArmLHoriz, cArmLVert, cArmLCap, cArmRHoriz, cArmRVert, cArmRCap])
    );
    const cactusMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
      })
    );
    this.cactiMesh = new THREE.InstancedMesh(cactusGeo, cactusMat, this.pineCount);
    this.cactiMesh.frustumCulled = false;
    this.cactiMesh.castShadow = Boolean(quality.shadows);
    this.cactiMesh.visible = false;
    this.dynamicGroup.add(this.cactiMesh);

    _tmpColor.setHex(0xf4a8c0);
    for (let i = 0; i < this.pineCount; i++) {
      this.sakuraCrowns.setColorAt(i, _tmpColor);
      this.cactiMesh.setColorAt(i, _tmpColor);
    }

    // 6d. Tall slender Cypress trees (alpha-cutout feathered leaf cards!)
    const cyTrunk = new THREE.CylinderGeometry(0.10, 0.24, 8.2, 6);
    cyTrunk.translate(0, 4.1, 0);
    const cypressTrunkGeo = this._trackDisposable(cyTrunk);
    const cypressCrownGeo = this._trackDisposable(buildCypressCardsGeo());
    this.cypressTrunks = new THREE.InstancedMesh(cypressTrunkGeo, this.trunkMat, this.pineCount);
    this.cypressCrowns = new THREE.InstancedMesh(cypressCrownGeo, this.cypressLeafMat, this.pineCount);
    this.cypressTrunks.frustumCulled = false;
    this.cypressCrowns.frustumCulled = false;
    this.cypressCrowns.castShadow = Boolean(quality.shadows);
    this.dynamicGroup.add(this.cypressTrunks, this.cypressCrowns);

    // 6e. Glacial crystalline Ice Spires (Glacier Summit)
    const spireMain = new THREE.ConeGeometry(1.55, 8.8, 5);
    spireMain.translate(0, 4.2, 0);
    const spireSide = new THREE.ConeGeometry(0.95, 5.4, 5);
    spireSide.rotateZ(0.28);
    spireSide.translate(1.15, 2.5, 0.4);
    const spireGeo = this._trackDisposable(mergeGeometries([spireMain, spireSide]));
    const spireMat = this._trackDisposable(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.22,
        metalness: 0.15,
        clearcoat: 0.9,
        clearcoatRoughness: 0.15,
        flatShading: true,
      })
    );
    this.iceSpires = new THREE.InstancedMesh(spireGeo, spireMat, this.pineCount);
    this.iceSpires.frustumCulled = false;
    this.dynamicGroup.add(this.iceSpires);

    // 6f. Layered Desert Mesa Sandstone Buttes (Red Canyon)
    const mesaBase = new THREE.CylinderGeometry(2.6, 3.8, 2.2, 7);
    mesaBase.translate(0, 1.0, 0);
    const mesaMid = new THREE.CylinderGeometry(1.85, 2.4, 2.4, 7);
    mesaMid.translate(0.15, 3.2, -0.1);
    const mesaTop = new THREE.CylinderGeometry(1.5, 1.75, 1.0, 7);
    mesaTop.translate(0.1, 4.8, -0.05);
    const mesaGeo = this._trackDisposable(mergeGeometries([mesaBase, mesaMid, mesaTop]));
    const mesaMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true })
    );
    this.mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, this.pineCount);
    this.mesas.frustumCulled = false;
    this.dynamicGroup.add(this.mesas);

    _tmpColor.setHex(0xffffff);
    for (let i = 0; i < this.pineCount; i++) {
      this.blossomCrowns.setColorAt(i, _tmpColor);
      this.cypressCrowns.setColorAt(i, _tmpColor);
      this.iceSpires.setColorAt(i, _tmpColor);
      this.mesas.setColorAt(i, _tmpColor);
    }

    // 7. Faceted alpine boulders
    this.boulderCount = Math.max(12, quality.boulderCount || 48);
    this.boulderSpacing = this.totalSpan / this.boulderCount;

    const boulderGeo = this._trackDisposable(createBoulderGeometry());
    this.bouldersMesh = new THREE.InstancedMesh(boulderGeo, this.boulderMat, this.boulderCount);
    this.bouldersMesh.name = 'AlpineBoulders';
    this.bouldersMesh.frustumCulled = false;
    this.bouldersMesh.receiveShadow = true;
    this.dynamicGroup.add(this.bouldersMesh);
    _tmpColor.setHex(0x6e737b);
    for (let i = 0; i < this.boulderCount; i++) {
      this.bouldersMesh.setColorAt(i, _tmpColor);
    }
    this._boulderSlots = new Array(this.boulderCount).fill(null);

    // 8. Volumetric-feel drifting billowing alpine cloud billboards
    this.cloudCount = Math.max(6, quality.cloudCount || 16);
    const cloudGeo = this._trackDisposable(new THREE.PlaneGeometry(175, 86));
    this.cloudsMesh = new THREE.InstancedMesh(cloudGeo, this.cloudMat, this.cloudCount);
    this.cloudsMesh.name = 'DriftingClouds';
    this.cloudsMesh.frustumCulled = false;
    this.cloudsMesh.renderOrder = -2;
    this.dynamicGroup.add(this.cloudsMesh);

    this._cloudSeeds = [];
    for (let i = 0; i < this.cloudCount; i++) {
      this._cloudSeeds.push({
        ox: (hash1(i, 101) - 0.5) * 860,
        oz: (hash1(i, 102) - 0.5) * 880,
        oy: 92 + hash1(i, 103) * 82,
        sx: 0.78 + hash1(i, 104) * 1.15,
        sy: 0.78 + hash1(i, 105) * 0.65,
        drift: 2.0 + hash1(i, 107) * 4.2,
      });
    }

    // 9. Two recycled sleek steel truss overhead gantries spaced every 450m
    this._buildGantries();

    // 10. Tall Concrete Viaduct Piers + Crosshead Cap Beams (#1 Lake Causeway & #4 Cliffside Drop)
    this.pierSpacing = 32;
    this.pierPairs = Math.ceil(this.totalSpan / this.pierSpacing) + 2;
    this.pierCount = this.pierPairs * 2;
    const pierGeo = this._trackDisposable(new THREE.CylinderGeometry(0.85, 1.15, 36.0, 8));
    const pierMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0x8b929b, roughness: 0.90, metalness: 0.05 })
    );
    this.pierMesh = new THREE.InstancedMesh(pierGeo, pierMat, this.pierCount);
    this.pierMesh.name = 'BridgePiers';
    this.pierMesh.frustumCulled = false;
    this.pierMesh.castShadow = Boolean(quality.shadows);
    this.pierMesh.receiveShadow = true;
    this.dynamicGroup.add(this.pierMesh);

    const capGeo = this._trackDisposable(new THREE.BoxGeometry(17.4, 1.35, 2.3));
    this.pierCapMesh = new THREE.InstancedMesh(capGeo, pierMat, this.pierPairs);
    this.pierCapMesh.name = 'BridgePierCaps';
    this.pierCapMesh.frustumCulled = false;
    this.pierCapMesh.receiveShadow = true;
    this.dynamicGroup.add(this.pierCapMesh);
    this._pierSlots = new Array(this.pierPairs).fill(null);

    // 11. Mountain Tunnel (#2 hasTunnel): elliptical horseshoe bore + portal headwalls + mountain roof + lights
    this.tunnelSpacing = 12;
    this.tunnelCount = Math.ceil(this.totalSpan / this.tunnelSpacing) + 2;
    const tunnelShellGeo = this._trackDisposable(
      new THREE.CylinderGeometry(10.2, 10.2, 12.0, 16, 1, true, 0, Math.PI)
    );
    // Rotate so arch spans -X..+X over highway, rises in +Y (elliptical horseshoe 0.78 height ratio), extrudes along Z
    tunnelShellGeo.rotateX(Math.PI * 0.5);
    tunnelShellGeo.rotateZ(Math.PI * 0.5);
    tunnelShellGeo.scale(1.0, 0.78, 1.0);
    const tunnelShellMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x1a1c22,
        emissive: 0x261a10, // Warm subtle reflected glow from sodium ceiling lights visible from OUTSIDE portal!
        emissiveIntensity: 0.65,
        roughness: 0.92,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    this.tunnelShells = new THREE.InstancedMesh(tunnelShellGeo, tunnelShellMat, this.tunnelCount);
    this.tunnelShells.name = 'TunnelShells';
    this.tunnelShells.frustumCulled = false;
    this.tunnelShells.receiveShadow = true;
    this.dynamicGroup.add(this.tunnelShells);

    // True hollow rock overburden arch extruded over tunnel exterior so portal mouth stays 100% OPEN!
    const overShape = new THREE.Shape();
    overShape.moveTo(-36, -4);
    overShape.lineTo(-32, 16);
    overShape.quadraticCurveTo(-18, 30, 0, 29);
    overShape.quadraticCurveTo(18, 30, 32, 16);
    overShape.lineTo(36, -4);
    overShape.lineTo(10.1, -4);
    overShape.lineTo(10.1, 0);
    overShape.absellipse(0, 0, 10.1, 7.9, 0, Math.PI, false, 0);
    overShape.lineTo(-10.1, -4);
    overShape.closePath();
    const overGeo = this._trackDisposable(
      new THREE.ExtrudeGeometry(overShape, { depth: 12.0, bevelEnabled: false, curveSegments: 14 })
    );
    overGeo.translate(0, 0, -6.0);
    const overPos = overGeo.attributes.position;
    for (let i = 0; i < overPos.count; i++) {
      const vx = overPos.getX(i);
      const vy = overPos.getY(i);
      if (Math.hypot(vx, vy) > 13.5 && vy > 2.0) {
        overPos.setY(i, vy + Math.sin(vx * 0.16) * 2.8 + Math.cos(vx * 0.34) * 1.4);
        overPos.setX(i, vx + Math.sin(vy * 0.25) * 1.6);
      }
    }
    overGeo.computeVertexNormals();
    const overMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0x5c616a,
        map: this.terrainDetailTex || null,
        bumpMap: this.terrainDetailTex || null,
        bumpScale: 0.6,
        roughness: 0.94,
        metalness: 0.02,
        flatShading: false,
      })
    );
    this.tunnelOverburden = new THREE.InstancedMesh(overGeo, overMat, this.tunnelCount);
    this.tunnelOverburden.name = 'TunnelMountainRoof';
    this.tunnelOverburden.frustumCulled = false;
    this.tunnelOverburden.castShadow = Boolean(quality.shadows);
    this.tunnelOverburden.receiveShadow = true;
    this.dynamicGroup.add(this.tunnelOverburden);

    // Concrete tunnel portals with flaring wing walls (2 per tunnel chunk)
    const pTop = new THREE.BoxGeometry(28.0, 4.6, 2.2);
    pTop.translate(0, 9.6, 0);
    const pL = new THREE.BoxGeometry(4.2, 11.8, 2.6);
    pL.translate(-11.9, 5.4, 0);
    const pR = new THREE.BoxGeometry(4.2, 11.8, 2.6);
    pR.translate(11.9, 5.4, 0);
    const wL = new THREE.BoxGeometry(1.6, 8.2, 10.0);
    wL.rotateY(0.32);
    wL.translate(-15.0, 3.6, 4.6);
    const wR = new THREE.BoxGeometry(1.6, 8.2, 10.0);
    wR.rotateY(-0.32);
    wR.translate(15.0, 3.6, 4.6);
    const portalGeo = this._trackDisposable(mergeGeometries([pTop, pL, pR, wL, wR]));
    const portalMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.86, metalness: 0.05 })
    );
    this.tunnelPortalCount = 8;
    this.tunnelPortals = new THREE.InstancedMesh(portalGeo, portalMat, this.tunnelPortalCount);
    this.tunnelPortals.name = 'TunnelPortals';
    this.tunnelPortals.frustumCulled = false;
    this.tunnelPortals.castShadow = Boolean(quality.shadows);
    this.tunnelPortals.receiveShadow = true;
    this.dynamicGroup.add(this.tunnelPortals);
    this._tunnelPortalSlots = new Array(this.tunnelPortalCount).fill(null);

    // Dark fog-colored end-cap placed at far edge of rendered tunnel ribbon ONLY when real exit is still far (> ~400m)
    // Completely prevents skyDome (fog: false) from shining a fake blue exit semicircle mid-tunnel!
    const plugGeo = this._trackDisposable(new THREE.PlaneGeometry(46, 30));
    this.tunnelDarkPlugMat = this._trackDisposable(
      new THREE.MeshBasicMaterial({ color: 0x05070c, fog: false, side: THREE.DoubleSide })
    );
    this.tunnelDarkPlug = new THREE.Mesh(plugGeo, this.tunnelDarkPlugMat);
    this.tunnelDarkPlug.name = 'TunnelDarkPlug';
    this.tunnelDarkPlug.frustumCulled = false;
    this.tunnelDarkPlug.visible = false;
    this.dynamicGroup.add(this.tunnelDarkPlug);

    const tunnelLightGeo = this._trackDisposable(new THREE.BoxGeometry(2.2, 0.16, 4.2));
    const tunnelLightMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xfff4de,
        emissive: 0xffb347,
        emissiveIntensity: 5.2,
        roughness: 0.15,
        fog: true, // Softly fade distant runway lights into dark depth so clipped ribbon end NEVER shows!
      })
    );
    this.tunnelLights = new THREE.InstancedMesh(tunnelLightGeo, tunnelLightMat, this.tunnelCount);
    this.tunnelLights.name = 'TunnelLights';
    this.tunnelLights.frustumCulled = false;
    this.dynamicGroup.add(this.tunnelLights);
    this._tunnelSlots = new Array(this.tunnelCount).fill(null);

    // Stratified jagged sheer rock cliff buttresses framing deep_gorge & cliffside_drop (textured + flared base!)
    this.cliffSpacing = 18;
    this.cliffPairs = Math.ceil(this.totalSpan / this.cliffSpacing) + 4;
    const cliffGeo = this._trackDisposable(new THREE.CylinderGeometry(6.8, 16.5, 58, 9, 6));
    cliffGeo.scale(1.0, 1.0, 1.55);
    const cliffPos = cliffGeo.attributes.position;
    for (let i = 0; i < cliffPos.count; i++) {
      const vx = cliffPos.getX(i);
      const vy = cliffPos.getY(i);
      const vz = cliffPos.getZ(i);
      const strata =
        Math.sin(vy * 0.34 + vx * 0.24) * 2.2 +
        Math.cos(vz * 0.28 + vy * 0.21) * 1.8 +
        Math.sin(vy * 0.72 + vz * 0.45) * 0.85;
      cliffPos.setX(i, vx + strata * 0.85);
      cliffPos.setZ(i, vz + Math.sin(vy * 0.27 + vx * 0.33) * 1.35);
    }
    cliffGeo.computeVertexNormals();
    const cliffMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.terrainDetailTex || null,
        bumpMap: this.terrainDetailTex || null,
        bumpScale: 0.75,
        roughness: 0.94,
        metalness: 0.02,
        flatShading: false,
      })
    );
    this.cliffWalls = new THREE.InstancedMesh(cliffGeo, cliffMat, this.cliffPairs * 2);
    this.cliffWalls.name = 'SheerCliffWalls';
    this.cliffWalls.castShadow = Boolean(quality.shadows);
    this.cliffWalls.receiveShadow = true;
    this.cliffWalls.frustumCulled = false;
    this.dynamicGroup.add(this.cliffWalls);
    this._cliffSlots = new Array(this.cliffPairs).fill(null);

    // 12. Monumental 210m Curved Steel Arch Bridge (#5 hasArch) — ZERO road protrusion!
    this.archCount = 6;
    const archSpanHalf = ARCH_SPAN_HALF; // 105m -> 210m total span!
    const archLat = GUARDRAIL_X + 1.45;  // ±10.4m cleanly outside shoulder
    const archHeight = 42.0;             // f/L = 42/210 = 1:5.0 elegant arch proportion
    const archSegs = 32;
    // EXACT mathematical match to ARCH_CAMBER_AMP road curve + safe -0.55m clearance so bridge NEVER pokes through road!
    const deckCamberDrop = (u) => ARCH_CAMBER_AMP * Math.pow(Math.sin(Math.PI * u * (ARCH_SPAN_HALF / CHUNK_LEN)), 2);
    const archParts = [];
    const whiteParts = [];
    const concreteParts = [];
    for (const side of [-1, 1]) {
      const rx = side * archLat;
      for (let s = 0; s < archSegs; s++) {
        const u0 = (s / archSegs) * 2 - 1;
        const u1 = ((s + 1) / archSegs) * 2 - 1;
        const z0 = u0 * archSpanHalf;
        const z1 = u1 * archSpanHalf;
        const d0 = deckCamberDrop(u0);
        const d1 = deckCamberDrop(u1);
        const dz = z1 - z0;

        // Curved longitudinal steel tie-girder strictly BELOW road surface (top <= -0.55m!)
        const ty0 = -1.45 - d0;
        const ty1 = -1.45 - d1;
        const tdy = ty1 - ty0;
        const tie = new THREE.BoxGeometry(0.95, 1.80, Math.hypot(dz, tdy) + 0.15);
        tie.rotateX(-Math.atan2(tdy, dz));
        tie.translate(rx, (ty0 + ty1) * 0.5, (z0 + z1) * 0.5);
        archParts.push(tie);

        // Sweeping parabolic crimson arch rib
        const y0 = archHeight * (1 - u0 * u0) - d0;
        const y1 = archHeight * (1 - u1 * u1) - d1;
        const dy = y1 - y0;
        const segLen = Math.hypot(dz, dy);
        const rib = new THREE.BoxGeometry(1.05, 1.45, segLen + 0.3);
        rib.rotateX(-Math.atan2(dy, dz));
        rib.translate(rx, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        archParts.push(rib);

        // Vertical steel hangers every ~13m
        if (s > 0 && s < archSegs && s % 2 === 0 && y0 + d0 > 3.5) {
          const hLen = y0 - (-0.65 - d0);
          const hanger = new THREE.CylinderGeometry(0.22, 0.22, hLen, 6);
          hanger.translate(rx, (-0.65 - d0) + hLen * 0.5, z0);
          whiteParts.push(hanger);
        }
      }
    }
    // Overhead cross-bracing struts + X-bracing diagonals (≥8m clear headroom!)
    const braceUs = [-0.72, -0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54, 0.72];
    for (let bi = 0; bi < braceUs.length; bi++) {
      const u = braceUs[bi];
      const bz = u * archSpanHalf;
      const by = archHeight * (1 - u * u) - deckCamberDrop(u);
      const strut = new THREE.BoxGeometry(archLat * 2 + 0.6, 0.7, 0.7);
      strut.translate(0, by, bz);
      whiteParts.push(strut);
      if (bi < braceUs.length - 1) {
        const uN = braceUs[bi + 1];
        const nz = uN * archSpanHalf;
        const ny = archHeight * (1 - uN * uN) - deckCamberDrop(uN);
        const dLen = Math.hypot(archLat * 2, ny - by, nz - bz);
        for (const xs of [-1, 1]) {
          const diag = new THREE.BoxGeometry(0.30, 0.30, dLen);
          diag.rotateY(xs * Math.atan2(archLat * 2, nz - bz));
          diag.rotateX(-Math.atan2(ny - by, Math.hypot(archLat * 2, nz - bz)));
          diag.translate(0, (by + ny) * 0.5, (bz + nz) * 0.5);
          whiteParts.push(diag);
        }
      }
    }
    // Concrete thrust-block abutments strictly BELOW road deck (top <= -0.65m - drop, ZERO road protrusion!)
    for (const end of [-1, 1]) {
      const abut = new THREE.BoxGeometry(28.0, 38.0, 18.0);
      abut.translate(0, -19.65 - deckCamberDrop(1.0), end * (archSpanHalf + 6.5));
      concreteParts.push(abut);
    }
    const colorizeGeo = (geo, hex) => {
      const c = new THREE.Color(hex);
      const count = geo.attributes.position.count;
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return geo;
    };
    const allArchGeos = [
      ...archParts.map((g) => colorizeGeo(g, 0xb8242e)),
      ...whiteParts.map((g) => colorizeGeo(g, 0xedf0f5)),
      ...concreteParts.map((g) => colorizeGeo(g, 0x868d96)),
    ];
    const archGeo = this._trackDisposable(mergeGeometries(allArchGeos));
    const archMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.52,
      })
    );
    this.archBridges = new THREE.InstancedMesh(archGeo, archMat, this.archCount);
    this.archBridges.name = 'SteelArchBridges';
    this.archBridges.frustumCulled = false;
    this.archBridges.castShadow = Boolean(quality.shadows);
    this.archBridges.receiveShadow = true;
    this.dynamicGroup.add(this.archBridges);
    this._archSlots = new Array(this.archCount).fill(null);

    // 13. Monumental Wind Farm Ridge (#6 hasWindFarm): 50m tapered tower + concrete pad + 24m airfoil blades
    this.windSpacing = 128;
    this.windCount = Math.ceil(this.totalSpan / this.windSpacing) + 4;
    const wPad = new THREE.CylinderGeometry(2.8, 3.6, 8.0, 10);
    wPad.translate(0, -3.5, 0);
    const wTower = new THREE.CylinderGeometry(0.85, 1.65, 50.0, 12);
    wTower.translate(0, 25.0, 0);
    const wNacelle = new THREE.BoxGeometry(2.2, 2.5, 5.6);
    wNacelle.translate(0, 50.3, -0.5);
    const windTowerGeo = this._trackDisposable(mergeGeometries([wPad, wTower, wNacelle]));
    const windMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.40, metalness: 0.14 })
    );
    this.windTowers = new THREE.InstancedMesh(windTowerGeo, windMat, this.windCount);
    this.windTowers.name = 'WindTowers';
    this.windTowers.frustumCulled = false;
    this.windTowers.castShadow = Boolean(quality.shadows);
    this.dynamicGroup.add(this.windTowers);

    const wNose = new THREE.ConeGeometry(1.1, 2.8, 8);
    wNose.rotateX(Math.PI * 0.5);
    wNose.translate(0, 0, 1.0);
    const wBlades = [wNose];
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.CylinderGeometry(0.14, 0.92, 24.0, 6);
      blade.scale(1, 1, 0.24);
      blade.translate(0, 12.0, 0);
      blade.rotateZ((b * Math.PI * 2) / 3);
      wBlades.push(blade);
    }
    const windRotorGeo = this._trackDisposable(mergeGeometries(wBlades));
    this.windRotors = new THREE.InstancedMesh(windRotorGeo, windMat, this.windCount);
    this.windRotors.name = 'WindRotors';
    this.windRotors.frustumCulled = false;
    this.windRotors.castShadow = Boolean(quality.shadows);
    this.dynamicGroup.add(this.windRotors);
    this._windSlots = new Array(this.windCount).fill(null);
    this._windTransforms = new Array(this.windCount).fill(null);

    // 14. Cloud Summit (#8): horizontal world-anchored Sea-of-Clouds deck BELOW summit road crest!
    this.summitMistSpacing = 68;
    this.summitMistCount = Math.ceil(this.totalSpan / this.summitMistSpacing) * 2 + 4;
    const mistGeo = this._trackDisposable(new THREE.PlaneGeometry(175, 130));
    mistGeo.rotateX(-Math.PI * 0.5);
    this.summitMistMat = this._trackDisposable(
      new THREE.MeshBasicMaterial({
        map: this._cloudTex || null,
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: true,
      })
    );
    this.summitMistMesh = new THREE.InstancedMesh(mistGeo, this.summitMistMat, this.summitMistCount);
    this.summitMistMesh.name = 'SummitSeaOfClouds';
    this.summitMistMesh.frustumCulled = false;
    this.summitMistMesh.renderOrder = 1;
    this.dynamicGroup.add(this.summitMistMesh);
    this._summitCloudSlots = new Array(Math.ceil(this.summitMistCount / 2)).fill(null);

    // 15. Canopy Avenue (#9): paired symmetrical arched trees + dappled road light-shadow bands
    this.canopySpacing = 14;
    this.canopyPairs = Math.ceil(this.totalSpan / this.canopySpacing) + 4;
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.5, 0),
      new THREE.Vector3(0.4, 4.8, 0),
      new THREE.Vector3(2.8, 8.6, 0),
      new THREE.Vector3(6.2, 10.6, 0),
    ]);
    const cTrunkGeo = this._trackDisposable(new THREE.TubeGeometry(trunkCurve, 8, 0.44, 6, false));
    this.canopyTrunks = new THREE.InstancedMesh(cTrunkGeo, this.trunkMat, this.canopyPairs * 2);
    this.canopyTrunks.name = 'CanopyArchTrunks';
    this.canopyTrunks.frustumCulled = false;
    this.canopyTrunks.castShadow = Boolean(quality.shadows);
    this.dynamicGroup.add(this.canopyTrunks);

    const cClusters = [];
    const offsets = [
      [2.2, 8.8, 0, 3.6],
      [5.8, 10.2, 0.8, 4.2],
      [9.4, 10.6, -0.6, 4.5],
      [11.8, 10.4, 1.4, 4.0],
      [7.4, 11.4, -2.0, 3.8],
    ];
    for (const [ox, oy, oz, r] of offsets) {
      const puff = new THREE.IcosahedronGeometry(r, 1);
      puff.scale(1.25, 0.56, 1.25);
      puff.translate(ox, oy, oz);
      cClusters.push(puff);
    }
    const cCrownGeo = this._trackDisposable(mergeGeometries(cClusters));
    const cCrownMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02, flatShading: true })
    );
    this.canopyCrowns = new THREE.InstancedMesh(cCrownGeo, cCrownMat, this.canopyPairs * 2);
    this.canopyCrowns.name = 'CanopyArchCrowns';
    this.canopyCrowns.frustumCulled = false;
    this.canopyCrowns.castShadow = Boolean(quality.shadows);
    this.canopyCrowns.receiveShadow = true;
    this.dynamicGroup.add(this.canopyCrowns);

    const dappleGeo = this._trackDisposable(new THREE.PlaneGeometry(15.2, 6.2));
    dappleGeo.rotateX(-Math.PI * 0.5);
    this.canopyShadowMat = this._trackDisposable(
      new THREE.MeshBasicMaterial({
        color: 0x0a1410,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    this.canopyShadows = new THREE.InstancedMesh(dappleGeo, this.canopyShadowMat, this.canopyPairs);
    this.canopyShadows.name = 'CanopyDappledShadows';
    this.canopyShadows.frustumCulled = false;
    this.dynamicGroup.add(this.canopyShadows);
    this._canopySlots = new Array(this.canopyPairs).fill(null);

    // 16. Flower Meadow (#7): soft wide natural wildflower beds (NO sticking-out blue/yellow rods!)
    this.flowerSpacing = 22;
    this.flowerPairs = Math.ceil(this.totalSpan / this.flowerSpacing) + 4;
    const fRowGeo = this._trackDisposable(new THREE.BoxGeometry(18.0, 0.14, 18.0));
    const fRowMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 })
    );
    this.flowerRows = new THREE.InstancedMesh(fRowGeo, fRowMat, this.flowerPairs * 2);
    this.flowerRows.name = 'FlowerMeadowBeds';
    this.flowerRows.frustumCulled = false;
    this.flowerRows.receiveShadow = true;
    this.dynamicGroup.add(this.flowerRows);

    const fWallGeo = this._trackDisposable(new THREE.BoxGeometry(0.7, 1.05, 11.0));
    const fWallMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xc2b6a3, roughness: 0.95, metalness: 0.0 })
    );
    this.flowerWalls = new THREE.InstancedMesh(fWallGeo, fWallMat, this.flowerPairs * 2);
    this.flowerWalls.name = 'FlowerDryStoneWalls';
    this.flowerWalls.frustumCulled = false;
    this.flowerWalls.receiveShadow = true;
    this.dynamicGroup.add(this.flowerWalls);
    this._flowerSlots = new Array(this.flowerPairs).fill(null);

    // Detailed European Alpine Farmhouse / Bastide (stone base, stucco walls, gabled tile roof, chimney, shuttered windows, door & porch!)
    const hFound = new THREE.BoxGeometry(10.6, 1.3, 13.6);
    hFound.translate(0, 0.4, 0);
    const hWalls = new THREE.BoxGeometry(9.6, 5.2, 12.6);
    hWalls.translate(0, 3.6, 0);
    // Overhanging pitched gabled roof (2 angled terracotta slopes + wooden ridge beam)
    const roofSlopeL = new THREE.BoxGeometry(6.4, 0.42, 14.2);
    roofSlopeL.rotateZ(0.48);
    roofSlopeL.translate(-2.7, 7.6, 0);
    const roofSlopeR = new THREE.BoxGeometry(6.4, 0.42, 14.2);
    roofSlopeR.rotateZ(-0.48);
    roofSlopeR.translate(2.7, 7.6, 0);
    const ridgeBeam = new THREE.BoxGeometry(0.42, 0.45, 14.4);
    ridgeBeam.translate(0, 9.0, 0);
    // Triangular gable attic infill walls
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-4.8, 0);
    gableShape.lineTo(4.8, 0);
    gableShape.lineTo(0, 2.75);
    gableShape.closePath();
    const gableF = new THREE.ExtrudeGeometry(gableShape, { depth: 0.5, bevelEnabled: false });
    gableF.translate(0, 6.2, 5.8);
    const gableB = new THREE.ExtrudeGeometry(gableShape, { depth: 0.5, bevelEnabled: false });
    gableB.translate(0, 6.2, -6.3);
    // Brick chimney with cap
    const chimney = new THREE.BoxGeometry(1.15, 3.6, 1.15);
    chimney.translate(2.4, 8.8, -2.4);
    const chimCap = new THREE.BoxGeometry(1.5, 0.25, 1.5);
    chimCap.translate(2.4, 10.65, -2.4);
    // Front arched timber door + doorstep + wooden porch awning
    const door = new THREE.BoxGeometry(1.6, 2.75, 0.22);
    door.translate(0, 2.35, 6.32);
    const doorStep = new THREE.BoxGeometry(2.6, 0.42, 1.4);
    doorStep.translate(0, 0.85, 6.95);
    const porchAwning = new THREE.BoxGeometry(3.2, 0.22, 1.6);
    porchAwning.rotateX(0.28);
    porchAwning.translate(0, 4.0, 6.9);

    const barnParts = [
      colorizeGeo(hFound, 0x86817a),
      colorizeGeo(hWalls, 0xe8dfd0),
      colorizeGeo(gableF, 0xe8dfd0),
      colorizeGeo(gableB, 0xe8dfd0),
      colorizeGeo(roofSlopeL, 0xb85233),
      colorizeGeo(roofSlopeR, 0xa8492c),
      colorizeGeo(ridgeBeam, 0x6b4528),
      colorizeGeo(chimney, 0x9c4c38),
      colorizeGeo(chimCap, 0x736c66),
      colorizeGeo(door, 0x5c3a21),
      colorizeGeo(doorStep, 0x9c968e),
      colorizeGeo(porchAwning, 0x6b4528),
    ];
    // Corner wooden beams
    for (const cxB of [-4.75, 4.75]) {
      for (const czB of [-6.25, 6.25]) {
        const beam = new THREE.BoxGeometry(0.45, 5.4, 0.45);
        beam.translate(cxB, 3.6, czB);
        barnParts.push(colorizeGeo(beam, 0x5e4229));
      }
    }
    // Framed dark windows with sage-green wooden shutters on both long sides + front upper windows
    for (const side of [-1, 1]) {
      for (const wz of [-3.4, 0, 3.4]) {
        const win = new THREE.BoxGeometry(0.18, 1.45, 1.35);
        win.translate(side * 4.82, 4.1, wz);
        const shutL = new THREE.BoxGeometry(0.14, 1.55, 0.5);
        shutL.translate(side * 4.86, 4.1, wz - 0.92);
        const shutR = new THREE.BoxGeometry(0.14, 1.55, 0.5);
        shutR.translate(side * 4.86, 4.1, wz + 0.92);
        barnParts.push(colorizeGeo(win, 0x263547), colorizeGeo(shutL, 0x4f7356), colorizeGeo(shutR, 0x4f7356));
      }
    }
    for (const wx of [-2.4, 2.4]) {
      const fWin = new THREE.BoxGeometry(1.3, 1.4, 0.18);
      fWin.translate(wx, 4.1, 6.32);
      barnParts.push(colorizeGeo(fWin, 0x263547));
    }

    const barnGeo = this._trackDisposable(
      mergeGeometries(barnParts.map((g) => (g.index ? g.toNonIndexed() : g)))
    );
    const barnMat = this._trackDisposable(
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88 })
    );
    this.flowerBarns = new THREE.InstancedMesh(barnGeo, barnMat, 12);
    this.flowerBarns.name = 'FlowerFarmBarns';
    this.flowerBarns.frustumCulled = false;
    this.flowerBarns.castShadow = Boolean(quality.shadows);
    this.dynamicGroup.add(this.flowerBarns);
    this._barnSlots = new Array(12).fill(null);

    // 17. Alpine Snowfall ONLY (glacier & cloud_summit — NO rain!)
    this._weatherTime = 0;
    this.weatherMode = 'clear';
    const snowCount = 320;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (hash1(i, 311) - 0.5) * 46;
      snowPos[i * 3 + 1] = hash1(i, 312) * 20;
      snowPos[i * 3 + 2] = (hash1(i, 313) - 0.5) * 64 - 12;
    }
    const snowGeo = this._trackDisposable(new THREE.BufferGeometry());
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.snowMat = this._trackDisposable(
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.24,
        map: this._cloudTex || null,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    this.snowPoints = new THREE.Points(snowGeo, this.snowMat);
    this.snowPoints.name = 'WeatherSnow';
    this.snowPoints.frustumCulled = false;
    this.dynamicGroup.add(this.snowPoints);

    // Zero-scale EVERY InstancedMesh slot on creation so NO uninitialized identity ghost sits at (0,0,0) on spawn!
    _mat4.makeScale(0, 0, 0);
    for (const child of this.dynamicGroup.children) {
      if (child.isInstancedMesh) {
        for (let i = 0; i < child.count; i++) {
          child.setMatrixAt(i, _mat4);
        }
        child.instanceMatrix.needsUpdate = true;
      }
    }
  }

  _buildGantries() {
    const legGeo = this._trackDisposable(new THREE.BoxGeometry(0.46, 8.8, 0.46));
    const footGeo = this._trackDisposable(new THREE.BoxGeometry(1.15, 1.4, 1.15));
    const chordGeo = this._trackDisposable(new THREE.BoxGeometry(GUARDRAIL_X * 2 + 2.4, 0.24, 0.24));
    const strutGeo = this._trackDisposable(new THREE.BoxGeometry(0.14, 1.32, 0.14));
    const diagGeo = this._trackDisposable(new THREE.BoxGeometry(0.11, 1.72, 0.11));
    const signGeo = this._trackDisposable(new THREE.PlaneGeometry(11.6, 2.55));
    const backGeo = this._trackDisposable(new THREE.BoxGeometry(11.85, 2.75, 0.16));
    const beaconGeo = this._trackDisposable(new THREE.SphereGeometry(0.18, 8, 6));

    const spanX = GUARDRAIL_X + 1.1;

    for (let i = 0; i < 2; i++) {
      const group = new THREE.Group();
      group.name = `HighwayGantry_${i}`;

      const legL = new THREE.Mesh(legGeo, this.gantrySteelMat);
      legL.position.set(-spanX, 4.1, 0);
      const legR = new THREE.Mesh(legGeo, this.gantrySteelMat);
      legR.position.set(spanX, 4.1, 0);

      const footL = new THREE.Mesh(footGeo, this.gantryFootingMat);
      footL.position.set(-spanX, -0.35, 0);
      const footR = new THREE.Mesh(footGeo, this.gantryFootingMat);
      footR.position.set(spanX, -0.35, 0);

      // Horizontal truss chords (front/back, top/bottom)
      const cFT = new THREE.Mesh(chordGeo, this.gantrySteelMat);
      cFT.position.set(0, 8.35, 0.55);
      const cFB = new THREE.Mesh(chordGeo, this.gantrySteelMat);
      cFB.position.set(0, 7.1, 0.55);
      const cBT = new THREE.Mesh(chordGeo, this.gantrySteelMat);
      cBT.position.set(0, 8.35, -0.55);
      const cBB = new THREE.Mesh(chordGeo, this.gantrySteelMat);
      cBB.position.set(0, 7.1, -0.55);

      group.add(legL, legR, footL, footR, cFT, cFB, cBT, cBB);

      // Vertical & diagonal truss web members
      const bayCount = 10;
      const totalW = spanX * 2;
      const bayW = totalW / bayCount;
      for (let b = 0; b <= bayCount; b++) {
        const bx = -spanX + b * bayW;
        const vF = new THREE.Mesh(strutGeo, this.gantrySteelMat);
        vF.position.set(bx, 7.72, 0.55);
        const vB = new THREE.Mesh(strutGeo, this.gantrySteelMat);
        vB.position.set(bx, 7.72, -0.55);
        group.add(vF, vB);

        if (b < bayCount) {
          const dF = new THREE.Mesh(diagGeo, this.gantrySteelMat);
          dF.position.set(bx + bayW * 0.5, 7.72, 0.55);
          dF.rotation.z = b % 2 === 0 ? 0.66 : -0.66;
          group.add(dF);
        }
      }

      const signBack = new THREE.Mesh(backGeo, this.gantrySteelMat);
      signBack.position.set(0, 7.72, 0.72);

      const signMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35,
        metalness: 0.08,
        emissive: 0x0a2e1a,
        emissiveIntensity: 0.35,
      });
      const signFace = new THREE.Mesh(signGeo, signMat);
      signFace.position.set(0, 7.72, 0.82);

      // Clearance beacons along top
      const bL = new THREE.Mesh(beaconGeo, this.gantryBeaconMat);
      bL.position.set(-spanX + 0.5, 8.65, 0.55);
      const bR = new THREE.Mesh(beaconGeo, this.gantryBeaconMat);
      bR.position.set(spanX - 0.5, 8.65, 0.55);

      group.add(signBack, signFace, bL, bR);

      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
        }
      });

      this.dynamicGroup.add(group);
      this._gantries.push({
        group,
        signMat,
        signTex: null,
        slotIdx: null,
      });
    }
  }

  _updateGantrySign(gantry, distMeters) {
    const roundedDist = Math.max(0, Math.round(distMeters / 100) * 100);
    const fixed = this.forcedBiomeId && this.forcedBiomeId !== 'auto' ? getBiomeById(this.forcedBiomeId) : null;
    const biome = fixed || getBiomeForDistance(roundedDist);
    const kmStr = (roundedDist / 1000).toFixed(1);

    const tex = createGantrySignTexture(`KM ${kmStr}`, biome.label);
    if (gantry.signTex) gantry.signTex.dispose();
    gantry.signTex = tex;
    gantry.signMat.map = tex || null;
    if (tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.max(4, this.maxAniso);
      gantry.signMat.emissiveMap = tex;
    }
    gantry.signMat.needsUpdate = true;
  }

  _isInsideTunnelSpan(chunkIdx, localDist, pad = 0) {
    const tSpan = getTunnelSpan(chunkIdx);
    if (tSpan.active && localDist >= tSpan.start - pad && localDist <= tSpan.end + pad) {
      return true;
    }
    if (pad > 0 && localDist < pad && chunkIdx > 1) {
      const prevSpan = getTunnelSpan(chunkIdx - 1);
      if (prevSpan.active && prevSpan.end >= CHUNK_LEN - pad) return true;
    }
    if (pad > 0 && localDist > CHUNK_LEN - pad) {
      const nextSpan = getTunnelSpan(chunkIdx + 1);
      if (nextSpan.active && nextSpan.start <= pad) return true;
    }
    return false;
  }

  _updateGantries(carZ) {
    const baseSlot = Math.floor(-carZ / GANTRY_SPACING);
    for (let i = 0; i < this._gantries.length; i++) {
      const slot = baseSlot + 1 + i; // Always placed ahead of the car in -Z
      const gantry = this._gantries[i];
      if (gantry.slotIdx !== slot) {
        gantry.slotIdx = slot;
        const gz = -slot * GANTRY_SPACING;
        const { primary, localDist } = getZoneStateAt(gz);
        // Never place overhead gantries inside multi-km tunnels, steel arch bridges, or floating over water/abyss!
        const unsafe =
          this._isInsideTunnelSpan(primary.idx, localDist, 40) ||
          (primary.hasArch && Math.abs(localDist - ARCH_CENTER) < ARCH_SPAN_HALF + 32) ||
          primary.zone === 'lake_causeway' ||
          primary.zone === 'cliffside_drop';
        if (unsafe) {
          gantry.group.visible = false;
          continue;
        }
        gantry.group.visible = true;
        const gx = roadCenterX(gz);
        const gy = roadElevationY(gz);
        const yaw = Math.atan(roadSlopeX(gz));
        gantry.group.position.set(gx, gy, gz);
        gantry.group.rotation.set(0, yaw, 0);
        this._updateGantrySign(gantry, Math.max(0, slot * GANTRY_SPACING));
      }
    }
  }

  _rebuildStrips(snapZ) {
    const rows = this.segCount;
    const segLen = this.segLen;
    const colsT = this.terrainCols;
    const startZ = snapZ - this.aheadDist;

    const roadPos = this.roadMesh.geometry.attributes.position;
    const roadUV = this.roadMesh.geometry.attributes.uv;

    const shLPos = this.shoulderL.geometry.attributes.position;
    const shLUV = this.shoulderL.geometry.attributes.uv;
    const shRPos = this.shoulderR.geometry.attributes.position;
    const shRUV = this.shoulderR.geometry.attributes.uv;

    const railLPos = this.railL.geometry.attributes.position;
    const railLUV = this.railL.geometry.attributes.uv;
    const railRPos = this.railR.geometry.attributes.position;
    const railRUV = this.railR.geometry.attributes.uv;

    const terLPos = this.terrainL.geometry.attributes.position;
    const terLUV = this.terrainL.geometry.attributes.uv;
    const terLCol = this.terrainL.geometry.attributes.color;

    const terRPos = this.terrainR.geometry.attributes.position;
    const terRUV = this.terrainR.geometry.attributes.uv;
    const terRCol = this.terrainR.geometry.attributes.color;

    const lakePos = this.lakeMesh.geometry.attributes.position;
    const lakeUV = this.lakeMesh.geometry.attributes.uv;

    // Snapped UV base offsets prevent float32 precision loss even past 1,000,000m
    const roadBaseZ = safeUvBase(snapZ, ROAD_TILE_Z);
    const shBaseZ = safeUvBase(snapZ, SHOULDER_TILE_Z);
    const railBaseZ = safeUvBase(snapZ, RAIL_TILE_Z);
    const terBaseZ = safeUvBase(snapZ, TERRAIN_TILE_Z);
    const waterBaseZ = safeUvBase(snapZ, WATER_TILE_Z);

    // Profile cross-sections relative to road center & surface height
    const shLProfile = [
      [-SHOULDER_SKIRT, -0.45],
      [-SHOULDER_OUTER, 0.02],
      [-(GUARDRAIL_X - 0.12), 0.02],
      [-(HALF_ROAD - 0.05), 0.002],
    ];
    const shRProfile = [
      [HALF_ROAD - 0.05, 0.002],
      [GUARDRAIL_X - 0.12, 0.02],
      [SHOULDER_OUTER, 0.02],
      [SHOULDER_SKIRT, -0.45],
    ];

    // W-beam corrugated 3D steel guardrail profile (depth relief catches grazing sun & headlights)
    const railLProfile = [
      [-GUARDRAIL_X - 0.03, RAIL_BOT_Y],
      [-GUARDRAIL_X + 0.05, 0.54],
      [-GUARDRAIL_X - 0.01, 0.66],
      [-GUARDRAIL_X + 0.05, RAIL_TOP_Y],
    ];
    const railRProfile = [
      [GUARDRAIL_X - 0.05, RAIL_TOP_Y],
      [GUARDRAIL_X + 0.01, 0.66],
      [GUARDRAIL_X - 0.05, 0.54],
      [GUARDRAIL_X + 0.03, RAIL_BOT_Y],
    ];

    const tStride = colsT + 1;
    for (let i = 0; i <= rows; i++) {
      const z = startZ + i * segLen;
      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      // Right-pointing unit perpendicular tangent to curved highway centerline
      const px = invNorm;
      const pz = -slopeX * invNorm;

      const distMeters = Math.max(0, -z);
      const biome = sampleBlendedBiome(distMeters, this.forcedBiomeId);

      // Road strip (2 verts/row)
      const rv = (z - roadBaseZ) / ROAD_TILE_Z;
      const ri = i * 2;
      roadPos.setXYZ(ri, cx - HALF_ROAD * px, cy, z - HALF_ROAD * pz);
      roadUV.setXY(ri, 0, rv);
      roadPos.setXYZ(ri + 1, cx + HALF_ROAD * px, cy, z + HALF_ROAD * pz);
      roadUV.setXY(ri + 1, 1, rv);

      // Shoulders (4 verts/row each) — drop concrete viaduct fascia -1.8m on bridges/cliffside!
      const zState = getZoneStateAt(z);
      const isCauseway = zState.primary.zone === 'lake_causeway' && zState.localDist >= 105 && zState.localDist <= CHUNK_LEN - 105;
      const isCliffside = zState.primary.zone === 'cliffside_drop';
      const isArchSpan = getArchChasmFactor(z) > 0.05;
      const dropL = isCauseway || isArchSpan;
      const dropR = isCauseway || isCliffside || isArchSpan;

      const sv = (z - shBaseZ) / SHOULDER_TILE_Z;
      for (let j = 0; j < 4; j++) {
        const idx = i * 4 + j;
        const [lx, lyBase] = shLProfile[j];
        const ly = j === 0 && dropL ? -1.85 : lyBase;
        shLPos.setXYZ(idx, cx + lx * px, cy + ly, z + lx * pz);
        shLUV.setXY(idx, j * 0.45, sv);

        const [rx, ryBase] = shRProfile[j];
        const ry = j === 3 && dropR ? -1.85 : ryBase;
        shRPos.setXYZ(idx, cx + rx * px, cy + ry, z + rx * pz);
        shRUV.setXY(idx, j * 0.45, sv);
      }

      // Guardrail W-beam strips (4 verts/row each; v=0 bottom grime, v=1 top galvanized edge)
      const gv = (z - railBaseZ) / RAIL_TILE_Z;
      for (let j = 0; j < 4; j++) {
        const idx = i * 4 + j;
        const [lx, ly] = railLProfile[j];
        railLPos.setXYZ(idx, cx + lx * px, cy + ly, z + lx * pz);
        railLUV.setXY(idx, gv, j / 3);

        const [rx, ry] = railRProfile[j];
        railRPos.setXYZ(idx, cx + rx * px, cy + ry, z + rx * pz);
        railRUV.setXY(idx, gv, 1 - j / 3);
      }

      // Zone-aware horizontal lake & deep valley river strip (NEVER glued globally to cy - 2.15m!)
      const water = getZoneWaterInfo(z);
      const wv = (z - waterBaseZ) / WATER_TILE_Z;
      const hasWater = water.kind !== 'none';
      const wY = hasWater ? water.worldY : cy - 180;
      const wIn = hasWater ? water.innerLat : 0;
      const wOut = hasWater ? water.outerLat : 0.01;
      for (let j = 0; j < 5; j++) {
        const frac = j / 4;
        const lat = wIn + (wOut - wIn) * frac;
        const idx = i * 5 + j;
        lakePos.setXYZ(idx, cx + lat * px, wY, z + lat * pz);
        lakeUV.setXY(idx, frac * (water.kind === 'river' ? 2.5 : 6.0), wv);
      }

      // Terrains (left mountainside & right valley/river/peaks)
      const tv = (z - terBaseZ) / TERRAIN_TILE_Z;
      for (let j = 0; j <= colsT; j++) {
        const idx = i * tStride + j;

        // LEFT: j=0 far peak -> j=colsT tucked cleanly beneath left shoulder (dropped under bridge!)
        const latL = terrainLateralOffset(colsT - j, colsT, -1);
        let yOffL = sampleTerrainOffsetY(latL, z);
        if (j === colsT && !dropL) yOffL = -0.22;
        terLPos.setXYZ(idx, cx + latL * px, cy + yOffL, z + latL * pz);
        terLUV.setXY(idx, latL / TERRAIN_TILE_Z, tv);
        this._writeTerrainVertexColor(terLCol, idx, yOffL, latL, z, biome, j === colsT);

        // RIGHT: j=0 tucked cleanly beneath right shoulder (dropped under viaduct/cliffside!) -> j=colsT far peak
        const latR = terrainLateralOffset(j, colsT, 1);
        let yOffR = sampleTerrainOffsetY(latR, z);
        if (j === 0 && !dropR) yOffR = -0.22;
        terRPos.setXYZ(idx, cx + latR * px, cy + yOffR, z + latR * pz);
        terRUV.setXY(idx, latR / TERRAIN_TILE_Z, tv);
        this._writeTerrainVertexColor(terRCol, idx, yOffR, latR, z, biome, j === 0);
      }
    }

    for (const mesh of [
      this.roadMesh,
      this.shoulderL,
      this.shoulderR,
      this.railL,
      this.railR,
      this.terrainL,
      this.terrainR,
      this.lakeMesh,
    ]) {
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.attributes.uv.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    this.terrainL.geometry.attributes.color.needsUpdate = true;
    this.terrainR.geometry.attributes.color.needsUpdate = true;
  }

  _writeTerrainVertexColor(colAttr, idx, yOff, lat, z, biome, isRoadEdge) {
    const n = (Math.sin(z * 0.037 + lat * 0.043) * 0.5 + 0.5) * 0.6 +
              (Math.cos(z * 0.089 - lat * 0.071) * 0.5 + 0.5) * 0.4;

    // Base grass -> meadow blend (enriched zone-specific ground character!)
    const { primary, secondary, blend } = getZoneStateAt(z);
    const isForest = primary.zone === 'canopy_avenue';
    const isPlains = primary.zone === 'flower_meadow';
    const isGorge = primary.zone === 'deep_gorge';
    const isCliff = primary.zone === 'cliffside_drop';

    const meadowMix = smoothstep(0.28, 0.78, n);
    let r = lerp(biome.grass[0], biome.meadow[0], meadowMix);
    let g = lerp(biome.grass[1], biome.meadow[1], meadowMix);
    let b = lerp(biome.grass[2], biome.meadow[2], meadowMix);

    if (isForest) {
      // Deep lush forest moss & warm earthy woodland loam
      r = lerp(r, 0.14, 0.45);
      g = lerp(g, 0.30, 0.45);
      b = lerp(b, 0.12, 0.45);
    } else if (isPlains) {
      // Bright sunlit emerald meadow pasture
      r = lerp(r, 0.28, 0.35);
      g = lerp(g, 0.48, 0.35);
      b = lerp(b, 0.18, 0.35);
    }

    // Subtle dark wet pebble/silt edge along shoreline & underwater basin
    if (yOff < -1.1) {
      const wet = smoothstep(-1.1, -3.2, yOff);
      r = lerp(r, 0.22, wet * 0.72);
      g = lerp(g, 0.23, wet * 0.72);
      b = lerp(b, 0.22, wet * 0.65);
    }

    // Approximate 2D slope (lateral + longitudinal) for sharp exposed cliff rock faces!
    const sampleStep = 3.0;
    const dyLat = Math.abs(sampleTerrainOffsetY(lat + (lat < 0 ? -sampleStep : sampleStep), z) - yOff) / sampleStep;
    const dyZ = Math.abs(sampleTerrainOffsetY(lat, z - sampleStep) - yOff) / sampleStep;
    const slope = Math.hypot(dyLat, dyZ);
    const slopeRock = smoothstep(0.32, 0.75, slope);
    const altRock = smoothstep(isGorge || isCliff ? 8 + n * 4 : 26 + n * 8, isGorge || isCliff ? 20 + n * 6 : 48 + n * 10, yOff);
    // Keep plains & forests lush green — NO rock cliffs invading flat meadow/woodland!
    const zoneRockCap = isPlains || isForest ? 0.18 : 1.0;
    const rockMix = clamp(Math.max(slopeRock * 0.96, altRock) * zoneRockCap, 0, 1);

    // Stratified horizontal geological cliff bands
    const strata = 0.80 + 0.26 * Math.sin(yOff * 0.38 + n * 2.1);
    r = lerp(r, biome.rock[0] * strata * 0.92, rockMix);
    g = lerp(g, biome.rock[1] * strata * 0.92, rockMix);
    b = lerp(b, biome.rock[2] * strata * 0.95, rockMix);

    // #7 Flower Meadow: broad soft rolling lavender & golden rapeseed patchwork across wide open plains
    let flowerWeight = primary.zone === 'flower_meadow' ? 1 - blend : 0;
    if (secondary.zone === 'flower_meadow') flowerWeight += blend;
    if (flowerWeight > 0.01 && yOff > -0.6 && yOff < 22) {
      const altFade = 1.0 - smoothstep(14, 22, yOff);
      const slopeFade = 1.0 - smoothstep(0.38, 0.70, slope);
      const patch = Math.sin(z * 0.018 + lat * 0.012) * 0.5 + 0.5;
      const goldMix = smoothstep(0.35, 0.65, patch);
      const fr = lerp(0.52, 0.88, goldMix);
      const fg = lerp(0.34, 0.72, goldMix);
      const fb = lerp(0.74, 0.18, goldMix);
      const strength = clamp(flowerWeight * altFade * slopeFade * 0.78, 0, 1);
      r = lerp(r, fr, strength);
      g = lerp(g, fg, strength);
      b = lerp(b, fb, strength);
    }

    // #8 Cloud Summit: bare alpine granite scree + snow-dusted road shoulders
    let summitWeight = primary.zone === 'cloud_summit' ? 1 - blend : 0;
    if (secondary.zone === 'cloud_summit') summitWeight += blend;
    if (summitWeight > 0.01) {
      r = lerp(r, biome.rock[0] * 0.94, summitWeight * 0.78);
      g = lerp(g, biome.rock[1] * 0.96, summitWeight * 0.78);
      b = lerp(b, biome.rock[2] * 1.02, summitWeight * 0.78);
      const shoulderSnow = (1 - smoothstep(9.5, 22, Math.abs(lat))) * smoothstep(-3.0, 0.5, yOff) * summitWeight;
      r = lerp(r, biome.snow[0], shoulderSnow * 0.78);
      g = lerp(g, biome.snow[1], shoulderSnow * 0.78);
      b = lerp(b, biome.snow[2], shoulderSnow * 0.78);
    }

    // Realistic HIGH alpine snowline (ONLY towering distant peaks wear snow; mountains are rich rugged rock!)
    if (!isForest && !isPlains) {
      const snowStart = 96 + biome.snowShift + n * 12;
      const snowEnd = 132 + biome.snowShift + n * 14;
      const snowMix = smoothstep(snowStart, snowEnd, yOff) * clamp(1.0 - slopeRock * 0.72, 0, 1);
      r = lerp(r, biome.snow[0], snowMix);
      g = lerp(g, biome.snow[1], snowMix);
      b = lerp(b, biome.snow[2], snowMix);
    }

    // Subtle grounding shadow right along shoulder embankment
    if (isRoadEdge) {
      r *= 0.74;
      g *= 0.74;
      b *= 0.74;
    }

    colAttr.setXYZ(idx, clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
  }

  _updateInstancedPosts(carZ) {
    const minSlot = Math.floor((carZ - this.aheadDist) / this.postSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.postSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.postPairs) + this.postPairs) % this.postPairs;
      if (this._postSlots[idx] === slot) continue;
      this._postSlots[idx] = slot;
      dirty = true;

      const z = slot * this.postSpacing;
      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const yaw = Math.atan(slopeX);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      // Left post & amber cat-eye reflector
      const lx = -(GUARDRAIL_X + 0.14);
      _dummy.position.set(cx + lx * px, cy + 0.34, z + lx * pz);
      _dummy.rotation.order = 'XYZ';
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.postsMesh.setMatrixAt(idx * 2, _dummy.matrix);

      const rlx = -(GUARDRAIL_X - 0.06);
      _dummy.position.set(cx + rlx * px, cy + 0.61, z + rlx * pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.updateMatrix();
      this.reflectorL.setMatrixAt(idx, _dummy.matrix);

      // Right post & white cat-eye reflector
      const rx = GUARDRAIL_X + 0.14;
      _dummy.position.set(cx + rx * px, cy + 0.34, z + rx * pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.updateMatrix();
      this.postsMesh.setMatrixAt(idx * 2 + 1, _dummy.matrix);

      const rrx = GUARDRAIL_X - 0.06;
      _dummy.position.set(cx + rrx * px, cy + 0.61, z + rrx * pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.updateMatrix();
      this.reflectorR.setMatrixAt(idx, _dummy.matrix);
    }

    if (dirty) {
      this.postsMesh.instanceMatrix.needsUpdate = true;
      this.reflectorL.instanceMatrix.needsUpdate = true;
      this.reflectorR.instanceMatrix.needsUpdate = true;
    }

    // GPU-instanced chevron curve warning signs along sharp bends
    if (this.chevronMesh) {
      const cMin = Math.floor((carZ - this.aheadDist) / this.chevronSpacing);
      const cMax = Math.ceil((carZ + this.behindDist) / this.chevronSpacing);
      let cDirty = false;
      for (let slot = cMin; slot <= cMax; slot++) {
        const idx = ((slot % this.chevronCount) + this.chevronCount) % this.chevronCount;
        if (this._chevronSlots[idx] === slot) continue;
        this._chevronSlots[idx] = slot;
        cDirty = true;

        const z = slot * this.chevronSpacing;
        const curv = (roadSlopeX(z - 4) - roadSlopeX(z + 4)) / 8;
        const zState = getZoneStateAt(z);
        const inTun = this._isInsideTunnelSpan(zState.primary.idx, zState.localDist, 28);
        if (Math.abs(curv) < 0.0085 || inTun) {
          _mat4.makeScale(0, 0, 0);
          this.chevronMesh.setMatrixAt(idx, _mat4);
          continue;
        }
        // Place on outside of curve, facing approaching traffic
        const side = curv > 0 ? 1 : -1;
        const cx = roadCenterX(z);
        const cy = roadElevationY(z);
        const slopeX = roadSlopeX(z);
        const yaw = Math.atan(slopeX);
        const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
        const lat = side * (GUARDRAIL_X + 0.65);
        _dummy.position.set(cx + lat * invNorm, cy + 1.38, z - lat * slopeX * invNorm);
        _dummy.rotation.order = 'XYZ';
        // Face player driving in -Z; flip horizontally when curve turns left so arrow points correctly
        _dummy.rotation.set(0, yaw + (curv > 0 ? Math.PI : 0), 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.chevronMesh.setMatrixAt(idx, _dummy.matrix);
      }
      if (cDirty) this.chevronMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _updateInstancedLamps(carZ) {
    const minSlot = Math.floor((carZ - this.aheadDist) / this.lampSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.lampSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.lampCount) + this.lampCount) % this.lampCount;
      if (this._lampSlots[idx] === slot) continue;
      this._lampSlots[idx] = slot;
      dirty = true;

      const z = slot * this.lampSpacing;
      const { primary, localDist } = getZoneStateAt(z);
      const tSpan = getTunnelSpan(primary.idx);
      // Skip street lamps inside mountain tunnels (ceiling tunnel lights illuminate interior!)
      if (tSpan.active && localDist >= tSpan.start - 6 && localDist <= tSpan.end + 6) {
        _mat4.makeScale(0, 0, 0);
        this.lampPoles.setMatrixAt(idx, _mat4);
        this.lampArms.setMatrixAt(idx, _mat4);
        this.lampBulbs.setMatrixAt(idx, _mat4);
        this.lampPools.setMatrixAt(idx, _mat4);
        continue;
      }
      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const roadYaw = Math.atan(slopeX);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      // Alternate left / right highway shoulders smoothly
      const side = (slot & 1) === 0 ? -1 : 1;
      const lat = side * (GUARDRAIL_X + 0.56);
      const baseYaw = side < 0 ? roadYaw : roadYaw + Math.PI;

      _dummy.position.set(cx + lat * px, cy - 0.06, z + lat * pz);
      _dummy.rotation.order = 'XYZ';
      _dummy.rotation.set(0, baseYaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.lampPoles.setMatrixAt(idx, _dummy.matrix);
      this.lampArms.setMatrixAt(idx, _dummy.matrix);
      this.lampBulbs.setMatrixAt(idx, _dummy.matrix);

      // Warm light pool hovering cleanly just above road lane directly under lamp head
      const poolLat = side * (GUARDRAIL_X - 2.4);
      const roadPitch = -Math.atan(roadSlopeY(z));
      _dummy.position.set(cx + poolLat * px, cy + 0.045, z + poolLat * pz);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(roadPitch, roadYaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.lampPools.setMatrixAt(idx, _dummy.matrix);
    }

    if (dirty) {
      this.lampPoles.instanceMatrix.needsUpdate = true;
      this.lampArms.instanceMatrix.needsUpdate = true;
      this.lampBulbs.instanceMatrix.needsUpdate = true;
      this.lampPools.instanceMatrix.needsUpdate = true;
    }
  }

  _updateInstancedPines(carZ) {
    const minSlot = Math.floor((carZ - this.aheadDist) / this.pineSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.pineSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.pineCount) + this.pineCount) % this.pineCount;
      if (this._pineSlots[idx] === slot) continue;
      this._pineSlots[idx] = slot;
      dirty = true;

      const z = slot * this.pineSpacing + (hash1(slot, 21) - 0.5) * this.pineSpacing * 0.72;
      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      const zoneState = getZoneStateAt(z);
      const primaryZone = zoneState.primary;
      const inCanopy = primaryZone.zone === 'canopy_avenue';
      const inCliffside = primaryZone.zone === 'cliffside_drop';
      const inGorge = primaryZone.zone === 'deep_gorge';
      const inFlower = primaryZone.zone === 'flower_meadow';
      const inSummit = primaryZone.zone === 'cloud_summit';
      const zone = hash1(slot, 22);
      let lat;
      if (inCliffside) {
        // Populate lush valley floor & far canyon wall beneath the cliffside road!
        if (zone < 0.35) {
          lat = -(22.0 + hash1(slot, 23) * 65);
        } else {
          lat = 26.0 + hash1(slot, 23) * 78;
        }
      } else if (inGorge) {
        lat = (zone < 0.5 ? -1 : 1) * (28.0 + hash1(slot, 23) * 68);
      } else if (inFlower) {
        // Keep cultivated flower fields open; push random trees to far ridges!
        lat = (zone < 0.5 ? -1 : 1) * (74.0 + hash1(slot, 23) * 58);
      } else if (inCanopy) {
        // Dedicated paired canopy arches hug road at ±11.6m; backing forest sits behind them
        const side = zone < 0.5 ? -1 : 1;
        lat = side * (19.0 + Math.pow(hash1(slot, 23), 1.35) * 38);
      } else if (zone < 0.60) {
        // Left mountainside alpine forest (stay clear of highway & high bare snow peaks)
        lat = -(15.5 + Math.pow(hash1(slot, 23), 1.15) * 90);
      } else if (zone < 0.74) {
        // Right grassy bank overlooking the glistening lake (clear of guardrail)
        lat = 14.0 + hash1(slot, 23) * 3.8;
      } else {
        // Far side of the alpine lake rising into forested slopes
        lat = 91.0 + Math.pow(hash1(slot, 23), 1.2) * 74;
      }

      const waterInfo = getZoneWaterInfo(z);
      const inRiverChannel =
        waterInfo.kind === 'river' && lat >= waterInfo.innerLat - 2.5 && lat <= waterInfo.outerLat + 2.5;
      const tSpanP = getTunnelSpan(primaryZone.idx);
      const inTunnelSpan =
        tSpanP.active && zoneState.localDist >= tSpanP.start - 10 && zoneState.localDist <= tSpanP.end + 10 && Math.abs(lat) < 30;
      const inCausewayWater = primaryZone.zone === 'lake_causeway' && zoneState.localDist >= 100 && zoneState.localDist <= CHUNK_LEN - 100;
      const inArchChasm = getArchChasmFactor(z) > 0.05;
      const yOff = sampleTerrainOffsetY(lat, z);
      const slopeLat = Math.abs(sampleTerrainOffsetY(lat + (lat < 0 ? -4 : 4), z) - yOff) / 4;
      const allowDeepValley = inCliffside || inGorge;
      const tooLow = allowDeepValley ? yOff < -64 : yOff < -1.55;
      // Only grow trees on physical soil slopes (NEVER clinging to sheer rock cliffs or high snow!)
      const tooSteep = slopeLat > (inGorge || inCliffside ? 0.42 : 0.62) && !inCanopy;
      if (inTunnelSpan || inCausewayWater || inRiverChannel || inArchChasm || inSummit || tooLow || tooSteep || yOff > 36) {
        _mat4.makeScale(0, 0, 0);
        this.pineTrunks.setMatrixAt(idx, _mat4);
        this.pineTier1.setMatrixAt(idx, _mat4);
        if (this.sakuraTrunks) {
          this.sakuraTrunks.setMatrixAt(idx, _mat4);
          this.sakuraCrowns.setMatrixAt(idx, _mat4);
          this.blossomCrowns.setMatrixAt(idx, _mat4);
        }
        if (this.cactiMesh) this.cactiMesh.setMatrixAt(idx, _mat4);
        if (this.cypressTrunks) {
          this.cypressTrunks.setMatrixAt(idx, _mat4);
          this.cypressCrowns.setMatrixAt(idx, _mat4);
        }
        if (this.iceSpires) this.iceSpires.setMatrixAt(idx, _mat4);
        if (this.mesas) this.mesas.setMatrixAt(idx, _mat4);
        continue;
      }

      const scale = 0.76 + hash1(slot, 24) * 0.88;
      const sy = scale * (0.9 + hash1(slot, 25) * 0.34);
      const yaw = hash1(slot, 26) * Math.PI * 2;
      const tiltX = (hash1(slot, 27) - 0.5) * 0.06;
      const tiltZ = (hash1(slot, 28) - 0.5) * 0.06;

      _dummy.rotation.order = 'XYZ';
      const sinkY = Math.abs(lat) > 85 ? 1.85 : 0.72;
      _dummy.position.set(cx + lat * px, cy + yOff - sinkY, z + lat * pz);
      _dummy.rotation.set(tiltX, yaw, tiltZ);
      _dummy.scale.set(scale, sy, scale);
      _dummy.updateMatrix();

      // Decide species per slot so EVERY map shows a rich mixed 3D ecosystem!
      const localId =
        this.forcedBiomeId && this.forcedBiomeId !== 'auto'
          ? this.forcedBiomeId
          : getBiomeForDistance(Math.max(0, -z)).id;
      const spRoll = hash1(slot, 37);
      let species = 'pine';
      if (inCanopy || inFlower) {
        // Pure real woodland trees ONLY in forests & open meadow windbreaks (no cacti/mesas/ice spires!)
        species = spRoll < 0.45 ? 'pine' : spRoll < 0.80 ? 'broadleaf' : 'cypress';
      } else if (localId === 'sakura') {
        species = spRoll < 0.68 ? 'broadleaf' : spRoll < 0.88 ? 'pine' : 'cypress';
      } else if (localId === 'canyon') {
        species = spRoll < 0.62 ? 'cactus' : 'mesa';
      } else if (localId === 'glacier') {
        species = spRoll < 0.56 ? 'pine' : 'spire';
      } else if (localId === 'autumn') {
        species = spRoll < 0.52 ? 'broadleaf' : spRoll < 0.82 ? 'pine' : 'cypress';
      } else if (localId === 'emerald') {
        species = spRoll < 0.42 ? 'cypress' : spRoll < 0.75 ? 'broadleaf' : 'pine';
      } else {
        // alpine: pine + lush broadleaf oak/birch + tall cypress
        species = spRoll < 0.55 ? 'pine' : spRoll < 0.84 ? 'broadleaf' : 'cypress';
      }

      _mat4.makeScale(0, 0, 0);
      const pm = species === 'pine' ? _dummy.matrix : _mat4;
      const bm = species === 'broadleaf' ? _dummy.matrix : _mat4;
      const cm = species === 'cactus' ? _dummy.matrix : _mat4;
      const cym = species === 'cypress' ? _dummy.matrix : _mat4;
      const sm = species === 'spire' ? _dummy.matrix : _mat4;
      const mm = species === 'mesa' ? _dummy.matrix : _mat4;

      this.pineTrunks.setMatrixAt(idx, pm);
      this.pineTier1.setMatrixAt(idx, pm);
      const isSakuraTree = species === 'broadleaf' && localId === 'sakura';
      const isLeafTree = species === 'broadleaf' && localId !== 'sakura';
      if (this.sakuraTrunks) {
        this.sakuraTrunks.setMatrixAt(idx, bm);
        this.sakuraCrowns.setMatrixAt(idx, isLeafTree ? bm : _mat4);
        this.blossomCrowns.setMatrixAt(idx, isSakuraTree ? bm : _mat4);
      }
      if (this.cactiMesh) this.cactiMesh.setMatrixAt(idx, cm);
      if (this.cypressTrunks) {
        this.cypressTrunks.setMatrixAt(idx, cym);
        this.cypressCrowns.setMatrixAt(idx, cym);
      }
      if (this.iceSpires) this.iceSpires.setMatrixAt(idx, sm);
      if (this.mesas) this.mesas.setMatrixAt(idx, mm);

      // Per-tree biome tint (seamless cross-fade as world transitions biomes!)
      const biome = sampleBlendedBiome(Math.max(0, -z), this.forcedBiomeId);
      const tintMix = hash1(slot, 29);
      _color.setHex(biome.foliage).lerp(_colorAlt.setHex(biome.foliageAlt), tintMix);
      const frost = smoothstep(24 + biome.snowShift * 0.6, 42 + biome.snowShift * 0.6, yOff);
      if (frost > 0.01) {
        _color.lerp(_tmpColor.setRGB(0.84, 0.90, 0.96), frost * 0.58);
      }
      const jitter = 0.9 + hash1(slot, 30) * 0.22;
      _color.multiplyScalar(jitter);
      this.pineTier1.setColorAt(idx, _color);

      if (this.sakuraCrowns) {
        if (localId === 'autumn') {
          _tmpColor.setHex(0xc93b1a).lerp(_colorAlt.setHex(0xf2a91b), tintMix);
        } else if (localId === 'emerald') {
          _tmpColor.setHex(0x28784d).lerp(_colorAlt.setHex(0x4eb074), tintMix);
        } else {
          _tmpColor.setHex(0x3a8238).lerp(_colorAlt.setHex(0x74b346), tintMix);
        }
        this.sakuraCrowns.setColorAt(idx, _tmpColor);
      }
      if (this.blossomCrowns) {
        _tmpColor.setHex(0xffd0e0).lerp(_colorAlt.setHex(0xffffff), tintMix * 0.7);
        this.blossomCrowns.setColorAt(idx, _tmpColor);
      }
      if (this.cypressCrowns) {
        if (localId === 'autumn') {
          _tmpColor.setHex(0xa85519).lerp(_colorAlt.setHex(0xd98c24), tintMix);
        } else if (localId === 'sakura') {
          _tmpColor.setHex(0x2b5d3b).lerp(_colorAlt.setHex(0x3b784d), tintMix);
        } else {
          _tmpColor.setHex(0x173e28).lerp(_colorAlt.setHex(0x27593b), tintMix);
        }
        this.cypressCrowns.setColorAt(idx, _tmpColor);
      }
      if (this.cactiMesh) {
        _tmpColor.setHex(0x3f6e34).lerp(_colorAlt.setHex(0x5c803b), tintMix);
        this.cactiMesh.setColorAt(idx, _tmpColor);
      }
      if (this.iceSpires) {
        _tmpColor.setHex(0x8ed4f5).lerp(_colorAlt.setHex(0xeaf8ff), tintMix);
        this.iceSpires.setColorAt(idx, _tmpColor);
      }
      if (this.mesas) {
        _tmpColor.setHex(0x9c4529).lerp(_colorAlt.setHex(0xc97442), tintMix);
        this.mesas.setColorAt(idx, _tmpColor);
      }
    }

    // Keep all species meshes visible; per-instance zero-scale hides unused ones seamlessly!
    this.pineTrunks.visible = true;
    this.pineTier1.visible = true;
    this.pineTier2.visible = false;
    this.pineTier3.visible = false;
    if (this.sakuraTrunks) {
      this.sakuraTrunks.visible = true;
      this.sakuraCrowns.visible = true;
      this.blossomCrowns.visible = true;
    }
    if (this.cactiMesh) this.cactiMesh.visible = true;
    if (this.cypressTrunks) {
      this.cypressTrunks.visible = true;
      this.cypressCrowns.visible = true;
    }
    if (this.iceSpires) this.iceSpires.visible = true;
    if (this.mesas) this.mesas.visible = true;

    if (dirty) {
      this.pineTrunks.instanceMatrix.needsUpdate = true;
      this.pineTier1.instanceMatrix.needsUpdate = true;
      if (this.pineTier1.instanceColor) this.pineTier1.instanceColor.needsUpdate = true;
      if (this.sakuraTrunks) {
        this.sakuraTrunks.instanceMatrix.needsUpdate = true;
        this.sakuraCrowns.instanceMatrix.needsUpdate = true;
        this.blossomCrowns.instanceMatrix.needsUpdate = true;
        if (this.sakuraCrowns.instanceColor) this.sakuraCrowns.instanceColor.needsUpdate = true;
        if (this.blossomCrowns.instanceColor) this.blossomCrowns.instanceColor.needsUpdate = true;
      }
      if (this.cactiMesh) {
        this.cactiMesh.instanceMatrix.needsUpdate = true;
        if (this.cactiMesh.instanceColor) this.cactiMesh.instanceColor.needsUpdate = true;
      }
      if (this.cypressTrunks) {
        this.cypressTrunks.instanceMatrix.needsUpdate = true;
        this.cypressCrowns.instanceMatrix.needsUpdate = true;
        if (this.cypressCrowns.instanceColor) this.cypressCrowns.instanceColor.needsUpdate = true;
      }
      if (this.iceSpires) {
        this.iceSpires.instanceMatrix.needsUpdate = true;
        if (this.iceSpires.instanceColor) this.iceSpires.instanceColor.needsUpdate = true;
      }
      if (this.mesas) {
        this.mesas.instanceMatrix.needsUpdate = true;
        if (this.mesas.instanceColor) this.mesas.instanceColor.needsUpdate = true;
      }
    }
  }

  _updateInstancedBoulders(carZ) {
    const minSlot = Math.floor((carZ - this.aheadDist) / this.boulderSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.boulderSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.boulderCount) + this.boulderCount) % this.boulderCount;
      if (this._boulderSlots[idx] === slot) continue;
      this._boulderSlots[idx] = slot;
      dirty = true;

      const z = slot * this.boulderSpacing + (hash1(slot, 41) - 0.5) * this.boulderSpacing * 0.8;
      const { primary, localDist } = getZoneStateAt(z);
      const tSpanB = getTunnelSpan(primary.idx);
      if (
        (tSpanB.active && localDist >= tSpanB.start - 8 && localDist <= tSpanB.end + 8) ||
        primary.zone === 'lake_causeway' ||
        primary.zone === 'flower_meadow' ||
        getArchChasmFactor(z) > 0.1
      ) {
        _mat4.makeScale(0, 0, 0);
        this.bouldersMesh.setMatrixAt(idx, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      const zone = hash1(slot, 42);
      let lat;
      if (primary.zone === 'cliffside_drop') {
        // Talus boulders along left mountain toe OR deep valley riverbed banks!
        if (zone < 0.40) {
          lat = -(13.5 + hash1(slot, 43) * 18);
        } else {
          lat = 28.0 + hash1(slot, 43) * 44;
        }
      } else if (primary.zone === 'deep_gorge') {
        lat = zone < 0.45 ? -(13.8 + hash1(slot, 43) * 10) : 14.5 + hash1(slot, 43) * 20;
      } else if (zone < 0.52) {
        lat = -(13.2 + Math.pow(hash1(slot, 43), 1.3) * 32);
      } else if (zone < 0.78) {
        lat = 12.6 + hash1(slot, 43) * 7.6; // Right shoreline bank
      } else {
        lat = 82.0 + hash1(slot, 43) * 26; // Far lake cliff shore
      }

      const yOff = sampleTerrainOffsetY(lat, z);
      const base = 0.65 + hash1(slot, 44) * 1.95;
      _dummy.rotation.order = 'XYZ';
      _dummy.position.set(cx + lat * px, cy + yOff - base * 0.28, z + lat * pz);
      _dummy.rotation.set(
        hash1(slot, 45) * 0.6,
        hash1(slot, 46) * Math.PI * 2,
        hash1(slot, 47) * 0.6
      );
      _dummy.scale.set(
        base * (0.85 + hash1(slot, 48) * 0.65),
        base * (0.58 + hash1(slot, 49) * 0.52),
        base * (0.85 + hash1(slot, 50) * 0.65)
      );
      _dummy.updateMatrix();
      this.bouldersMesh.setMatrixAt(idx, _dummy.matrix);

      const biome = sampleBlendedBiome(Math.max(0, -z), this.forcedBiomeId);
      const shade = 0.82 + hash1(slot, 51) * 0.36;
      _color.setRGB(biome.rock[0] * shade, biome.rock[1] * shade, biome.rock[2] * shade);
      this.bouldersMesh.setColorAt(idx, _color);
    }

    if (dirty) {
      this.bouldersMesh.instanceMatrix.needsUpdate = true;
      if (this.bouldersMesh.instanceColor) this.bouldersMesh.instanceColor.needsUpdate = true;
    }
  }

  _updateInstancedCliffs(carZ) {
    if (!this.cliffWalls) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.cliffSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.cliffSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.cliffPairs) + this.cliffPairs) % this.cliffPairs;
      if (this._cliffSlots[idx] === slot) continue;
      this._cliffSlots[idx] = slot;
      dirty = true;

      const z = slot * this.cliffSpacing;
      const zoneState = getZoneStateAt(z);
      const { primary, localDist } = zoneState;
      const isGorge = primary.zone === 'deep_gorge';
      const isCliffside = primary.zone === 'cliffside_drop';
      const tSpanC = getTunnelSpan(primary.idx);
      const inTunnelSpan = tSpanC.active && localDist >= tSpanC.start - 4 && localDist <= tSpanC.end + 4;
      const inArchChasm = getArchChasmFactor(z) > 0.01;

      if ((!isGorge && !isCliffside) || inTunnelSpan || inArchChasm) {
        _mat4.makeScale(0, 0, 0);
        this.cliffWalls.setMatrixAt(idx * 2, _mat4);
        this.cliffWalls.setMatrixAt(idx * 2 + 1, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;
      const roadYaw = Math.atan(slopeX); // FIXED sign: matches highway tangent everywhere!
      const biome = sampleBlendedBiome(Math.max(0, -z), this.forcedBiomeId);

      // Left stratified sheer rock cliff (safely clear of road shoulder & buried deep into rock)
      const latL = -(22.5 + hash1(slot, 61) * 4.5);
      const sxL = 0.90 + hash1(slot, 62) * 0.35;
      const syL = 0.95 + hash1(slot, 63) * 0.55;
      const szL = 1.05 + hash1(slot, 64) * 0.35;
      _dummy.rotation.order = 'XYZ';
      _dummy.position.set(cx + latL * px, cy + 12 * syL - 6, z + latL * pz);
      _dummy.rotation.set(0, roadYaw + (hash1(slot, 65) - 0.5) * 0.14, (hash1(slot, 66) - 0.5) * 0.05);
      _dummy.scale.set(sxL, syL, szL);
      _dummy.updateMatrix();
      this.cliffWalls.setMatrixAt(idx * 2, _dummy.matrix);
      const shadeL = 0.50 + hash1(slot, 67) * 0.22;
      _color.setRGB(biome.rock[0] * shadeL, biome.rock[1] * shadeL, biome.rock[2] * shadeL);
      this.cliffWalls.setColorAt(idx * 2, _color);

      // Right sheer canyon cliff in deep_gorge ACROSS the roaring canyon river (open abyss in cliffside_drop!)
      if (isGorge) {
        const latR = 40.0 + hash1(slot, 68) * 6.5;
        const sxR = 1.05 + hash1(slot, 69) * 0.42;
        const syR = 1.15 + hash1(slot, 70) * 0.58;
        const szR = 1.10 + hash1(slot, 71) * 0.35;
        _dummy.position.set(cx + latR * px, cy + 10 * syR - 18, z + latR * pz);
        _dummy.rotation.set(0, roadYaw + (hash1(slot, 72) - 0.5) * 0.14, (hash1(slot, 73) - 0.5) * 0.05);
        _dummy.scale.set(sxR, syR, szR);
        _dummy.updateMatrix();
        this.cliffWalls.setMatrixAt(idx * 2 + 1, _dummy.matrix);
        const shadeR = 0.46 + hash1(slot, 74) * 0.22;
        _color.setRGB(biome.rock[0] * shadeR, biome.rock[1] * shadeR, biome.rock[2] * shadeR);
        this.cliffWalls.setColorAt(idx * 2 + 1, _color);
      } else {
        _mat4.makeScale(0, 0, 0);
        this.cliffWalls.setMatrixAt(idx * 2 + 1, _mat4);
      }
    }

    if (dirty) {
      this.cliffWalls.instanceMatrix.needsUpdate = true;
      if (this.cliffWalls.instanceColor) this.cliffWalls.instanceColor.needsUpdate = true;
    }
  }

  _updateInstancedPiers(carZ) {
    if (!this.pierMesh) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.pierSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.pierSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.pierPairs) + this.pierPairs) % this.pierPairs;
      if (this._pierSlots[idx] === slot) continue;
      this._pierSlots[idx] = slot;
      dirty = true;

      const z = slot * this.pierSpacing;
      const { primary, localDist } = getZoneStateAt(z);
      const isCauseway = primary.zone === 'lake_causeway' && localDist >= 112 && localDist <= CHUNK_LEN - 112;
      const isCliffside = primary.zone === 'cliffside_drop';
      const inArchSpan = getArchChasmFactor(z) > 0.05;
      if ((!isCauseway && !isCliffside) || inArchSpan) {
        _mat4.makeScale(0, 0, 0);
        this.pierMesh.setMatrixAt(idx * 2, _mat4);
        this.pierMesh.setMatrixAt(idx * 2 + 1, _mat4);
        if (this.pierCapMesh) this.pierCapMesh.setMatrixAt(idx, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const yaw = Math.atan(slopeX);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      _dummy.rotation.order = 'XYZ';
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);

      if (isCauseway) {
        // Twin piers + crosshead cap beam cradling the -1.8m box girder underside!
        const latOffset = 6.4;
        _dummy.position.set(cx - latOffset * px, cy - 20.5, z - latOffset * pz);
        _dummy.updateMatrix();
        this.pierMesh.setMatrixAt(idx * 2, _dummy.matrix);

        _dummy.position.set(cx + latOffset * px, cy - 20.5, z + latOffset * pz);
        _dummy.updateMatrix();
        this.pierMesh.setMatrixAt(idx * 2 + 1, _dummy.matrix);

        if (this.pierCapMesh) {
          _dummy.position.set(cx, cy - 2.35, z);
          _dummy.updateMatrix();
          this.pierCapMesh.setMatrixAt(idx, _dummy.matrix);
        }
      } else {
        // Cliffside Drop: OUTER-EDGE cantilevered viaduct pier ONLY (no left pier buried in mountain!)
        _mat4.makeScale(0, 0, 0);
        this.pierMesh.setMatrixAt(idx * 2, _mat4);
        if (this.pierCapMesh) this.pierCapMesh.setMatrixAt(idx, _mat4);

        const latR = 8.4;
        _dummy.position.set(cx + latR * px, cy - 19.8, z + latR * pz);
        _dummy.updateMatrix();
        this.pierMesh.setMatrixAt(idx * 2 + 1, _dummy.matrix);
      }
    }

    if (dirty) {
      this.pierMesh.instanceMatrix.needsUpdate = true;
      if (this.pierCapMesh) this.pierCapMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _updateInstancedTunnels(carZ) {
    if (!this.tunnelShells) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.tunnelSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.tunnelSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.tunnelCount) + this.tunnelCount) % this.tunnelCount;
      if (this._tunnelSlots[idx] === slot) continue;
      this._tunnelSlots[idx] = slot;
      dirty = true;

      const z = slot * this.tunnelSpacing;
      const { primary, localDist } = getZoneStateAt(z);
      const tSpan = getTunnelSpan(primary.idx);
      if (!tSpan.active || localDist < tSpan.start || localDist > tSpan.end) {
        _mat4.makeScale(0, 0, 0);
        this.tunnelShells.setMatrixAt(idx, _mat4);
        this.tunnelLights.setMatrixAt(idx, _mat4);
        if (this.tunnelOverburden) this.tunnelOverburden.setMatrixAt(idx, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const yaw = Math.atan(roadSlopeX(z));
      const pitch = -Math.atan(roadSlopeY(z));

      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(pitch, yaw, 0);
      _dummy.scale.set(1, 1, 1);

      _dummy.position.set(cx, cy - 0.15, z);
      _dummy.updateMatrix();
      this.tunnelShells.setMatrixAt(idx, _dummy.matrix);

      if (this.tunnelOverburden) {
        _dummy.position.set(cx, cy - 0.25, z);
        _dummy.updateMatrix();
        this.tunnelOverburden.setMatrixAt(idx, _dummy.matrix);
      }

      // Denser bright threshold lights near entrance/exit portals
      const nearPortal = (tSpan.isStart && localDist < tSpan.start + 54) || (tSpan.isEnd && localDist > tSpan.end - 54);
      if (nearPortal || (slot & 1) === 0) {
        _dummy.position.set(cx, cy + 7.45, z);
        _dummy.updateMatrix();
        this.tunnelLights.setMatrixAt(idx, _dummy.matrix);
      } else {
        _mat4.makeScale(0, 0, 0);
        this.tunnelLights.setMatrixAt(idx, _mat4);
      }
    }

    if (dirty) {
      this.tunnelShells.instanceMatrix.needsUpdate = true;
      this.tunnelLights.instanceMatrix.needsUpdate = true;
      if (this.tunnelOverburden) this.tunnelOverburden.instanceMatrix.needsUpdate = true;
    }

    // Update concrete tunnel portal headwalls + wing walls (2 per tunnel chunk)
    if (this.tunnelPortals) {
      const minDist = Math.max(140, -(carZ + this.behindDist));
      const maxDist = Math.max(140, -(carZ - this.aheadDist));
      const minChunk = Math.max(1, Math.floor((minDist - 140) / CHUNK_LEN) + 1);
      const maxChunk = Math.max(1, Math.floor((maxDist - 140) / CHUNK_LEN) + 1);
      let pDirty = false;
      const pairs = this.tunnelPortalCount / 2;
      for (let cIdx = minChunk; cIdx <= maxChunk; cIdx++) {
        const pi = cIdx % pairs;
        if (this._tunnelPortalSlots[pi] === cIdx) continue;
        this._tunnelPortalSlots[pi] = cIdx;
        pDirty = true;
        const tSpan = getTunnelSpan(cIdx);
        if (!tSpan.active) {
          _mat4.makeScale(0, 0, 0);
          this.tunnelPortals.setMatrixAt(pi * 2, _mat4);
          this.tunnelPortals.setMatrixAt(pi * 2 + 1, _mat4);
          continue;
        }
        const chunkStart = -(140 + (cIdx - 1) * CHUNK_LEN);
        const ends = [
          { show: tSpan.isStart, z: chunkStart - tSpan.start, flip: 0 },
          { show: tSpan.isEnd, z: chunkStart - tSpan.end, flip: Math.PI },
        ];
        for (let k = 0; k < 2; k++) {
          if (!ends[k].show) {
            _mat4.makeScale(0, 0, 0);
            this.tunnelPortals.setMatrixAt(pi * 2 + k, _mat4);
            continue;
          }
          const ez = ends[k].z;
          _dummy.position.set(roadCenterX(ez), roadElevationY(ez) - 0.15, ez);
          _dummy.rotation.order = 'YXZ';
          _dummy.rotation.set(0, Math.atan(roadSlopeX(ez)) + ends[k].flip, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.tunnelPortals.setMatrixAt(pi * 2 + k, _dummy.matrix);
        }
      }
      if (pDirty) this.tunnelPortals.instanceMatrix.needsUpdate = true;
    }

    // Position tunnelDarkPlug at far edge of rendered tunnel ribbon whenever the REAL exit is still farther ahead!
    if (this.tunnelDarkPlug) {
      const zs = getZoneStateAt(carZ);
      const tsNow = getTunnelSpan(zs.primary.idx);
      if (tsNow.active && zs.localDist >= tsNow.start && zs.localDist <= tsNow.end) {
        // Compute total remaining distance to the true end of this possibly multi-chunk tunnel
        let endChunk = zs.primary.idx;
        let guard = 0;
        while (!getTunnelSpan(endChunk).isEnd && guard++ < 8) endChunk += 1;
        const endWorldZ = -(140 + (endChunk - 1) * CHUNK_LEN + getTunnelSpan(endChunk).end);
        const distToRealExit = carZ - endWorldZ; // positive because moving toward -Z
        const plugDist = this.aheadDist * 0.86;
        if (distToRealExit > plugDist + 30) {
          const pz = carZ - plugDist;
          this.tunnelDarkPlug.visible = true;
          this.tunnelDarkPlug.position.set(roadCenterX(pz), roadElevationY(pz) + 5.0, pz);
          this.tunnelDarkPlug.rotation.set(0, Math.atan(roadSlopeX(pz)), 0);
        } else {
          this.tunnelDarkPlug.visible = false;
        }
      } else {
        this.tunnelDarkPlug.visible = false;
      }
    }
  }

  _updateInstancedArches(carZ) {
    if (!this.archBridges) return;
    const minDist = Math.max(140, -(carZ + this.behindDist));
    const maxDist = Math.max(140, -(carZ - this.aheadDist));
    const minChunk = Math.max(1, Math.floor((minDist - 140) / CHUNK_LEN) + 1);
    const maxChunk = Math.max(1, Math.floor((maxDist - 140) / CHUNK_LEN) + 1);
    let dirty = false;

    for (let cIdx = minChunk; cIdx <= maxChunk; cIdx++) {
      const idx = cIdx % this.archCount;
      if (this._archSlots[idx] === cIdx) continue;
      this._archSlots[idx] = cIdx;
      dirty = true;

      const meta = getChunkMeta(cIdx);
      if (!meta.hasArch) {
        _mat4.makeScale(0, 0, 0);
        this.archBridges.setMatrixAt(idx, _mat4);
        continue;
      }

      const z = -(140 + (cIdx - 1) * CHUNK_LEN + ARCH_CENTER);
      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const yaw = Math.atan(roadSlopeX(z));
      const pitch = -Math.atan(roadSlopeY(z));

      _dummy.position.set(cx, cy - 0.1, z);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(pitch, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.archBridges.setMatrixAt(idx, _dummy.matrix);
    }

    if (dirty) {
      this.archBridges.instanceMatrix.needsUpdate = true;
    }
  }

  _updateInstancedWindFarms(carZ) {
    if (!this.windTowers || !this.windRotors) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.windSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.windSpacing);
    let towersDirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.windCount) + this.windCount) % this.windCount;
      if (this._windSlots[idx] === slot) continue;
      this._windSlots[idx] = slot;
      towersDirty = true;

      const z = slot * this.windSpacing;
      const { primary, localDist } = getZoneStateAt(z);
      if (
        !primary.hasWindFarm ||
        primary.zone === 'lake_causeway' ||
        primary.zone === 'deep_gorge' ||
        this._isInsideTunnelSpan(primary.idx, localDist, 50)
      ) {
        this._windTransforms[idx] = null;
        _mat4.makeScale(0, 0, 0);
        this.windTowers.setMatrixAt(idx, _mat4);
        this.windRotors.setMatrixAt(idx, _mat4);
        continue;
      }

      // Single ridge side per chunk (strictly left mountain crest in valley/cliffside)
      const side = primary.zone === 'alpine_valley' || primary.zone === 'cliffside_drop' ? -1 : primary.dir;
      let bestLat = null;
      let bestY = -999;
      for (const dLat of [85, 108, 130, 152, 175]) {
        const candLat = side * dLat;
        const candY = sampleTerrainOffsetY(candLat, z);
        const slopeLat = Math.abs(sampleTerrainOffsetY(candLat + side * 4, z) - candY) / 4;
        if (candY >= 16 && candY <= 92 && slopeLat <= 0.78 && candY > bestY) {
          bestY = candY;
          bestLat = candLat;
        }
      }

      if (bestLat === null) {
        this._windTransforms[idx] = null;
        _mat4.makeScale(0, 0, 0);
        this.windTowers.setMatrixAt(idx, _mat4);
        this.windRotors.setMatrixAt(idx, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;

      const wx = cx + bestLat * px;
      const wy = cy + bestY - 0.8;
      const wz = z + bestLat * pz;
      // Prevailing wind alignment across chunk
      const yaw = (primary.dir < 0 ? 0.35 : -0.35) + (hash1(slot, 81) - 0.5) * 0.1;
      const scale = 0.92 + hash1(slot, 82) * 0.24;

      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      this.windTowers.setMatrixAt(idx, _dummy.matrix);

      // Hub sits at front of nacelle (local y=50.3, z=2.9)
      const hubOffX = Math.sin(yaw) * 2.9 * scale;
      const hubOffZ = Math.cos(yaw) * 2.9 * scale;
      this._windTransforms[idx] = {
        x: wx + hubOffX,
        y: wy + 50.3 * scale,
        z: wz + hubOffZ,
        yaw,
        scale,
        phase: hash1(slot, 83) * Math.PI * 2,
        speed: 0.65 + hash1(slot, 84) * 0.40, // Realistic 6–10 RPM utility turbine spin
      };
    }

    if (towersDirty) {
      this.windTowers.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < this.windCount; i++) {
      const wt = this._windTransforms[i];
      if (!wt) continue;
      _dummy.position.set(wt.x, wt.y, wt.z);
      _dummy.rotation.order = 'YXZ';
      _dummy.rotation.set(0, wt.yaw, this.elapsed * wt.speed + wt.phase);
      _dummy.scale.set(wt.scale, wt.scale, wt.scale);
      _dummy.updateMatrix();
      this.windRotors.setMatrixAt(i, _dummy.matrix);
    }
    this.windRotors.instanceMatrix.needsUpdate = true;
  }

  _updateInstancedCanopy(carZ) {
    if (!this.canopyTrunks || !this.canopyCrowns) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.canopySpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.canopySpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.canopyPairs) + this.canopyPairs) % this.canopyPairs;
      if (this._canopySlots[idx] === slot) continue;
      this._canopySlots[idx] = slot;
      dirty = true;

      const z = slot * this.canopySpacing + (hash1(slot, 91) - 0.5) * 1.2;
      const { primary } = getZoneStateAt(z);
      if (primary.zone !== 'canopy_avenue') {
        _mat4.makeScale(0, 0, 0);
        this.canopyTrunks.setMatrixAt(idx * 2, _mat4);
        this.canopyTrunks.setMatrixAt(idx * 2 + 1, _mat4);
        this.canopyCrowns.setMatrixAt(idx * 2, _mat4);
        this.canopyCrowns.setMatrixAt(idx * 2 + 1, _mat4);
        if (this.canopyShadows) this.canopyShadows.setMatrixAt(idx, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const yaw = Math.atan(slopeX);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;
      const localId =
        this.forcedBiomeId && this.forcedBiomeId !== 'auto'
          ? this.forcedBiomeId
          : getBiomeForDistance(Math.max(0, -z)).id;
      const hexA = localId === 'sakura' ? 0xf29ab8 : localId === 'autumn' ? 0xd9431e : 0x2b6e35;
      const hexB = localId === 'sakura' ? 0xffd0e0 : localId === 'autumn' ? 0xf0a623 : 0x4b9442;

      const lat = 11.6;
      const sy = 0.96 + hash1(slot, 92) * 0.16;
      _dummy.rotation.order = 'XYZ';
      _dummy.scale.set(1, sy, 1);

      // Left tree arches right (+X) across asphalt
      _dummy.position.set(cx - lat * px, cy - 0.25, z - lat * pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.updateMatrix();
      this.canopyTrunks.setMatrixAt(idx * 2, _dummy.matrix);
      this.canopyCrowns.setMatrixAt(idx * 2, _dummy.matrix);
      _color.setHex(slot & 1 ? hexA : hexB);
      this.canopyCrowns.setColorAt(idx * 2, _color);

      // Right tree rotates 180 deg to arch left (-X) across asphalt
      _dummy.position.set(cx + lat * px, cy - 0.25, z + lat * pz);
      _dummy.rotation.set(0, yaw + Math.PI, 0);
      _dummy.updateMatrix();
      this.canopyTrunks.setMatrixAt(idx * 2 + 1, _dummy.matrix);
      this.canopyCrowns.setMatrixAt(idx * 2 + 1, _dummy.matrix);
      _color.setHex(slot & 1 ? hexB : hexA);
      this.canopyCrowns.setColorAt(idx * 2 + 1, _color);

      if (this.canopyShadows) {
        _dummy.position.set(cx, cy + 0.035, z);
        _dummy.rotation.order = 'YXZ';
        _dummy.rotation.set(-Math.atan(roadSlopeY(z)), yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.canopyShadows.setMatrixAt(idx, _dummy.matrix);
      }
    }

    if (dirty) {
      this.canopyTrunks.instanceMatrix.needsUpdate = true;
      this.canopyCrowns.instanceMatrix.needsUpdate = true;
      if (this.canopyCrowns.instanceColor) this.canopyCrowns.instanceColor.needsUpdate = true;
      if (this.canopyShadows) this.canopyShadows.instanceMatrix.needsUpdate = true;
    }
  }

  _updateInstancedFlowers(carZ) {
    if (!this.flowerRows || !this.flowerWalls) return;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.flowerSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.flowerSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % this.flowerPairs) + this.flowerPairs) % this.flowerPairs;
      if (this._flowerSlots[idx] === slot) continue;
      this._flowerSlots[idx] = slot;
      dirty = true;

      const z = slot * this.flowerSpacing;
      const { primary } = getZoneStateAt(z);
      if (primary.zone !== 'flower_meadow') {
        _mat4.makeScale(0, 0, 0);
        this.flowerRows.setMatrixAt(idx * 2, _mat4);
        this.flowerRows.setMatrixAt(idx * 2 + 1, _mat4);
        this.flowerWalls.setMatrixAt(idx * 2, _mat4);
        this.flowerWalls.setMatrixAt(idx * 2 + 1, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      const slopeX = roadSlopeX(z);
      const yaw = Math.atan(slopeX);
      const invNorm = 1 / Math.sqrt(1 + slopeX * slopeX);
      const px = invNorm;
      const pz = -slopeX * invNorm;
      const parcelGold = (Math.floor(z / 88) & 1) === 1;
      const rowHex = parcelGold ? 0xd9b02b : 0x7b58b8;

      for (const sIdx of [0, 1]) {
        // Keep terrain vertex-colored flower hills 100% smooth & natural — hide floating boxes & flat wall slabs on slopes!
        _mat4.makeScale(0, 0, 0);
        this.flowerRows.setMatrixAt(idx * 2 + sIdx, _mat4);
        _color.setHex(rowHex);
        this.flowerRows.setColorAt(idx * 2 + sIdx, _color);
        this.flowerWalls.setMatrixAt(idx * 2 + sIdx, _mat4);
      }
    }

    if (dirty) {
      this.flowerRows.instanceMatrix.needsUpdate = true;
      if (this.flowerRows.instanceColor) this.flowerRows.instanceColor.needsUpdate = true;
      this.flowerWalls.instanceMatrix.needsUpdate = true;
    }

    // Place 1–2 Provence limestone farm barns per flower_meadow chunk on rolling crests
    if (this.flowerBarns) {
      const minDist = Math.max(140, -(carZ + this.behindDist));
      const maxDist = Math.max(140, -(carZ - this.aheadDist));
      const minChunk = Math.max(1, Math.floor((minDist - 140) / CHUNK_LEN) + 1);
      const maxChunk = Math.max(1, Math.floor((maxDist - 140) / CHUNK_LEN) + 1);
      let bDirty = false;
      for (let cIdx = minChunk; cIdx <= maxChunk; cIdx++) {
        const bi = cIdx % 12;
        if (this._barnSlots[bi] === cIdx) continue;
        this._barnSlots[bi] = cIdx;
        bDirty = true;
        const meta = getChunkMeta(cIdx);
        if (meta.zone !== 'flower_meadow') {
          _mat4.makeScale(0, 0, 0);
          this.flowerBarns.setMatrixAt(bi, _mat4);
          continue;
        }
        const bz = -(140 + (cIdx - 1) * CHUNK_LEN + ARCH_CENTER);
        const side = meta.dir < 0 ? -1 : 1;
        const lat = side * 52;
        const by = sampleTerrainOffsetY(lat, bz);
        _dummy.position.set(roadCenterX(bz) + lat, roadElevationY(bz) + by - 0.5, bz);
        _dummy.rotation.order = 'XYZ';
        _dummy.rotation.set(0, Math.atan(roadSlopeX(bz)) + 0.35, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.flowerBarns.setMatrixAt(bi, _dummy.matrix);
      }
      if (bDirty) this.flowerBarns.instanceMatrix.needsUpdate = true;
    }
  }

  _updateSummitMist(carX, carZ) {
    if (!this.summitMistMesh || !this._summitCloudSlots) return;
    // World-anchored horizontal Sea-of-Clouds deck sitting BELOW summit road crest!
    const pairs = this._summitCloudSlots.length;
    const minSlot = Math.floor((carZ - this.aheadDist) / this.summitMistSpacing);
    const maxSlot = Math.ceil((carZ + this.behindDist) / this.summitMistSpacing);
    let dirty = false;

    for (let slot = minSlot; slot <= maxSlot; slot++) {
      const idx = ((slot % pairs) + pairs) % pairs;
      if (this._summitCloudSlots[idx] === slot) continue;
      this._summitCloudSlots[idx] = slot;
      dirty = true;

      const z = slot * this.summitMistSpacing;
      const { primary, secondary } = getZoneStateAt(z);
      const isSummit =
        primary.zone === 'cloud_summit' ||
        secondary.zone === 'cloud_summit' ||
        roadElevationY(z) > 48;

      if (!isSummit) {
        _mat4.makeScale(0, 0, 0);
        this.summitMistMesh.setMatrixAt(idx * 2, _mat4);
        this.summitMistMesh.setMatrixAt(idx * 2 + 1, _mat4);
        continue;
      }

      const cx = roadCenterX(z);
      const cy = roadElevationY(z);
      // Float cloud sea 7..16 m BELOW road crest flanking both sides!
      _dummy.rotation.order = 'XYZ';
      _dummy.rotation.set(0, (hash1(slot, 211) - 0.5) * 0.4, 0);
      _dummy.scale.set(1.0 + hash1(slot, 212) * 0.35, 1, 1.0 + hash1(slot, 213) * 0.35);

      _dummy.position.set(cx - 102, cy - 8.5 - hash1(slot, 214) * 5.0, z);
      _dummy.updateMatrix();
      this.summitMistMesh.setMatrixAt(idx * 2, _dummy.matrix);

      _dummy.position.set(cx + 102, cy - 9.0 - hash1(slot, 215) * 5.0, z);
      _dummy.updateMatrix();
      this.summitMistMesh.setMatrixAt(idx * 2 + 1, _dummy.matrix);
    }

    if (dirty) {
      this.summitMistMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _updateClouds(carX, carY, carZ) {
    const spanX = 860;
    const spanZ = 880;
    const wrap = (v, period) => ((((v % period) + period) % period) - period * 0.5);

    _dummy.rotation.order = 'YXZ';
    for (let i = 0; i < this.cloudCount; i++) {
      const c = this._cloudSeeds[i];
      let wx = carX + wrap(c.ox + this.elapsed * c.drift - carX, spanX);
      let wz = carZ + wrap(c.oz + this.elapsed * c.drift * 0.35 - carZ, spanZ);
      // Keep clouds beyond a comfortable radial halo so sprites never slice right over the camera
      const dx = wx - carX;
      const dz = wz - carZ;
      const distSq = dx * dx + dz * dz;
      const minR = 190;
      if (distSq < minR * minR) {
        const d = Math.max(1, Math.sqrt(distSq));
        wx = carX + (dx / d) * minR;
        wz = carZ + (dz / d) * minR;
      }
      _dummy.position.set(wx, carY + c.oy, wz);
      _dummy.rotation.set(0, Math.atan2(carX - wx, carZ - wz), 0);
      _dummy.scale.set(c.sx, c.sy, 1);
      _dummy.updateMatrix();
      this.cloudsMesh.setMatrixAt(i, _dummy.matrix);
    }
    // Old flat billboard cloud blobs hidden — replaced by Stage 10 raymarched volumetric clouds in SkyDome!
    if (this.cloudsMesh) this.cloudsMesh.visible = false;
    this.cloudsMesh.instanceMatrix.needsUpdate = true;
  }

  _syncLightingGlow() {
    const id = this.timePreset?.id || 'day';
    const isDark = id === 'night' || id === 'aurora';
    const isTwilight = id === 'dawn' || id === 'golden' || id === 'afternoon';
    const refMult = isDark ? 1.85 : isTwilight ? 1.35 : 0.65;

    this.reflectorAmberMat.emissiveIntensity = 1.15 * refMult;
    this.reflectorWhiteMat.emissiveIntensity = 1.0 * refMult;
    if (this._chevronMat) {
      this._chevronMat.emissiveIntensity = isDark ? 1.45 : isTwilight ? 0.95 : 0.35;
    }

    if (this.lampsOn) {
      this.lampBulbMat.emissiveIntensity = isDark ? 3.2 : isTwilight ? 2.1 : 1.15;
      this.lampPools.visible = true;
      this.lampPoolMat.opacity = isDark ? 0.38 : isTwilight ? 0.22 : 0.08;
    } else {
      this.lampBulbMat.emissiveIntensity = 0.06;
      this.lampPools.visible = false;
      this.lampPoolMat.opacity = 0.0;
    }

    this.gantryBeaconMat.emissiveIntensity = isDark ? 2.4 : isTwilight ? 1.4 : 0.2;
    for (const g of this._gantries) {
      g.signMat.emissiveIntensity = isDark ? 0.62 : isTwilight ? 0.38 : 0.14;
    }
  }

  applyTimePreset(preset) {
    if (!preset) return;
    this.timePreset = preset;

    this.skyUniforms.uZenith.value.setHex(preset.zenith);
    this.skyUniforms.uMid.value.setHex(preset.mid);
    this.skyUniforms.uHorizon.value.setHex(preset.horizon);
    this.skyUniforms.uSunColor.value.setHex(preset.sunColor);
    this.skyUniforms.uSunGlow.value.setHex(preset.sunGlow);
    if (Array.isArray(preset.sunDir) && preset.sunDir.length === 3) {
      this.skyUniforms.uSunDir.value.set(preset.sunDir[0], preset.sunDir[1], preset.sunDir[2]).normalize();
    }
    this.skyUniforms.uStarStrength.value = preset.starStrength ?? 0.0;
    this.skyUniforms.uAuroraStrength.value = preset.auroraStrength ?? 0.0;
    this.skyUniforms.uCloudColor.value.setHex(preset.cloudColor ?? 0xffffff);
    this.skyUniforms.uCloudOpacity.value = preset.cloudOpacity ?? 0.55;
    this.skyUniforms.uIsNight.value = preset.id === 'night' || preset.id === 'aurora' ? 1.0 : 0.0;

    this.cloudMat.color.setHex(preset.cloudColor ?? 0xffffff);
    this.cloudMat.opacity = preset.cloudOpacity ?? 0.55;
    this.lakeMat.color.setHex(preset.lakeColor ?? 0x1091db);

    if (typeof preset.lampsOn === 'boolean') {
      this.lampsOn = preset.lampsOn;
    }
    this._syncLightingGlow();
  }

  applyBlendedTime(a, b, t) {
    if (!a || !b) return;
    const cA = this._tmpColorA || (this._tmpColorA = new THREE.Color());
    const cB = this._tmpColorB || (this._tmpColorB = new THREE.Color());
    const mixU = (uni, ha, hb) => {
      cA.setHex(ha);
      cB.setHex(hb);
      uni.value.copy(cA).lerp(cB, t);
    };
    mixU(this.skyUniforms.uZenith, a.zenith, b.zenith);
    mixU(this.skyUniforms.uMid, a.mid, b.mid);
    mixU(this.skyUniforms.uHorizon, a.horizon, b.horizon);
    mixU(this.skyUniforms.uSunColor, a.sunColor, b.sunColor);
    mixU(this.skyUniforms.uSunGlow, a.sunGlow, b.sunGlow);
    mixU(this.skyUniforms.uCloudColor, a.cloudColor ?? 0xffffff, b.cloudColor ?? 0xffffff);
    this.skyUniforms.uSunDir.value
      .set(
        lerp(a.sunDir[0], b.sunDir[0], t),
        lerp(a.sunDir[1], b.sunDir[1], t),
        lerp(a.sunDir[2], b.sunDir[2], t)
      )
      .normalize();
    this.skyUniforms.uStarStrength.value = lerp(a.starStrength ?? 0, b.starStrength ?? 0, t);
    this.skyUniforms.uAuroraStrength.value = lerp(a.auroraStrength ?? 0, b.auroraStrength ?? 0, t);
    this.skyUniforms.uCloudOpacity.value = lerp(a.cloudOpacity ?? 0.55, b.cloudOpacity ?? 0.55, t);
    const nA = a.id === 'night' || a.id === 'aurora' ? 1 : 0;
    const nB = b.id === 'night' || b.id === 'aurora' ? 1 : 0;
    this.skyUniforms.uIsNight.value = lerp(nA, nB, t);

    this.cloudMat.color.copy(this.skyUniforms.uCloudColor.value);
    this.cloudMat.opacity = this.skyUniforms.uCloudOpacity.value;
    cA.setHex(a.lakeColor ?? 0x1091db);
    cB.setHex(b.lakeColor ?? 0x1091db);
    this.lakeMat.color.copy(cA).lerp(cB, t);

    const lampsShouldBeOn = (t < 0.5 ? a.lampsOn : b.lampsOn) || this.skyUniforms.uIsNight.value > 0.25;
    if (this.lampsOn !== lampsShouldBeOn) {
      this.lampsOn = lampsShouldBeOn;
      this._syncLightingGlow();
    }
  }

  setLampsOn(on) {
    this.lampsOn = Boolean(on);
    this._syncLightingGlow();
  }

  rebuildForQuality(quality) {
    if (!quality) return;
    this._buildDynamicWorld(quality);
    this._syncLightingGlow();
    this.update(this._lastCarZ || 0, this._lastDist || 0, 0);
  }

  setMap(biomeId = 'auto') {
    this.forcedBiomeId = biomeId || 'auto';
    this._lastSnapZ = null;
    this._lastBiomeKey = '';
    if (this._pineSlots) this._pineSlots.fill(null);
    if (this._cliffSlots) this._cliffSlots.fill(null);
    if (this._canopySlots) this._canopySlots.fill(null);
    if (this._flowerSlots) this._flowerSlots.fill(null);
    if (this._barnSlots) this._barnSlots.fill(null);
    if (this._summitCloudSlots) this._summitCloudSlots.fill(null);
    if (this._tunnelPortalSlots) this._tunnelPortalSlots.fill(null);
    if (this._gantries) {
      for (const g of this._gantries) g.slotIdx = null;
    }
    const fixed = this.forcedBiomeId !== 'auto' ? getBiomeById(this.forcedBiomeId) : null;
    if (fixed?.lakeColor && this.timePreset?.id !== 'night') {
      this.lakeMat.color.setHex(fixed.lakeColor);
    } else if (this.timePreset?.lakeColor) {
      this.lakeMat.color.setHex(this.timePreset.lakeColor);
    }
    this.update(this._lastCarZ || 0, this._lastDist || 0, 0);
  }

  getCurrentBiomeLabel(distanceMeters) {
    if (this.forcedBiomeId && this.forcedBiomeId !== 'auto') {
      const fixed = getBiomeById(this.forcedBiomeId);
      if (fixed) return fixed.label;
    }
    return getBiomeForDistance(Math.max(0, distanceMeters || 0)).label;
  }

  update(carZ = 0, distanceMeters = 0, dt = 0.016) {
    const safeZ = Number.isFinite(carZ) ? carZ : 0;
    const safeDist = Number.isFinite(distanceMeters) ? Math.max(0, distanceMeters) : 0;
    const safeDt = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 0;

    this._lastCarZ = safeZ;
    this._lastDist = safeDist;
    this.elapsed += safeDt;

    const carX = roadCenterX(safeZ);
    const carY = roadElevationY(safeZ);

    // Smoothly track distant mountain ring so it NEVER bobs up/down wildly at 360 km/h!
    this.skyUniforms.uTime.value = this.elapsed;
    this.skyDome.position.set(carX, carY, safeZ);
    // Sync Aerial Perspective & Planar Reflection uniforms
    this._aerialUniforms.uSunDir.value.copy(this.skyUniforms.uSunDir.value);
    this._aerialUniforms.uSunScatter.value.copy(this.skyUniforms.uSunGlow.value);
    this._aerialUniforms.uHazeColor.value.copy(this.skyUniforms.uHorizon.value);
    this._aerialUniforms.uIsNight.value = this.skyUniforms.uIsNight.value;
    this._aerialUniforms.uCarY.value = carY;
    this._aerialUniforms.uTime.value = this.elapsed;
    this._waterReflUniforms.uWaterTime.value = this.elapsed;
    this._waterReflUniforms.uWaterSunDir.value.copy(this.skyUniforms.uSunDir.value);
    this._waterReflUniforms.uWaterSunColor.value.copy(this.skyUniforms.uSunColor.value);
    const zStateNow = getZoneStateAt(safeZ);
    const flatNow = zStateNow.primary.zone === 'flower_meadow' || zStateNow.primary.zone === 'lake_causeway';
    const flatNext = zStateNow.secondary.zone === 'flower_meadow' || zStateNow.secondary.zone === 'lake_causeway';
    const plainFrac = (flatNow ? 1 - zStateNow.blend : 0) + (flatNext ? zStateNow.blend : 0);
    const targetRingY = lerp(1.0, 0.02, clamp(plainFrac, 0, 1));
    const slowScaleK = 1 - Math.exp(-0.35 * safeDt);
    this._horizonScaleY = this._horizonScaleY === undefined ? targetRingY : lerp(this._horizonScaleY, targetRingY, slowScaleK);
    const targetBaseY = carY * 0.25 - 26;
    const slowBaseK = 1 - Math.exp(-0.30 * safeDt);
    this._horizonBaseY = this._horizonBaseY === undefined ? targetBaseY : lerp(this._horizonBaseY, targetBaseY, slowBaseK);
    this.horizonRing.scale.set(1, this._horizonScaleY, 1);
    this.horizonRing.position.set(carX, this._horizonBaseY, safeZ);

    // Refresh distant horizon palette when biome segment changes
    const biomeBucket = Math.floor(safeDist / 120);
    const biomeKey = String(biomeBucket);
    if (biomeKey !== this._lastBiomeKey) {
      this._lastBiomeKey = biomeKey;
      this._updateHorizonColors(safeDist);
    }

    // Gentle animated water ripples (bump + normal)
    if (this.waterBumpTex) {
      this.waterBumpTex.offset.x = (this.waterBumpTex.offset.x + safeDt * 0.022) % 1;
      this.waterBumpTex.offset.y = (this.waterBumpTex.offset.y + safeDt * 0.048) % 1;
    }
    if (this.waterNormalTex) {
      this.waterNormalTex.offset.x = (this.waterNormalTex.offset.x + safeDt * 0.020) % 1;
      this.waterNormalTex.offset.y = (this.waterNormalTex.offset.y + safeDt * 0.045) % 1;
    }

    // Shift terrain/road/rail/lake ribbons only when crossing a segment boundary
    const snapZ = Math.floor(safeZ / this.segLen) * this.segLen;
    if (this._lastSnapZ !== snapZ) {
      this._lastSnapZ = snapZ;
      this._rebuildStrips(snapZ);
    }

    // Rolling deterministic InstancedMesh recyclers (O(newly entered slots))
    this._updateInstancedPosts(safeZ);
    this._updateInstancedLamps(safeZ);
    this._updateInstancedPines(safeZ);
    this._updateInstancedBoulders(safeZ);
    this._updateInstancedPiers(safeZ);
    this._updateInstancedTunnels(safeZ);
    this._updateInstancedCliffs(safeZ);
    this._updateInstancedArches(safeZ);
    this._updateInstancedWindFarms(safeZ);
    this._updateInstancedCanopy(safeZ);
    this._updateInstancedFlowers(safeZ);
    this._updateGantries(safeZ);
    this._updateClouds(carX, carY, safeZ);
    this._updateSummitMist(carX, safeZ);
    this._updateWeather(carX, carY, safeZ, safeDt);
  }

  _updateWeather(carX, carY, safeZ, dt) {
    if (!this.snowPoints) return;
    this._weatherTime += dt;
    const zState = getZoneStateAt(safeZ);
    const zone = zState.primary.zone;
    const inTunnel = this._isInsideTunnelSpan(zState.primary.idx, zState.localDist, 0);
    const localBiome =
      this.forcedBiomeId && this.forcedBiomeId !== 'auto'
        ? this.forcedBiomeId
        : getBiomeForDistance(Math.max(0, -safeZ)).id;

    // Snowfall only on Glacier / Cloud Summit (NO rain anywhere!)
    const targetMode = localBiome === 'glacier' || zone === 'cloud_summit' ? 'snow' : 'clear';
    this.weatherMode = targetMode;

    const snowTarget = !inTunnel && targetMode === 'snow' ? 0.85 : 0.0;
    const fade = 1 - Math.exp(-1.6 * dt);
    this.snowMat.opacity += (snowTarget - this.snowMat.opacity) * fade;
    if (this.roadMat && this.asphaltRough) this.roadMat.roughness = 1.0;

    if (this.snowMat.opacity > 0.01) {
      this.snowPoints.position.set(carX, carY, safeZ);
      const pos = this.snowPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - 4.2 * dt;
        let x = pos.getX(i) + Math.sin(this._weatherTime * 1.4 + i) * 1.6 * dt;
        if (y < -1.0) {
          y += 21.0;
          x = (hash1(i + Math.floor(this._weatherTime * 12), 315) - 0.5) * 46;
        }
        pos.setXYZ(i, x, y, pos.getZ(i));
      }
      pos.needsUpdate = true;
    }
  }

  setTunnelDark(tDark) {
    if (this._aerialUniforms) {
      this._aerialUniforms.uTunnelDark.value = Math.max(0, Math.min(1, tDark || 0));
    }
  }

  _ensureReflectionTarget(quality) {
    if (this._reflTarget) return this._reflTarget;
    const reflSize = quality?.id === 'medium' ? 384 : 512;
    this._reflTarget = new THREE.WebGLRenderTarget(reflSize, reflSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
      depthBuffer: true,
    });
    this._waterReflUniforms.uReflTex.value = this._reflTarget.texture;
    return this._reflTarget;
  }

  // Stage 6: Real-time Planar Reflection render pass for ocean / fjord lake surfaces
  renderPlanarReflection(renderer, camera, carZ, tunnelDark = 0) {
    if (!this.lakeMesh || !this.quality) return;
    if (this.quality.id === 'low' || tunnelDark > 0.72) {
      this._waterReflUniforms.uWaterActive.value = 0.0;
      return;
    }
    this._ensureReflectionTarget(this.quality);
    const wInfo = getZoneWaterInfo(carZ);
    if (!wInfo || wInfo.kind === 'none') {
      this._waterReflUniforms.uWaterActive.value = 0.0;
      return;
    }
    const wY = wInfo.worldY;
    // Skip if camera is below water plane
    if (camera.position.y <= wY + 0.15) {
      this._waterReflUniforms.uWaterActive.value = 0.0;
      return;
    }

    const rCam = this._reflCamera;
    rCam.fov = camera.fov;
    rCam.aspect = camera.aspect;
    rCam.near = camera.near;
    rCam.far = camera.far;
    rCam.updateProjectionMatrix();

    // Mirror camera position & look direction across y = wY
    this._reflTmpV.copy(camera.position);
    this._reflTmpV.y = 2 * wY - this._reflTmpV.y;
    camera.getWorldDirection(this._reflTmpDir);
    this._reflTmpDir.y = -this._reflTmpDir.y;
    this._reflTargetPt.copy(this._reflTmpV).add(this._reflTmpDir);

    rCam.position.copy(this._reflTmpV);
    rCam.up.set(0, 1, 0);
    rCam.lookAt(this._reflTargetPt);
    rCam.updateMatrixWorld(true);

    // Projective texture matrix mapping world pos -> reflection UV [0..1]
    this._reflMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this._reflMatrix.multiply(rCam.projectionMatrix);
    this._reflMatrix.multiply(rCam.matrixWorldInverse);
    this._waterReflUniforms.uWaterActive.value = 1.0;

    // Render reflected scene into offscreen HalfFloat target without re-rendering shadows
    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevClips = renderer.clippingPlanes;
    const prevLocalClip = renderer.localClippingEnabled;
    const prevLakeVis = this.lakeMesh.visible;
    const prevTone = renderer.toneMapping;

    this._reflPlane.set(new THREE.Vector3(0, 1, 0), -wY);
    this.lakeMesh.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.clippingPlanes = [this._reflPlane];
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(this._reflTarget);
    renderer.clear();
    renderer.render(this.scene, rCam);

    renderer.setRenderTarget(prevTarget);
    renderer.toneMapping = prevTone;
    renderer.clippingPlanes = prevClips;
    renderer.localClippingEnabled = prevLocalClip;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    this.lakeMesh.visible = prevLakeVis;
  }

  dispose() {
    this._clearDynamicWorld();
    const seenTex = new Set();
    disposeObjectTextures(this._rawAsphalt, seenTex);
    disposeObjectTextures(this._rawGuardrail, seenTex);
    disposeObjectTextures(this._rawTerrainDetail, seenTex);
    if (this._reflTarget) {
      this._reflTarget.dispose();
      this._reflTarget = null;
    }
    disposeObjectTextures(this._rawWaterBump, seenTex);
    disposeObjectTextures(this._rawWaterNormal, seenTex);
    disposeObjectTextures(this._cloudTex, seenTex);
    disposeObjectTextures(this._lampPoolTex, seenTex);

    const mats = [
      this.roadMat,
      this.shoulderMat,
      this.railMat,
      this.postMat,
      this.reflectorAmberMat,
      this.reflectorWhiteMat,
      this.lampPoleMat,
      this.lampBulbMat,
      this.lampPoolMat,
      this.terrainMat,
      this.lakeMat,
      this.trunkMat,
      this.foliageMat,
      this.boulderMat,
      this.cloudMat,
      this.gantrySteelMat,
      this.gantryFootingMat,
      this.gantryBeaconMat,
    ];
    for (const m of mats) {
      if (m) m.dispose();
    }

    if (this.skyDome) {
      this.skyDome.geometry.dispose();
      this.skyDome.material.dispose();
    }
    if (this.horizonRing) {
      this.horizonRing.geometry.dispose();
      this.horizonRing.material.dispose();
    }
    if (this.root.parent) {
      this.root.parent.remove(this.root);
    }
  }
}
