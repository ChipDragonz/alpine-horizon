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
  'lake_causeway',   // #1: Bridge over water on BOTH sides + concrete piers
  'deep_gorge',      // #3: Towering rock cliffs rising steeply on BOTH sides
  'cliffside_drop',  // #4: Left mountain wall + right dramatic abyssal valley drop
  'flower_meadow',   // #7: Rolling terraced lavender / rapeseed-gold meadows
  'canopy_avenue',   // #9: Lush close-lined canopy avenue + falling petals/leaves
];

const CHUNK_LEN = 480;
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

  // Track shape (#10 Nitro Straight, #11 S-Curve Chicane, #12 Hairpin, plus Sweep)
  const tRoll = seededHash(chunkIdx, 2);
  let track = 'sweep';
  if (zone === 'lake_causeway') {
    track = tRoll < 0.55 ? 'straight' : 'sweep';
  } else if (tRoll < 0.24) {
    track = 'straight';
  } else if (tRoll < 0.52) {
    track = 'chicane';
  } else if (tRoll < 0.78) {
    track = 'hairpin';
  }

  const dir = seededHash(chunkIdx, 3) < 0.5 ? -1 : 1;
  const amp = 26 + seededHash(chunkIdx, 4) * 20;
  const hasTunnel = zone === 'deep_gorge' && seededHash(chunkIdx, 5) < 0.55;
  const hasArch = (zone === 'lake_causeway' || zone === 'deep_gorge') && !hasTunnel && seededHash(chunkIdx, 6) < 0.65;
  const hasWindFarm = (zone === 'alpine_valley' || zone === 'flower_meadow' || zone === 'cliffside_drop') && seededHash(chunkIdx, 7) < 0.58;

  return { idx: chunkIdx, zone, track, dir, amp, hasTunnel, hasArch, hasWindFarm };
}

function segmentCurveOffsetAndSlope(z) {
  const dist = -z;
  if (dist < 140) return { x: 0, dx: 0 };
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const meta = getChunkMeta(idx);

  // Active curve sits inside 75..405m of each 480m chunk so chunk boundaries always have 0 slope!
  const pad = 75;
  const activeLen = CHUNK_LEN - pad * 2;
  if (local <= pad || local >= CHUNK_LEN - pad) return { x: 0, dx: 0 };

  const u = (local - pad) / activeLen; // 0..1
  if (meta.track === 'straight') {
    return { x: 0, dx: 0 };
  }
  if (meta.track === 'chicane') {
    // Smooth, driveable 1-cycle S-bend (no violent Z-shaped kinks!)
    const env = Math.sin(Math.PI * u);
    const wave = Math.sin(2 * Math.PI * u);
    const dEnv = Math.PI * Math.cos(Math.PI * u);
    const dWave = 2 * Math.PI * Math.cos(2 * Math.PI * u);
    const amp = meta.amp * 0.36 * meta.dir;
    const x = amp * env * env * wave;
    const du = 1 / activeLen;
    const dxDist = amp * (2 * env * dEnv * wave + env * env * dWave) * du;
    return { x, dx: -dxDist };
  }
  if (meta.track === 'hairpin') {
    const s = Math.sin(Math.PI * u);
    const c = Math.cos(Math.PI * u);
    const amp = meta.amp * 0.62 * meta.dir;
    const x = amp * s * s;
    const dxDist = amp * (2 * Math.PI / activeLen) * s * c;
    return { x, dx: -dxDist };
  }
  // Sweep
  const s = Math.sin(Math.PI * u);
  const c = Math.cos(Math.PI * u);
  const amp = meta.amp * 0.38 * meta.dir;
  const x = amp * s * s;
  const dxDist = amp * (2 * Math.PI / activeLen) * s * c;
  return { x, dx: -dxDist };
}

export function roadCenterX(z) {
  const h = segmentCurveOffsetAndSlope(z);
  const dist = -z;
  const idx = dist < 140 ? 0 : Math.floor((dist - 140) / CHUNK_LEN) + 1;
  const meta = getChunkMeta(idx);
  // Damp base sine curves during Nitro Straight chunks so straights feel genuinely straight & fast!
  const straightDamp = meta.track === 'straight' ? 0.25 : 1.0;
  return (
    (Math.sin(z * 0.0029) * 32 + Math.sin(z * 0.0067 + 1.25) * 12) * straightDamp +
    h.x
  );
}

