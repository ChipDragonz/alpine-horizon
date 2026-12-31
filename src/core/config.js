// Shared world, road math, biome, time-of-day, quality & physics contract.
// Single source of truth imported by car, infiniteWorld, traffic, physics, ui, main.

export const ROAD_WIDTH = 14.4;
export const HALF_ROAD = ROAD_WIDTH * 0.5;
export const SHOULDER_WIDTH = 1.6;
export const GUARDRAIL_X = HALF_ROAD + SHOULDER_WIDTH + 0.15;
export const MAX_DRIVE_OFFSET = HALF_ROAD + 0.45;

// 4-lane highway centerlines (negative = oncoming left lanes, positive = player right lanes)
export const LANE_OFFSETS = [-5.0, -1.75, 1.75, 5.0];

export const GOAL_DISTANCE_METERS = 1_000_000; // 1000 km endless alpine challenge

export const PHYSICS = {
  maxSpeed: 50,          // m/s (~180 km/h normal cruising)
  nitroMaxSpeed: 100,    // m/s (~360 km/h exhilarating upper cap)
  accel: 17,
  nitroAccel: 22,
  brakeDecel: 46,
  reverseMax: -16,
  coastDrag: 6.2,
  aeroDrag: 0.0046,
  maxSteerAngle: 0.54,
  steerSpeed: 5.6,
  nitroDrain: 0,         // infinite nitro!
  nitroRegen: 100,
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
    id: 'clear',
    label: 'Quang đãng',
    zenith: 0x0a49b8,
    mid: 0x3592f0,
    horizon: 0xbfe8ff,
    fogColor: 0x99d2f7,
    fogDensity: 0.00055,
    sunColor: 0xfffaf0,
    sunGlow: 0xffe8a3,
    sunDir: [0.34, 0.70, -0.63],
    sunIntensity: 3.4,
    hemiSky: 0x9ad4ff,
    hemiGround: 0x3b5232,
    hemiIntensity: 1.28,
    exposure: 1.02,
    starStrength: 0.0,
    auroraStrength: 0.0,
    cloudColor: 0xffffff,
    cloudOpacity: 0.0, // Truly crystal-clear cloudless sky!
    lakeColor: 0x0a98eb,
    lampsOn: false,
    headlightsOn: false,
  },
  {
    id: 'cloudy',
    label: 'Nhiều mây',
    zenith: 0x225a9c,
    mid: 0x6299cf,
    horizon: 0xd4e8fa,
    fogColor: 0xb8d4ed,
    fogDensity: 0.00072,
    sunColor: 0xfff5e6,
    sunGlow: 0xffe4c4,
    sunDir: [0.46, 0.56, -0.69],
    sunIntensity: 2.8,
    hemiSky: 0xc2def7,
    hemiGround: 0x3d4d3a,
    hemiIntensity: 1.32,
    exposure: 1.00,
    starStrength: 0.0,
    auroraStrength: 0.0,
    cloudColor: 0xf4f8fc,
    cloudOpacity: 0.94, // Rich lush billowing clouds!
    lakeColor: 0x1678ba,
    lampsOn: false,
    headlightsOn: false,
  },
  {
    id: 'afternoon',
    label: 'Chiều tà',
    zenith: 0x184894,
    mid: 0x6880b8,
    horizon: 0xffc88a,
    fogColor: 0xe6b485,
    fogDensity: 0.00072,
    sunColor: 0xffde9e,
    sunGlow: 0xffaa52,
    sunDir: [-0.42, 0.30, -0.86],
    sunIntensity: 3.3,
    hemiSky: 0xffd09c,
    hemiGround: 0x3e3b30,
    hemiIntensity: 1.12,
    exposure: 1.06,
    starStrength: 0.0,
    auroraStrength: 0.0,
    cloudColor: 0xffe2ba,
    cloudOpacity: 0.38,
    lakeColor: 0x107ec2,
    lampsOn: false,
    headlightsOn: false,
  },
  {
    id: 'golden',
    label: 'Hoàng hôn',
    zenith: 0x142266,
    mid: 0xa6385e,
    horizon: 0xff8230,
    fogColor: 0xd96e3f,
    fogDensity: 0.00080,
    sunColor: 0xffc873,
    sunGlow: 0xff5f1f,
    sunDir: [-0.52, 0.12, -0.85],
    sunIntensity: 3.2,
    hemiSky: 0xff9a5e,
    hemiGround: 0x382834,
    hemiIntensity: 1.02,
    exposure: 1.12,
    starStrength: 0.25,
    auroraStrength: 0.0,
    cloudColor: 0xffb37a,
    cloudOpacity: 0.62,
    lakeColor: 0x0e6fb3,
    lampsOn: true,
    headlightsOn: true,
  },
  {
    id: 'night',
    label: 'Ánh trăng',
    zenith: 0x020618,
    mid: 0x081a3e,
    horizon: 0x193469,
    fogColor: 0x0a1836,
    fogDensity: 0.00095,
    sunColor: 0xd9ebff,
    sunGlow: 0x628cd9,
    sunDir: [0.36, 0.44, -0.82],
    sunIntensity: 1.4,
    hemiSky: 0x567ac2,
    hemiGround: 0x18243a,
    hemiIntensity: 1.06,
    exposure: 1.36,
    starStrength: 1.0,
    auroraStrength: 0.0,
    cloudColor: 0x324c78,
    cloudOpacity: 0.08,
    lakeColor: 0x0c4478,
    lampsOn: true,
    headlightsOn: true,
  },
  {
    id: 'aurora',
    label: 'Cực quang',
    zenith: 0x02081a,
    mid: 0x062138,
    horizon: 0x0f3b4f,
    fogColor: 0x071f2e,
    fogDensity: 0.00088,
    sunColor: 0x9ef7e4,
    sunGlow: 0x26d99a,
    sunDir: [0.38, 0.42, -0.82],
    sunIntensity: 1.5,
    hemiSky: 0x39b89c,
    hemiGround: 0x10212b,
    hemiIntensity: 1.12,
    exposure: 1.38,
    starStrength: 1.0,
    auroraStrength: 1.0, // Shimmering green/teal/violet Aurora Borealis!
    cloudColor: 0x1a404f,
    cloudOpacity: 0.0,
    lakeColor: 0x0b5770,
    lampsOn: true,
    headlightsOn: true,
  },
];

