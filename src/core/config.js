// Shared world, road math, biome, time-of-day, quality & physics contract.
// Single source of truth imported by car, infiniteWorld, traffic, physics, ui, main.

export const ROAD_WIDTH = 14.4;
export const HALF_ROAD = ROAD_WIDTH * 0.5;
export const SHOULDER_WIDTH = 1.6;
export const GUARDRAIL_X = HALF_ROAD + SHOULDER_WIDTH + 0.15;
export const MAX_DRIVE_OFFSET = HALF_ROAD + 0.45;

// 4-lane highway centerlines (negative = oncoming left lanes, positive = player right lanes)
export const LANE_OFFSETS = [-5.0, -1.75, 1.75, 5.0];

export const GOAL_DISTANCE_METERS = 1_000_000; // 1000 km target

export const PHYSICS = {
  maxSpeed: 46,          // m/s (~165 km/h — controllable cruising & hairpin speed)
  nitroMaxSpeed: 66,     // m/s (~238 km/h)
  accel: 16,
  nitroAccel: 28,
  brakeDecel: 42,
  reverseMax: -16,
  coastDrag: 5.5,
  aeroDrag: 0.0044,
  maxSteerAngle: 0.54,
  steerSpeed: 5.6,
  nitroDrain: 24,        // %/s
  nitroRegen: 9.0,       // %/s
  crashMinSpeed: 4.5,    // touching guardrail faster than this wrecks the car
};

export const PAINT_COLORS = [
  { id: 'crimson', label: 'Đỏ Crimson', hex: 0xb31227 },
  { id: 'sapphire', label: 'Xanh Sapphire', hex: 0x0f4c9c },
  { id: 'emerald', label: 'Xanh Emerald', hex: 0x0d7a55 },
  { id: 'gold', label: 'Vàng Solar', hex: 0xd9910e },
  { id: 'pearl', label: 'Trắng Ngọc', hex: 0xe6eaf0 },
  { id: 'graphite', label: 'Xám Titan', hex: 0x3b4250 },
];

export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'Thấp',
    pixelRatio: 0.9,
    shadows: false,
    shadowMapSize: 512,
    segCount: 44,
    segLen: 12,
    terrainCols: 14,
    pineCount: 90,
    lampCount: 16,
    postCount: 48,
    boulderCount: 28,
    cloudCount: 10,
    trafficCount: 6,
    smokeCount: 20,
    sparkCount: 16,
    moteCount: 40,
    antialias: false,
  },
  medium: {
    id: 'medium',
    label: 'Trung bình',
    pixelRatio: 1.0,
    shadows: true,
    shadowMapSize: 1024,
    segCount: 64,
    segLen: 10,
    terrainCols: 20,
    pineCount: 190,
    lampCount: 24,
    postCount: 72,
    boulderCount: 48,
    cloudCount: 16,
    trafficCount: 10,
    smokeCount: 36,
    sparkCount: 28,
    moteCount: 80,
    antialias: true,
  },
  high: {
    id: 'high',
    label: 'Cao',
    pixelRatio: 1.35,
    shadows: true,
    shadowMapSize: 1536,
    segCount: 80,
    segLen: 9,
    terrainCols: 26,
    pineCount: 300,
    lampCount: 32,
    postCount: 96,
    boulderCount: 68,
    cloudCount: 22,
    trafficCount: 14,
    smokeCount: 54,
    sparkCount: 40,
    moteCount: 120,
    antialias: true,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    pixelRatio: 1.75,
    shadows: true,
    shadowMapSize: 2048,
    segCount: 96,
    segLen: 8,
    terrainCols: 32,
    pineCount: 420,
    lampCount: 40,
    postCount: 120,
    boulderCount: 90,
    cloudCount: 28,
    trafficCount: 18,
    smokeCount: 72,
    sparkCount: 56,
    moteCount: 160,
    antialias: true,
  },
};