export function roadSlopeX(z) {
  const h = segmentCurveOffsetAndSlope(z);
  const dist = -z;
  const idx = dist < 140 ? 0 : Math.floor((dist - 140) / CHUNK_LEN) + 1;
  const meta = getChunkMeta(idx);
  const straightDamp = meta.track === 'straight' ? 0.25 : 1.0;
  return (
    (Math.cos(z * 0.0029) * 32 * 0.0029 + Math.cos(z * 0.0067 + 1.25) * 12 * 0.0067) * straightDamp +
    h.dx
  );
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

export function roadElevationY(z) {
  return (
    Math.sin(z * 0.0034 + 0.3) * 8.5 +
    Math.sin(z * 0.0085 + 2.1) * 3.2
  );
}

export function roadSlopeY(z) {
  return (
    Math.cos(z * 0.0034 + 0.3) * 8.5 * 0.0034 +
    Math.cos(z * 0.0085 + 2.1) * 3.2 * 0.0085
  );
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

function sampleZoneHeight(zone, lateral, z, ridge, gully, spur) {
  const absLat = Math.abs(lateral);
  const d = absLat - (GUARDRAIL_X + 0.25);

  if (zone === 'lake_causeway') {
    // Water under both sides of the bridge, distant peaks rising way out beyond ±75m!
    if (d < 68) return -3.4 + Math.sin(d * 0.08) * 0.25;
    const far = d - 68;
    return -2.4 + smoothstep(0, 26, far) * 12 + Math.pow(Math.min(1, far / 130), 1.3) * (46 + ridge * 92);
  }

  if (zone === 'deep_gorge') {
    // True sheer vertical rock cliffs rising steeply right beside the highway on BOTH sides!
    const sheer = smoothstep(0.4, 5.5, d);
    const wall = sheer * (28 + ridge * 24 + gully * 6);
    const upper = Math.pow(Math.min(1, d / 95), 1.15) * (42 + ridge * 92 + spur * 34);
    return wall + upper - 0.1;
  }

  if (zone === 'cliffside_drop') {
    if (lateral < 0) {
      const shoulder = smoothstep(0, 9, d);
      return shoulder * (6 + ridge * 14) + Math.pow(Math.min(1, d / 130), 1.3) * (48 + ridge * 105);
    }
    // Sheer dramatic alpine abyss drop on the right side!
    if (d < 4.5) return -0.15 - (d / 4.5) * 3.5;
    if (d < 95) return -4.2 - Math.min(22, (d - 4.5) * 0.35) + ridge * 3.2;
    const far = d - 95;
    return -22 + Math.pow(Math.min(1, far / 140), 1.25) * (62 + ridge * 95);
  }

  if (zone === 'flower_meadow') {
    // Gentle rolling terraced hillsides on both sides transitioning to distant peaks
    const roll = smoothstep(0, 18, d) * (1.8 + ridge * 7.5 + gully * 3.5);
    const far = Math.max(0, d - 55);
    return roll + Math.pow(Math.min(1, far / 145), 1.45) * (32 + ridge * 76) - 0.1;
  }

  if (zone === 'canopy_avenue') {
    // Soft low forested banks hugging both sides of the highway
    const bank = smoothstep(0, 14, d) * (2.2 + ridge * 6.5);
    const far = Math.max(0, d - 42);
    return bank + Math.pow(Math.min(1, far / 150), 1.4) * (28 + ridge * 68) - 0.1;
  }

  // Default: alpine_valley (left mountain wall + right lake basin -> far snowy peaks)
  if (lateral < 0) {
    const shoulder = smoothstep(0, 14, d);
    const foothill = shoulder * (2.6 + ridge * 9.5 + gully * 2.5);
    const peak = Math.pow(Math.min(1, d / 155), 1.35) * (34 + ridge * 98 + spur * 48);
    return foothill + peak - 0.1;
  }
  if (d < 11) {
    const t = d / 11;
    return -0.06 - t * 2.15 + ridge * 0.45 * t;
  }
  if (d < 74) {
    return -3.25 + Math.sin(d * 0.09) * 0.28;
  }
  const far = d - 74;
  const blend = smoothstep(0, 24, far);
  const peak = Math.pow(Math.min(1, far / 128), 1.28) * (44 + ridge * 106 + spur * 46);
  return -2.2 + blend * 10.0 + peak;
}

export function sampleTerrainOffsetY(lateral, z) {
  const absLat = Math.abs(lateral);
  if (absLat <= GUARDRAIL_X + 0.25) return -0.04;

  const ridge = ridgedNoise(lateral, z);
  const gully = Math.sin(z * 0.018 + lateral * 0.025) * 0.5 + 0.5;
  const spur = Math.pow(1.0 - Math.abs(Math.sin(z * 0.0058 + lateral * 0.0072)), 1.6);

  const { primary, secondary, blend } = getZoneStateAt(z);
  const y1 = sampleZoneHeight(primary.zone, lateral, z, ridge, gully, spur);
  if (blend <= 0.001 || primary.zone === secondary.zone) return y1;
  const y2 = sampleZoneHeight(secondary.zone, lateral, z, ridge, gully, spur);
  return y1 + (y2 - y1) * blend;
}

export function detectDefaultQuality() {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) return 'low';
  return 'medium';
}