export const BIOMES = [
  {
    id: 'alpine',
    label: 'ALPINE PASS',
    shortLabel: 'Alpine',
    grass: [0.16, 0.34, 0.14],
    meadow: [0.24, 0.40, 0.17],
    rock: [0.26, 0.27, 0.30],
    snow: [0.88, 0.91, 0.95],
    foliage: 0x1b472a,
    foliageAlt: 0x245a36,
    snowShift: 18,
    lakeColor: 0x1080c4,
  },
  {
    id: 'autumn',
    label: 'AUTUMN RIDGE',
    shortLabel: 'Mùa thu',
    grass: [0.36, 0.31, 0.14],
    meadow: [0.50, 0.34, 0.13],
    rock: [0.32, 0.27, 0.25],
    snow: [0.88, 0.86, 0.84],
    foliage: 0x8c4218,
    foliageAlt: 0xb56d1c,
    snowShift: 22,
    lakeColor: 0x1278b0,
  },
  {
    id: 'glacier',
    label: 'GLACIER SUMMIT',
    shortLabel: 'Băng giá',
    grass: [0.36, 0.44, 0.50],
    meadow: [0.52, 0.60, 0.68],
    rock: [0.26, 0.32, 0.40],
    snow: [0.92, 0.96, 1.0],
    foliage: 0x2b4d4f,
    foliageAlt: 0x4b6e78,
    snowShift: -6,
    lakeColor: 0x0e8fc7,
  },
  {
    id: 'emerald',
    label: 'FJORD VALLEY',
    shortLabel: 'Vịnh xanh',
    grass: [0.12, 0.32, 0.20],
    meadow: [0.19, 0.38, 0.25],
    rock: [0.22, 0.25, 0.29],
    snow: [0.86, 0.90, 0.94],
    foliage: 0x154030,
    foliageAlt: 0x1f5944,
    snowShift: 14,
    lakeColor: 0x0b96a8,
  },
  {
    id: 'canyon',
    label: 'RED CANYON',
    shortLabel: 'Hẻm đỏ',
    grass: [0.56, 0.32, 0.19],
    meadow: [0.68, 0.43, 0.24],
    rock: [0.46, 0.21, 0.13],
    snow: [0.86, 0.70, 0.54],
    foliage: 0x5c6b32,
    foliageAlt: 0x7b7d3c,
    snowShift: 28,
    lakeColor: 0x1284b5,
  },
  {
    id: 'sakura',
    label: 'SAKURA PASS',
    shortLabel: 'Anh đào',
    grass: [0.20, 0.36, 0.18],
    meadow: [0.30, 0.44, 0.24],
    rock: [0.27, 0.27, 0.31],
    snow: [0.92, 0.89, 0.92],
    foliage: 0xe68ca6,
    foliageAlt: 0xf7b9cc,
    snowShift: 16,
    lakeColor: 0x1680c4,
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

export const CHUNK_LEN = 960;
export const TUNNEL_START = 120;
export const TUNNEL_END = 840;
export const ARCH_CENTER = CHUNK_LEN * 0.5;
export const ARCH_SPAN_HALF = 105;
export const ARCH_CAMBER_AMP = 18.0;
const BLEND_MARGIN = 110;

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
  const rawZoneIdx = (k) => {
    if (k <= 0) return 0;
    let zi = Math.floor(seededHash(k, 1) * ZONE_TYPES.length) % ZONE_TYPES.length;
    if (k > 1 && zi === Math.floor(seededHash(k - 1, 1) * ZONE_TYPES.length) % ZONE_TYPES.length) {
      zi = (zi + 1 + Math.floor(seededHash(k, 9) * 3)) % ZONE_TYPES.length;
    }
    return zi;
  };
  const isRawMegaTunnel = (k) =>
    k >= 1 && ZONE_TYPES[rawZoneIdx(k)] === 'deep_gorge' && seededHash(k, 5) < 0.65 && seededHash(k, 11) < 0.55;
  const isRawOceanBridge = (k) =>
    k >= 1 && ZONE_TYPES[rawZoneIdx(k)] === 'lake_causeway' && seededHash(k, 13) < 0.52;

  let zone = ZONE_TYPES[rawZoneIdx(chunkIdx)];
  let hasTunnel = zone === 'deep_gorge' && seededHash(chunkIdx, 5) < 0.65;
  let isOceanBridge = zone === 'lake_causeway' && seededHash(chunkIdx, 13) < 0.52;

  // Continue multi-km mega-tunnels (1.7..2.7 km) & multi-km ocean bridges (1.9..2.9 km) seamlessly!
  if (isRawMegaTunnel(chunkIdx - 1) || (isRawMegaTunnel(chunkIdx - 2) && seededHash(chunkIdx - 2, 12) < 0.45)) {
    zone = 'deep_gorge';
    hasTunnel = true;
    isOceanBridge = false;
  } else if (isRawOceanBridge(chunkIdx - 1) || (isRawOceanBridge(chunkIdx - 2) && seededHash(chunkIdx - 2, 14) < 0.5)) {
    zone = 'lake_causeway';
    isOceanBridge = true;
    hasTunnel = false;
  }

  const dir = seededHash(chunkIdx, 3) < 0.5 ? -1 : 1;
  const amp = 26 + seededHash(chunkIdx, 4) * 20;
  const tunnelLenChunks = hasTunnel ? (seededHash(chunkIdx, 11) < 0.55 ? 2 : 1) : 0;
  const bridgeLenChunks = isOceanBridge ? (seededHash(chunkIdx, 14) < 0.5 ? 3 : 2) : 1;
  const hasArch = (zone === 'lake_causeway' || zone === 'deep_gorge') && !hasTunnel && !isOceanBridge && seededHash(chunkIdx, 6) < 0.70;
  const archShort = hasArch && seededHash(chunkIdx, 15) < 0.45;
  const hasWindFarm = (zone === 'alpine_valley' || zone === 'flower_meadow' || zone === 'cliffside_drop') && seededHash(chunkIdx, 7) < 0.60;

  // Track shape (#10 Nitro Straight, #11 S-Curve Chicane, #12 Hairpin, plus Sweep)
  // Force straight alignment on tunnel & steel arch bridge chunks so masonry/ribs never clip curves!
  const tRoll = seededHash(chunkIdx, 2);
  let track = 'sweep';
  if (hasTunnel || hasArch || isOceanBridge) {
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

  return { idx: chunkIdx, zone, track, dir, amp, hasTunnel, tunnelLenChunks, hasArch, archShort, isOceanBridge, bridgeLenChunks, hasWindFarm };
}

// Single source of truth for multi-chunk mega-tunnel continuity (no fake mid-tunnel portals!)
export function getTunnelSpan(chunkIdx) {
  if (chunkIdx <= 0) return { active: false, start: TUNNEL_START, end: TUNNEL_END, isStart: false, isEnd: false };
  const m = getChunkMeta(chunkIdx);
  if (!m.hasTunnel) return { active: false, start: TUNNEL_START, end: TUNNEL_END, isStart: false, isEnd: false };
  const prevHas = chunkIdx > 1 && getChunkMeta(chunkIdx - 1).hasTunnel;
  const nextHas = getChunkMeta(chunkIdx + 1).hasTunnel;
  return {
    active: true,
    start: prevHas ? 0 : TUNNEL_START,
    end: nextHas ? CHUNK_LEN : TUNNEL_END,
    isStart: !prevHas,
    isEnd: !nextHas,
  };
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

// Exact smoothstep derivative wrt t
function dSmoothstep(e0, e1, x) {
  if (x <= e0 || x >= e1) return 0;
  const t = (x - e0) / (e1 - e0);
  return (6 * t * (1 - t)) / (e1 - e0);
}

// Smooth mask: 1.0 inside bored tunnel (dead straight x=0, dx=0!), gently easing 0<->1 over 240m outside portals
function tunnelStraightMask(z) {
  const dist = -z;
  if (dist < 140) return { k: 0, dkDz: 0 };
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const local = shifted % CHUNK_LEN;
  const ts = getTunnelSpan(idx);
  if (!ts.active) {
    return { k: 0, dkDz: 0 };
  }
  // Inside tunnel chunk (guarantee dead straight x=0, dx=0 throughout entire multi-km bore!)
  // Ramps 0->1 inside 0..TUNNEL_START (120m) and 1->0 inside TUNNEL_END..CHUNK_LEN (120m) -> ZERO boundary step!
  const inRamp = ts.isStart ? smoothstep(0, ts.start, local) : 1.0;
  const dIn = ts.isStart ? dSmoothstep(0, ts.start, local) : 0;
  const outRamp = ts.isEnd ? 1 - smoothstep(ts.end, CHUNK_LEN, local) : 1.0;
  const dOut = ts.isEnd ? -dSmoothstep(ts.end, CHUNK_LEN, local) : 0;
  return { k: inRamp * outRamp, dkDz: -(dIn * outRamp + inRamp * dOut) };
}

export function roadCenterX(z) {
  const b = baseRoadXAndSlope(z);
  const h = segmentCurveOffsetAndSlope(z);
  const m = tunnelStraightMask(z);
  return b.x * (1 - m.k) + h.x;
}

export function roadSlopeX(z) {
  const b = baseRoadXAndSlope(z);
  const h = segmentCurveOffsetAndSlope(z);
  const m = tunnelStraightMask(z);
  return b.dx * (1 - m.k) - b.x * m.dkDz + h.dx;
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

// O(1) Zone-aware C1-continuous Hermite mountain pass elevation (6..118 m dramatic real grades!)
const ZONE_ELEV_BIAS = {
  lake_causeway: 4,
  flower_meadow: 22,
  canopy_avenue: 36,
  deep_gorge: 44,
  alpine_valley: 64,
  cliffside_drop: 138,
  cloud_summit: 175,
};

function rawChunkHeight(idx) {
  if (idx <= 0) return 6;
  const meta = getChunkMeta(idx);
  const zMid = -(140 + (idx - 0.5) * CHUNK_LEN);
  // HARDCORE alpine rollercoaster pass relief (6..240+ m — steep 20-34% climbs & stomach-dropping plunges!)
  const passWave = (Math.sin(-zMid * 0.00145 - Math.PI * 0.5) * 0.5 + 0.5) * 220;
  if (meta.zone === 'lake_causeway') return 4 + passWave * 0.08;
  if (meta.zone === 'cliffside_drop') return 135 + passWave * 0.36;
  if (meta.zone === 'cloud_summit') return 165 + passWave * 0.32;
  if (meta.hasTunnel) return 42 + passWave * 0.30;
  return (ZONE_ELEV_BIAS[meta.zone] ?? 40) * 0.55 + passWave * 0.88;
}

function smoothNodeY(idx) {
  if (idx <= 0) return 6;
  return 0.16 * rawChunkHeight(idx - 1) + 0.68 * rawChunkHeight(idx) + 0.16 * rawChunkHeight(idx + 1);
}

function boundaryKnotY(b) {
  return b <= 1 ? 6 : 0.5 * (smoothNodeY(b - 1) + smoothNodeY(b));
}

function boundaryTangentY(b) {
  if (b <= 1) return 0;
  const touchesTunnel = getChunkMeta(b - 1).hasTunnel || getChunkMeta(b).hasTunnel;
  // Real bored mountain tunnels stay nearly flat & straight vertically!
  const maxTan = (touchesTunnel ? 0.015 : 0.34) * CHUNK_LEN;
  const raw = 0.62 * (boundaryKnotY(b + 1) - boundaryKnotY(b - 1));
  return Math.max(-maxTan, Math.min(maxTan, raw));
}

function roadElevationAndSlopeY(z) {
  const dist = -z;
  if (dist < 140) return { y: 6, dyDz: 0 };
  const shifted = dist - 140;
  const idx = Math.floor(shifted / CHUNK_LEN) + 1;
  const u = (shifted % CHUNK_LEN) / CHUNK_LEN;
  const meta = getChunkMeta(idx);

  const k1 = boundaryKnotY(idx);
  const k2 = boundaryKnotY(idx + 1);
  const m1 = boundaryTangentY(idx);
  const m2 = boundaryTangentY(idx + 1);

  const u2 = u * u;
  const u3 = u2 * u;
  // HARDCORE bridge humps + thrilling Trackmania/Stelvio hill rollers!
  const archAmp = meta.hasArch ? ARCH_CAMBER_AMP : meta.zone === 'lake_causeway' ? 11.0 : 0;
  const s = Math.sin(Math.PI * u);
  const c = Math.cos(Math.PI * u);
  const rollerAmp = !meta.hasTunnel && meta.zone !== 'lake_causeway' && !meta.hasArch ? 38.0 : 0;
  const s2 = Math.sin(2 * Math.PI * u);
  const c2 = Math.cos(2 * Math.PI * u);

  const y =
    (2 * u3 - 3 * u2 + 1) * k1 +
    (u3 - 2 * u2 + u) * m1 +
    (-2 * u3 + 3 * u2) * k2 +
    (u3 - u2) * m2 +
    archAmp * s * s +
    rollerAmp * s * s * s2;

  const dyDu =
    (6 * u2 - 6 * u) * k1 +
    (3 * u2 - 4 * u + 1) * m1 +
    (-6 * u2 + 6 * u) * k2 +
    (3 * u2 - 2 * u) * m2 +
    archAmp * 2 * Math.PI * s * c +
    rollerAmp * (2 * Math.PI * s * c * s2 + 2 * Math.PI * s * s * c2);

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
    const prevBridge = idx > 1 && getChunkMeta(idx - 1).zone === 'lake_causeway';
    const nextBridge = getChunkMeta(idx + 1).zone === 'lake_causeway';
    const startCut = prevBridge ? 0 : 105;
    const endCut = nextBridge ? CHUNK_LEN : CHUNK_LEN - 105;
    // Open ocean bridge stretches wider (-440..+440) with seamless continuity across joined bridge chunks!
    if (local < startCut || local > endCut) {
      return { kind: 'none', worldY: -999, innerLat: 0, outerLat: 0 };
    }
    const span = meta.isOceanBridge ? 440.0 : 360.0;
    const clear = meta.isOceanBridge ? 8.5 : 5.5;
    return { kind: 'lake_both', worldY: baseMinY - clear, innerLat: -span, outerLat: span, isOcean: Boolean(meta.isOceanBridge) };
  }
  if (meta.zone === 'alpine_valley') {
    return { kind: 'lake_right', worldY: Math.min(roadElevationY(z), boundaryKnotY(idx)) - 4.2, innerLat: 16.5, outerLat: 148.0 };
  }
  if (meta.zone === 'cliffside_drop') {
    // Winding mountain river flowing 53.8 m BELOW the high cliffside ledge right inside its carved channel!
    const center = 44 + Math.sin(z * 0.011) * 10;
    return { kind: 'river', worldY: roadElevationY(z) - 53.8, innerLat: center - 12, outerLat: center + 12, center };
  }
  if (meta.zone === 'deep_gorge' && !meta.hasTunnel) {
    const center = 20 + Math.sin(z * 0.014) * 5;
    const chasm = meta.hasArch && Math.abs(local - ARCH_CENTER) < ARCH_SPAN_HALF + 28;
    if (chasm) {
      // River flows straight UNDER the 210m steel arch bridge from LEFT horizon (-360m) to RIGHT horizon (+360m)!
      return { kind: 'river', worldY: roadElevationY(z) - 24, innerLat: -360.0, outerLat: 360.0, center: 0 };
    }
    return { kind: 'river', worldY: roadElevationY(z) - 17.8, innerLat: center - 10, outerLat: center + 10, center };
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
  const d = Math.abs(local - ARCH_CENTER);
  const outer = ARCH_SPAN_HALF + 24;
  if (d >= outer) return 0;
  // Full deep chasm across |local - ARCH_CENTER| < ARCH_SPAN_HALF - 10
  return 1 - smoothstep(ARCH_SPAN_HALF - 12, outer, d);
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
  const tSpan = getTunnelSpan(primary.idx);
  if (tSpan.active && localDist > tSpan.start && localDist < tSpan.end) return 'TUNNEL';
  const map = {
    alpine_valley: 'VALLEY',
    lake_causeway: primary.isOceanBridge ? 'SEA BRIDGE' : 'CAUSEWAY',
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
    // Seamless open ocean/lake crossing (joined chunks skip mid-sea embankments!)
    const dist = -z;
    const cIdx = dist < 140 ? 0 : Math.floor((dist - 140) / CHUNK_LEN) + 1;
    const local = dist < 140 ? 0 : (dist - 140) % CHUNK_LEN;
    const prevBridge = cIdx > 1 && getChunkMeta(cIdx - 1).zone === 'lake_causeway';
    const nextBridge = cIdx > 0 && getChunkMeta(cIdx + 1).zone === 'lake_causeway';
    const startRamp = prevBridge ? 1.0 : smoothstep(70, 125, local);
    const endRamp = nextBridge ? 1.0 : 1 - smoothstep(CHUNK_LEN - 125, CHUNK_LEN - 70, local);
    const inWater = startRamp * endRamp;
    const bankY = smoothstep(0, 28, d) * (1.0 + ridge * 3.5);
    const waterBedY = -14.0 + Math.sin(d * 0.04) * 0.5;
    return bankY + (waterBedY - bankY) * inWater;
  }

  if (zone === 'deep_gorge') {
    if (meta && meta.hasTunnel) {
      // Rising mountain flanks framing the tunnel portal cleanly
      const flank = smoothstep(0.5, 16, d);
      return flank * (18 + ridge * 28) + Math.pow(Math.min(1, d / 95), 1.2) * (48 + ridge * 92);
    }
    // Asymmetric multi-tiered gorge (Taroko / Verdon): stepped rocky cliff wall + talus bench + river + opposite towering wall!
    if (lateral < 0) {
      const bench = smoothstep(0.6, 5.5, d) * (5.5 + ridge * 3.5);
      const sheer = smoothstep(5.5, 16.0, d) * (38 + ridge * 32 + gully * 8);
      const upper = Math.pow(Math.min(1, Math.max(0, d - 12) / 85), 1.15) * (54 + ridge * 105 + spur * 38);
      return bench + sheer + upper - 0.1;
    }
    // Right side: rocky talus ledge -> drops into roaring canyon river -> multi-tier towering opposite canyon wall!
    if (d < 4.5) return -0.5 - (d / 4.5) * 14.5;
    if (d < 24) return -19.5 + Math.sin((d - 12) * 0.28) * 1.8 + ridge * 1.8;
    const opp = d - 24;
    const oppBench = smoothstep(0, 12, opp) * (18 + ridge * 8);
    const oppWall = smoothstep(10, 26, opp) * (44 + ridge * 26);
    const oppPeak = Math.pow(Math.min(1, opp / 92), 1.18) * (52 + ridge * 98 + spur * 34);
    return -18.5 + oppBench + oppWall + oppPeak;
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
    // TRUE wide open plains / valley meadow: flat-to-gently-rolling out to ±165m, soft distant foothills only!
    const roll = smoothstep(0, 22, d) * (0.8 + ridge * 4.8 + gully * 2.2);
    const far = Math.max(0, d - 140);
    return roll + Math.pow(Math.min(1, far / 165), 1.6) * (18 + ridge * 38) - 0.1;
  }

  if (zone === 'canopy_avenue') {
    // TRUE dense woodland floor: soft mossy rolling forest banks (NO snow peaks, NO bare rock cliffs!)
    const bank = smoothstep(0, 18, d) * (1.6 + ridge * 6.5 + gully * 2.0);
    const far = Math.max(0, d - 95);
    return bank + Math.pow(Math.min(1, far / 165), 1.5) * (20 + ridge * 42) - 0.1;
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

  // Carve a true continuous cross-valley RIVER CHASM running LEFT (-∞) <-> RIGHT (+∞) beneath Steel Arch Bridges!
  // NO mountains closing off either side of the river!
  const chasm = getArchChasmFactor(z);
  if (chasm > 0.001) {
    const chasmFloor = -34.0 + Math.sin(lateral * 0.04) * 1.2;
    y = y + (chasmFloor - y) * chasm;
  }
  return y;
}

export function detectDefaultQuality() {
  // Fastest initial load & highest FPS by default on both desktop and mobile; users can step up to MED/HIGH/ULTRA anytime
  return 'low';
}