export const TIME_PRESETS = [
  {
    id: 'dawn',
    label: 'Bình minh',
    zenith: 0x1a3060,
    mid: 0x9b6682,
    horizon: 0xffb38a,
    fogColor: 0xe6a892,
    fogDensity: 0.0019,
    sunColor: 0xffe4bd,
    sunGlow: 0xff9b66,
    sunDir: [0.52, 0.14, -0.84],
    sunIntensity: 2.8,
    hemiSky: 0xffc7a8,
    hemiGround: 0x353b4a,
    hemiIntensity: 1.1,
    exposure: 1.08,
    starStrength: 0.12,
    cloudColor: 0xffd9c4,
    cloudOpacity: 0.55,
    lakeColor: 0x35506d,
    lampsOn: true,
    headlightsOn: true,
  },
  {
    id: 'day',
    label: 'Ban ngày',
    zenith: 0x165fae,
    mid: 0x5ca4e0,
    horizon: 0xd8edff,
    fogColor: 0xc2def4,
    fogDensity: 0.0014,
    sunColor: 0xfffaf0,
    sunGlow: 0xffe8ba,
    sunDir: [0.38, 0.62, -0.68],
    sunIntensity: 3.1,
    hemiSky: 0xb0d9ff,
    hemiGround: 0x3b4e34,
    hemiIntensity: 1.25,
    exposure: 1.0,
    starStrength: 0.0,
    cloudColor: 0xffffff,
    cloudOpacity: 0.65,
    lakeColor: 0x195c8c,
    lampsOn: false,
    headlightsOn: false,
  },
  {
    id: 'golden',
    label: 'Hoàng hôn',
    zenith: 0x16244f,
    mid: 0x873f5b,
    horizon: 0xff9c4a,
    fogColor: 0xd87e52,
    fogDensity: 0.0018,
    sunColor: 0xffd28e,
    sunGlow: 0xff7b36,
    sunDir: [-0.46, 0.13, -0.88],
    sunIntensity: 3.3,
    hemiSky: 0xffa670,
    hemiGround: 0x362a33,
    hemiIntensity: 1.0,
    exposure: 1.12,
    starStrength: 0.22,
    cloudColor: 0xffc091,
    cloudOpacity: 0.58,
    lakeColor: 0x263850,
    lampsOn: true,
    headlightsOn: true,
  },
  {
    id: 'night',
    label: 'Ban đêm',
    zenith: 0x03060f,
    mid: 0x0a1530,
    horizon: 0x1a2d52,
    fogColor: 0x091124,
    fogDensity: 0.0024,
    sunColor: 0xc8deff,
    sunGlow: 0x6b8cc7,
    sunDir: [0.34, 0.38, -0.86],
    sunIntensity: 1.2,
    hemiSky: 0x4c68a8,
    hemiGround: 0x1a2236,
    hemiIntensity: 0.96,
    exposure: 1.32,
    starStrength: 1.0,
    cloudColor: 0x2e4166,
    cloudOpacity: 0.28,
    lakeColor: 0x09172e,
    lampsOn: true,
    headlightsOn: true,
  },
];

export const BIOMES = [
  {
    id: 'alpine',
    label: 'ALPINE PASS',
    shortLabel: 'Alpine',
    grass: [0.19, 0.36, 0.18],
    meadow: [0.28, 0.42, 0.20],
    rock: [0.36, 0.38, 0.42],
    snow: [0.90, 0.93, 0.97],
    foliage: 0x1b472a,
    foliageAlt: 0x245a36,
    snowShift: 0,
    lakeColor: 0x263850,
  },
  {
    id: 'autumn',
    label: 'AUTUMN RIDGE',
    shortLabel: 'Mùa thu',
    grass: [0.38, 0.33, 0.16],
    meadow: [0.54, 0.37, 0.15],
    rock: [0.38, 0.34, 0.33],
    snow: [0.89, 0.88, 0.87],
    foliage: 0x8c4218,
    foliageAlt: 0xb56d1c,
    snowShift: 4,
    lakeColor: 0x3b4859,
  },
  {
    id: 'glacier',
    label: 'GLACIER SUMMIT',
    shortLabel: 'Băng giá',
    grass: [0.46, 0.54, 0.60],
    meadow: [0.68, 0.75, 0.82],
    rock: [0.34, 0.40, 0.48],
    snow: [0.93, 0.96, 1.0],
    foliage: 0x2b4d4f,
    foliageAlt: 0x4b6e78,
    snowShift: -15,
    lakeColor: 0x1c4a6b,
  },
  {
    id: 'emerald',
    label: 'FJORD VALLEY',
    shortLabel: 'Vịnh xanh',
    grass: [0.14, 0.34, 0.24],
    meadow: [0.22, 0.40, 0.29],
    rock: [0.28, 0.32, 0.36],
    snow: [0.86, 0.91, 0.95],
    foliage: 0x154030,
    foliageAlt: 0x1f5944,
    snowShift: -2,
    lakeColor: 0x0e5e68,
  },
  {
    id: 'canyon',
    label: 'RED CANYON',
    shortLabel: 'Hẻm đỏ',
    grass: [0.62, 0.36, 0.22],
    meadow: [0.74, 0.48, 0.28],
    rock: [0.56, 0.26, 0.16],
    snow: [0.88, 0.72, 0.56],
    foliage: 0x5c6b32,
    foliageAlt: 0x7b7d3c,
    snowShift: 18,
    lakeColor: 0x1f4f63,
  },
  {
    id: 'sakura',
    label: 'SAKURA PASS',
    shortLabel: 'Anh đào',
    grass: [0.24, 0.39, 0.22],
    meadow: [0.34, 0.46, 0.28],
    rock: [0.35, 0.36, 0.40],
    snow: [0.95, 0.91, 0.94],
    foliage: 0xe68ca6,
    foliageAlt: 0xf7b9cc,
    snowShift: 2,
    lakeColor: 0x2c4a6b,
  },
];

export function getBiomeById(id) {
  return BIOMES.find((b) => b.id === id) || null;
}

export const CAMERA_MODES = ['Chase', 'Hood', 'Cockpit', 'Orbit'];

// ============================================================================
// Seeded Infinite Track & 12-Zone Landscape Director
// ============================================================================

export const ZONE_TYPES = [
  'alpine_valley',   // Classic left mountain + right valley lake
  'lake_causeway',   // #1: Bridge over water on BOTH sides + concrete piers + cap beams
  'deep_gorge',      // #3: Towering stratified rock cliffs on both sides + canyon river below
  'cliffside_drop',  // #4: High mountain ledge + sheer abyss + winding valley river far below
  'flower_meadow',   // #7: Rolling terraced lavender / rapeseed furrow meadows
  'canopy_avenue',   // #9: Symmetrical arched canopy tunnel + dappled light + dense petals
  'cloud_summit',    // #8: High-altitude alpine crest above a sea of clouds
];

export const CHUNK_LEN = 480;
const BLEND_MARGIN = 70;

function seededHash(idx, salt = 0) {
  const s = Math.sin(idx * 127.1 + salt * 311.7 + 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function getChunkMeta(chunkIdx) {
  if (chunkIdx <= 0) {
    return {
      idx: chunkIdx,
      zone: 'alpine_valley',
      track: 'sweep',
      dir: 1,
      amp: 20,
      hasTunnel: false,
      hasArch: false,
      hasWindFarm: true,
    };
  }
  const zRoll = seededHash(chunkIdx, 1);
  // Deterministic non-repeating zone selection (never same zone twice in a row)
  const prevIdx = chunkIdx - 1;
  let zoneIdx = Math.floor(zRoll * ZONE_TYPES.length) % ZONE_TYPES.length;
  if (chunkIdx > 1 && zoneIdx === Math.floor(seededHash(prevIdx, 1) * ZONE_TYPES.length) % ZONE_TYPES.length) {
    zoneIdx = (zoneIdx + 1 + Math.floor(seededHash(chunkIdx, 9) * 3)) % ZONE_TYPES.length;
  }
  const zone = ZONE_TYPES[zoneIdx];

  const dir = seededHash(chunkIdx, 3) < 0.5 ? -1 : 1;
  const amp = 26 + seededHash(chunkIdx, 4) * 20;
  const hasTunnel = zone === 'deep_gorge' && seededHash(chunkIdx, 5) < 0.55;
  const hasArch = (zone === 'lake_causeway' || zone === 'deep_gorge') && !hasTunnel && seededHash(chunkIdx, 6) < 0.65;
  const hasWindFarm = (zone === 'alpine_valley' || zone === 'flower_meadow' || zone === 'cliffside_drop') && seededHash(chunkIdx, 7) < 0.60;

  // Track shape (#10 Nitro Straight, #11 S-Curve Chicane, #12 Hairpin, plus Sweep)
  // Force straight alignment on tunnel & steel arch bridge chunks so masonry/ribs never clip curves!
  const tRoll = seededHash(chunkIdx, 2);
  let track = 'sweep';
  if (hasTunnel || hasArch) {
    track = 'straight';
  } else if (zone === 'lake_causeway') {
    track = tRoll < 0.60 ? 'straight' : 'sweep';
  } else if (zone === 'cloud_summit') {
    track = tRoll < 0.35 ? 'sweep' : tRoll < 0.70 ? 'chicane' : 'hairpin';
  } else if (tRoll < 0.24) {
    track = 'straight';
  } else if (tRoll < 0.52) {
    track = 'chicane';
  } else if (tRoll < 0.78) {
    track = 'hairpin';
  }

  return { idx: chunkIdx, zone, track, dir, amp, hasTunnel, hasArch, hasWindFarm };
}

// Gentle global macro sway (no discontinuous straightDamp — zero chunk-boundary teleports!)
function baseRoadXAndSlope(z) {
  return {
    x: Math.sin(z * 0.0021) * 24 + Math.sin(z * 0.0046 + 1.25) * 8,
    dx: Math.cos(z * 0.0021) * 24 * 0.0021 + Math.cos(z * 0.0046 + 1.25) * 8 * 0.0046,
  };
}

function segmentCurveOffsetAndSlope(z) {
  const dist = -z;
  if (dist < 140) return { x: 0, dx: 0 };
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const meta = getChunkMeta(idx);

  const pad = 40;
  const L = CHUNK_LEN - pad * 2; // 400 m smooth transition window
  if (local <= pad || local >= CHUNK_LEN - pad || meta.track === 'straight') {
    return { x: 0, dx: 0 };
  }

  const u = (local - pad) / L; // 0..1
  const s = Math.sin(Math.PI * u);
  const c = Math.cos(Math.PI * u);
  const duDz = -1 / L;

  if (meta.track === 'chicane') {
    // C2-smooth clothoid-like linked S-curve: zero curvature jump at edges!
    const A = (24 + (meta.amp - 26) * 0.5) * meta.dir; // 24..34 m
    const env = s * s * s;
    const dEnv = 3 * Math.PI * s * s * c;
    const wave = Math.sin(2 * Math.PI * u);
    const dWave = 2 * Math.PI * Math.cos(2 * Math.PI * u);
    return {
      x: A * env * wave,
      dx: A * (dEnv * wave + env * dWave) * duDz,
    };
  }
  if (meta.track === 'hairpin') {
    // C2-smooth sweeping drift bend (clearable at 120 km/h, thrilling drift at 165 km/h)
    const A = (50 + (meta.amp - 26) * 0.8) * meta.dir; // 50..66 m
    return {
      x: A * s * s * s,
      dx: A * 3 * Math.PI * s * s * c * duDz,
    };
  }
  // Sweep: fast flowing bend
  const A = (20 + (meta.amp - 26) * 0.6) * meta.dir; // 20..32 m
  return {
    x: A * s * s * s,
    dx: A * 3 * Math.PI * s * s * c * duDz,
  };
}

export function roadCenterX(z) {
  const b = baseRoadXAndSlope(z);
  const h = segmentCurveOffsetAndSlope(z);
  return b.x + h.x;
}

export function roadSlopeX(z) {
  const b = baseRoadXAndSlope(z);
  const h = segmentCurveOffsetAndSlope(z);
  return b.dx + h.dx;
}

// Predicts sharpest upcoming turn 35..170m ahead for the co-driver warning badge
export function getUpcomingTurn(z) {
  const slopeNow = roadSlopeX(z);
  let maxDelta = 0;
  let dir = 0;
  for (const ahead of [45, 80, 115, 150]) {
    const delta = roadSlopeX(z - ahead) - slopeNow;
    if (Math.abs(delta) > Math.abs(maxDelta)) {
      maxDelta = delta;
      dir = Math.sign(delta);
    }
  }
  const severity = Math.abs(maxDelta);
  if (severity < 0.34) return null;
  return {
    direction: dir < 0 ? 'left' : 'right',
    sharp: severity >= 0.62,
    severity,
  };
}

// O(1) Zone-aware C1-continuous Hermite mountain pass elevation (6..78 m relief!)
const ZONE_ELEV_BIAS = {
  lake_causeway: 4,
  flower_meadow: 16,
  canopy_avenue: 22,
  deep_gorge: 28,
  alpine_valley: 36,
  cliffside_drop: 64,
  cloud_summit: 78,
};

function rawChunkHeight(idx) {
  if (idx <= 0) return 6;
  const meta = getChunkMeta(idx);
  const zMid = -(140 + (idx - 0.5) * CHUNK_LEN);
  // Macro Cloud Summit pass wave (~3.6 km period: ~1.8 km climb + ~1.8 km plunge)
  const passWave = (Math.sin(-zMid * 0.001745 - Math.PI * 0.5) * 0.5 + 0.5) * 64;
  if (meta.zone === 'lake_causeway') return 4 + passWave * 0.12;
  if (meta.zone === 'cliffside_drop') return 46 + passWave * 0.65;
  if (meta.zone === 'cloud_summit') return 60 + passWave * 0.45;
  if (meta.hasTunnel) return 22 + passWave * 0.40;
  return (ZONE_ELEV_BIAS[meta.zone] ?? 26) * 0.45 + passWave * 0.85;
}

function smoothNodeY(idx) {
  if (idx <= 0) return 6;
  return 0.20 * rawChunkHeight(idx - 1) + 0.60 * rawChunkHeight(idx) + 0.20 * rawChunkHeight(idx + 1);
}

function boundaryKnotY(b) {
  return b <= 1 ? 6 : 0.5 * (smoothNodeY(b - 1) + smoothNodeY(b));
}

function boundaryTangentY(b) {
  if (b <= 1) return 0;
  const raw = 0.45 * (boundaryKnotY(b + 1) - boundaryKnotY(b - 1));
  const touchesTunnel = getChunkMeta(b - 1).hasTunnel || getChunkMeta(b).hasTunnel;
  const maxTan = (touchesTunnel ? 0.035 : 0.095) * CHUNK_LEN;
  return Math.max(-maxTan, Math.min(maxTan, raw));
}

function roadElevationAndSlopeY(z) {
  const dist = -z;
  if (dist < 140) return { y: 6, dyDz: 0 };
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const u = (shifted % CHUNK_LEN) / CHUNK_LEN;

  const k1 = boundaryKnotY(idx);
  const k2 = boundaryKnotY(idx + 1);
  const m1 = boundaryTangentY(idx);
  const m2 = boundaryTangentY(idx + 1);

  const u2 = u * u;
  const u3 = u2 * u;
  const archAmp = getChunkMeta(idx).zone === 'lake_causeway' ? 2.4 : 0;
  const s = Math.sin(Math.PI * u);
  const c = Math.cos(Math.PI * u);

  const y =
    (2 * u3 - 3 * u2 + 1) * k1 +
    (u3 - 2 * u2 + u) * m1 +
    (-2 * u3 + 3 * u2) * k2 +
    (u3 - u2) * m2 +
    archAmp * s * s;

  const dyDu =
    (6 * u2 - 6 * u) * k1 +
    (3 * u2 - 4 * u + 1) * m1 +
    (-6 * u2 + 6 * u) * k2 +
    (3 * u2 - 2 * u) * m2 +
    archAmp * 2 * Math.PI * s * c;

  return { y, dyDz: -dyDu / CHUNK_LEN };
}

export function roadElevationY(z) {
  return roadElevationAndSlopeY(z).y;
}

export function roadSlopeY(z) {
  return roadElevationAndSlopeY(z).dyDz;
}

// Returns true horizontal water/river datum info at z (never glued globally to cy - 2.15m!)
export function getZoneWaterInfo(z) {
  const dist = -z;
  if (dist < 140) {
    return { kind: 'lake_right', worldY: 6 - 4.2, innerLat: 16.5, outerLat: 86.0 };
  }
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const meta = getChunkMeta(idx);
  const baseMinY = Math.min(boundaryKnotY(idx), boundaryKnotY(idx + 1));

  if (meta.zone === 'lake_causeway') {
    // Constant horizontal water 5.2 m below causeway deck (deepened under steel arch span)
    return { kind: 'lake_both', worldY: baseMinY - 5.2, innerLat: -76.0, outerLat: 76.0 };
  }
  if (meta.zone === 'alpine_valley') {
    return { kind: 'lake_right', worldY: Math.min(roadElevationY(z), boundaryKnotY(idx)) - 4.2, innerLat: 16.5, outerLat: 84.0 };
  }
  if (meta.zone === 'cliffside_drop') {
    // Winding mountain river flowing 53.8 m BELOW the high cliffside ledge right inside its carved channel!
    const center = 44 + Math.sin(z * 0.011) * 10;
    return { kind: 'river', worldY: roadElevationY(z) - 53.8, innerLat: center - 12, outerLat: center + 12, center };
  }
  if (meta.zone === 'deep_gorge' && !meta.hasTunnel) {
    const center = 20 + Math.sin(z * 0.014) * 5;
    const chasm = meta.hasArch && Math.abs(local - 240) < 68;
    const drop = chasm ? 26 : 17.8;
    return { kind: 'river', worldY: roadElevationY(z) - drop, innerLat: chasm ? -58 : center - 10, outerLat: chasm ? 58 : center + 10, center };
  }
  return { kind: 'none', worldY: -999, innerLat: 0, outerLat: 0 };
}

export function getArchChasmFactor(z) {
  const dist = -z;
  if (dist < 140) return 0;
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const meta = getChunkMeta(idx);
  if (!meta.hasArch) return 0;
  const d = Math.abs(local - 240);
  if (d >= 72) return 0;
  // Full deep chasm across |local - 240| < 48, smooth cliff abutment transition 48..72
  return 1 - smoothstep(46, 72, d);
}

export function getBiomeForDistance(distMeters) {
  const idx = Math.floor(Math.max(0, distMeters) / 1500) % BIOMES.length;
  return BIOMES[idx];
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Returns current chunk meta + smooth blend weights between adjacent chunks
export function getZoneStateAt(z) {
  const dist = -z;
  if (dist < 140) {
    const m0 = getChunkMeta(0);
    return { primary: m0, secondary: m0, blend: 0, localDist: dist };
  }
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const primary = getChunkMeta(idx);
  if (local < BLEND_MARGIN) {
    const prev = getChunkMeta(idx - 1);
    const t = smoothstep(0, BLEND_MARGIN, local);
    return { primary, secondary: prev, blend: 1 - t, localDist: local };
  }
  if (local > CHUNK_LEN - BLEND_MARGIN) {
    const next = getChunkMeta(idx + 1);
    const t = smoothstep(CHUNK_LEN - BLEND_MARGIN, CHUNK_LEN, local);
    return { primary, secondary: next, blend: t, localDist: local };
  }
  return { primary, secondary: primary, blend: 0, localDist: local };
}

export function getZoneLabel(z) {
  const { primary, localDist } = getZoneStateAt(z);
  if (primary.hasTunnel && localDist > 110 && localDist < CHUNK_LEN - 110) return 'TUNNEL';
  const map = {
    alpine_valley: 'VALLEY',
    lake_causeway: 'CAUSEWAY',
    deep_gorge: 'GORGE',
    cliffside_drop: 'CLIFFSIDE',
    flower_meadow: 'MEADOW',
    canopy_avenue: 'CANOPY',
    cloud_summit: 'SUMMIT',
  };
  return map[primary.zone] || 'HIGHWAY';
}

// Domain-warped 4-octave ridged multifractal terrain
function ridgedNoise(x, z) {
  const wx = x + Math.sin(z * 0.015) * 18;
  const wz = z + Math.cos(x * 0.013) * 18;
  const o1 = 1.0 - Math.abs(Math.sin(wz * 0.0105 + wx * 0.0135));
  const o2 = 1.0 - Math.abs(Math.cos(wz * 0.022 - wx * 0.024 + 1.35));
  const o3 = 1.0 - Math.abs(Math.sin(wz * 0.047 + wx * 0.041 + 2.8));
  const o4 = 1.0 - Math.abs(Math.cos(wz * 0.095 - wx * 0.088 + 0.7));
  return (o1 * o1 * 0.50) + (o2 * o2 * 0.28) + (o3 * o3 * 0.14) + (o4 * o4 * 0.08);
}

function sampleZoneHeight(zone, lateral, z, ridge, gully, spur, meta) {
  const absLat = Math.abs(lateral);
  const d = absLat - (GUARDRAIL_X + 0.25);

  if (zone === 'lake_causeway') {
    // Deep lake bed under both sides of the bridge, distant peaks rising beyond ±76m
    if (d < 68) return -9.2 + Math.sin(d * 0.09) * 0.4;
    const far = d - 68;
    return -7.0 + smoothstep(0, 26, far) * 18 + Math.pow(Math.min(1, far / 130), 1.3) * (48 + ridge * 92);
  }

  if (zone === 'deep_gorge') {
    if (meta && meta.hasTunnel) {
      // Rising mountain flanks framing the tunnel portal cleanly
      const flank = smoothstep(0.5, 16, d);
      return flank * (18 + ridge * 28) + Math.pow(Math.min(1, d / 95), 1.2) * (48 + ridge * 92);
    }
    // Asymmetric real gorge (Taroko / Verdon): towering cliff on left, river canyon bench on right -> towering wall
    if (lateral < 0) {
      const sheer = smoothstep(1.5, 10.5, d);
      const wall = sheer * (34 + ridge * 26 + gully * 6);
      const upper = Math.pow(Math.min(1, d / 90), 1.15) * (48 + ridge * 96 + spur * 34);
      return wall + upper - 0.1;
    }
    // Right side drops into roaring canyon river (-18..-22m) then soars back up into opposite canyon cliff!
    if (d < 4.5) return -0.5 - (d / 4.5) * 14.5;
    if (d < 22) return -19.5 + Math.sin((d - 12) * 0.25) * 1.6 + ridge * 1.5;
    const opp = d - 22;
    return -18.5 + smoothstep(0, 14, opp) * 52 + Math.pow(Math.min(1, opp / 95), 1.18) * (48 + ridge * 92);
  }

  if (zone === 'cliffside_drop') {
    if (lateral < 0) {
      // Steep rock-cut mountain wall soaring right above retaining wall on the left
      const cut = smoothstep(0.4, 8.5, d);
      return cut * (14 + ridge * 20) + Math.pow(Math.min(1, d / 115), 1.25) * (58 + ridge * 110);
    }
    // Dramatic Amalfi / Trollstigen 55m plunging abyss down to a winding valley river!
    if (d < 20) {
      const t = d / 20;
      return -0.5 - Math.pow(t, 0.85) * 53.0 + ridge * 3.0 * t;
    }
    if (d < 62) {
      // Wide valley floor cradling the meandering river at ~-52m
      const riverCenter = 35 + Math.sin(z * 0.011) * 10;
      const distR = Math.abs(d - riverCenter);
      const bankMask = smoothstep(8.5, 13.5, distR);
      const channel = distR < 13.5 ? -5.5 * (1 - bankMask) : 0;
      return -52.5 + channel + ridge * 2.4 * bankMask;
    }
    const far = d - 62;
    return -51.0 + smoothstep(0, 22, far) * 24 + Math.pow(Math.min(1, far / 120), 1.22) * (95 + ridge * 110);
  }

  if (zone === 'cloud_summit') {
    // High exposed alpine spine dropping steeply on both sides into the sea-of-clouds basin!
    if (d < 5) return -0.2 - (d / 5) * 3.8;
    if (d < 65) return -4.0 - Math.min(34, (d - 5) * 0.65) + ridge * 4.2;
    const far = d - 65;
    // Distant island peaks poking cleanly above the cloud inversion layer
    return -32 + Math.pow(Math.min(1, far / 135), 1.25) * (62 + ridge * 105 + spur * 38);
  }

  if (zone === 'flower_meadow') {
    // Gentle rolling terraced hillsides sweeping across Valensole / Furano / Luoping vistas
    const roll = smoothstep(0, 18, d) * (2.5 + ridge * 12.0 + gully * 4.5);
    const far = Math.max(0, d - 58);
    return roll + Math.pow(Math.min(1, far / 145), 1.4) * (36 + ridge * 82) - 0.1;
  }

  if (zone === 'canopy_avenue') {
    // Soft low wooded banks hugging both sides of the highway
    const bank = smoothstep(0, 14, d) * (2.4 + ridge * 7.2);
    const far = Math.max(0, d - 42);
    return bank + Math.pow(Math.min(1, far / 150), 1.4) * (32 + ridge * 74) - 0.1;
  }

  // Default: alpine_valley (left mountain wall + right lake basin -> far snowy peaks)
  if (lateral < 0) {
    const shoulder = smoothstep(0, 14, d);
    const foothill = shoulder * (2.6 + ridge * 9.5 + gully * 2.5);
    const peak = Math.pow(Math.min(1, d / 155), 1.35) * (36 + ridge * 102 + spur * 48);
    return foothill + peak - 0.1;
  }
  if (d < 11) {
    const t = d / 11;
    return -0.06 - t * 3.8 + ridge * 0.45 * t;
  }
  if (d < 74) {
    return -6.5 + Math.sin(d * 0.09) * 0.35;
  }
  const far = d - 74;
  const blend = smoothstep(0, 24, far);
  const peak = Math.pow(Math.min(1, far / 128), 1.28) * (46 + ridge * 108 + spur * 46);
  return -4.2 + blend * 12.0 + peak;
}

export function sampleTerrainOffsetY(lateral, z) {
  const absLat = Math.abs(lateral);
  if (absLat <= GUARDRAIL_X + 0.25) return -0.04;

  const ridge = ridgedNoise(lateral, z);
  const gully = Math.sin(z * 0.018 + lateral * 0.025) * 0.5 + 0.5;
  const spur = Math.pow(1.0 - Math.abs(Math.sin(z * 0.0058 + lateral * 0.0072)), 1.6);

  const { primary, secondary, blend } = getZoneStateAt(z);
  const y1 = sampleZoneHeight(primary.zone, lateral, z, ridge, gully, spur, primary);
  let y = y1;
  if (blend > 0.001 && primary.zone !== secondary.zone) {
    const y2 = sampleZoneHeight(secondary.zone, lateral, z, ridge, gully, spur, secondary);
    y = y1 + (y2 - y1) * blend;
  }

  // Carve a genuine deep canyon/river chasm directly beneath Steel Arch Bridges!
  const chasm = getArchChasmFactor(z);
  if (chasm > 0.001 && absLat < 96) {
    const latFade = 1 - smoothstep(66, 96, absLat);
    const k = chasm * latFade;
    const chasmFloor = -34.0 + Math.sin(lateral * 0.08) * 1.4;
    y = y + (chasmFloor - y) * k;
  }
  return y;
}

export function detectDefaultQuality() {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) return 'low';
  return 'medium';
}
