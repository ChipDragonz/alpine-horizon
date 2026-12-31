import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Internal helpers (fast, deterministic, mathematically seamless)
// ---------------------------------------------------------------------------

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  return { canvas, ctx };
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast periodic lattice hash in [0, 1] wrapping at (px, py)
function hash2Periodic(ix, iy, px, py, seed) {
  const x = ((ix % px) + px) % px;
  const y = ((iy % py) + py) % py;
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed | 0, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function periodicValueNoise(u, v, freqX, freqY, seed) {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);

  const a = hash2Periodic(ix, iy, freqX, freqY, seed);
  const b = hash2Periodic(ix + 1, iy, freqX, freqY, seed);
  const c = hash2Periodic(ix, iy + 1, freqX, freqY, seed);
  const d = hash2Periodic(ix + 1, iy + 1, freqX, freqY, seed);

  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

function periodicFbm(u, v, baseFreqX, baseFreqY, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let i = 0; i < octaves; i++) {
    sum += periodicValueNoise(u, v, fx, fy, seed + i * 97) * amp;
    norm += amp;
    fx <<= 1;
    fy <<= 1;
    amp *= 0.5;
  }
  return sum / norm;
}

// Multi-octave ridged multifractal noise (sharp geological crests & rock fractures)
function periodicRidgedFbm(u, v, baseFreqX, baseFreqY, octaves, seed) {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let i = 0; i < octaves; i++) {
    const n = periodicValueNoise(u, v, fx, fy, seed + i * 131);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += r * r * amp;
    norm += amp;
    fx <<= 1;
    fy <<= 1;
    amp *= 0.5;
  }
  return sum / norm;
}

// Domain-warped fractal noise (organic strata, wet patches, wind-worn stone)
function periodicDomainWarpFbm(u, v, freqX, freqY, octaves, warpAmt, seed) {
  const wu = (u + (periodicFbm(u, v, freqX, freqY, 2, seed + 17) - 0.5) * warpAmt + 10) % 1;
  const wv = (v + (periodicFbm(u, v, freqX, freqY, 2, seed + 53) - 0.5) * warpAmt + 10) % 1;
  return periodicFbm(wu, wv, freqX, freqY, octaves, seed);
}

// Sobel tangent-space normal map generator from RGBA height canvas data
function heightBytesToNormalCanvas(rgbaData, w, h, strength = 2.4, wrapX = true, wrapY = true) {
  const { canvas, ctx } = makeCanvas(w, h);
  const out = ctx.createImageData(w, h);
  const od = out.data;

  const sampleH = (x, y) => {
    const sx = wrapX ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrapY ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return rgbaData[(sy * w + sx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      od[idx] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      od[idx + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      od[idx + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      od[idx + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

function finalizeTexture(canvas, opts = {}) {
  const {
    isColor = true,
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 1,
  } = opts;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function toCssColor(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return `#${(val & 0xffffff).toString(16).padStart(6, '0')}`;
  if (typeof val.getStyle === 'function') return val.getStyle();
  return fallback;
}

function parseColorToRgb(col) {
  const c = new THREE.Color(col);
  const hex = c.getHex(THREE.SRGBColorSpace);
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

// ---------------------------------------------------------------------------
// 1. 4-Lane Alpine Highway Asphalt PBR (512x512, seamless)
//    Left 2 lanes = oncoming traffic, double solid amber-yellow center divider,
//    Right 2 lanes = player traffic, dashed white lane dividers, solid amber
//    outer edge lines, concrete rumble shoulders.
// ---------------------------------------------------------------------------

export function createAsphaltPBR(maxAniso = 4) {
  const size = 512;
  const { canvas: mapC, ctx: mapCtx } = makeCanvas(size, size);
  const { canvas: roughC, ctx: roughCtx } = makeCanvas(size, size);
  const { canvas: bumpC, ctx: bumpCtx } = makeCanvas(size, size);

  const mapImg = mapCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);

  const mData = mapImg.data;
  const rData = roughImg.data;
  const bData = bumpImg.data;

  // Lane wheel-track centers across u in [0, 1] (symmetric around 0.5)
  // Left shoulder:   0.000 - 0.056
  // Left outer line: 0.058 - 0.072
  // Lane 1 (oncom.): 0.072 - 0.278  (center 0.175)
  // Dash 1-2:        0.272 - 0.284  (center 0.278)
  // Lane 2 (oncom.): 0.278 - 0.484  (center 0.381)
  // Double amber:    0.483 - 0.495  &  0.505 - 0.517 (center 0.500)
  // Lane 3 (player): 0.516 - 0.722  (center 0.619)
  // Dash 3-4:        0.716 - 0.728  (center 0.722)
  // Lane 4 (player): 0.722 - 0.928  (center 0.825)
  // Right outer line:0.928 - 0.942
  // Right shoulder:  0.944 - 1.000
  const laneCenters = [0.175, 0.381, 0.619, 0.825];
  const tireTrackOffset = 0.043;
  const tireTrackSigma2 = 0.00042; // gaussian width squared

  // Subtle seamless longitudinal crack/tar-patch curves (periodic along v)
  const tarSeams = [
    { u0: 0.19, amp1: 0.011, amp2: 0.005, ph1: 0.7, ph2: 2.1, w: 0.0024 },
    { u0: 0.43, amp1: 0.009, amp2: 0.004, ph1: 3.4, ph2: 0.4, w: 0.0021 },
    { u0: 0.66, amp1: 0.012, amp2: 0.005, ph1: 1.9, ph2: 4.5, w: 0.0024 },
    { u0: 0.88, amp1: 0.008, amp2: 0.004, ph1: 5.0, ph2: 1.2, w: 0.0020 },
  ];

  // Subtle horizontal transverse tar repair joint at v ≈ 0.31 and v ≈ 0.79
  const transJoints = [
    { v0: 0.31, amp: 0.0035, ph: 1.1, w: 0.0032 },
    { v0: 0.79, amp: 0.0030, ph: 3.7, w: 0.0028 },
  ];

  const TWO_PI = Math.PI * 2;
  const invSize = 1 / size;

  for (let y = 0; y < size; y++) {
    const v = y * invSize;
    const angleV = v * TWO_PI;

    // Precompute vertical dash mask (2 crisp dashes per 512 tile, seamless)
    const dashPhase = (v * 2) % 1;
    const inDash = dashPhase >= 0.16 && dashPhase < 0.56;
    const dashEndFade = inDash
      ? smoothstep(0.16, 0.172, dashPhase) * (1 - smoothstep(0.548, 0.56, dashPhase))
      : 0;

    // Precompute rumble strip wave (32 transverse strips per 512 tile)
    const rumblePhase = (v * 32) % 1;
    const rumbleGroove = Math.sin(rumblePhase * TWO_PI);

    // Precompute tar seam X offsets for this scanline
    const seamU0 = tarSeams[0].u0 + Math.sin(angleV + tarSeams[0].ph1) * tarSeams[0].amp1 + Math.sin(angleV * 3 + tarSeams[0].ph2) * tarSeams[0].amp2;
    const seamU1 = tarSeams[1].u0 + Math.sin(angleV + tarSeams[1].ph1) * tarSeams[1].amp1 + Math.sin(angleV * 2 + tarSeams[1].ph2) * tarSeams[1].amp2;
    const seamU2 = tarSeams[2].u0 + Math.sin(angleV + tarSeams[2].ph1) * tarSeams[2].amp1 + Math.sin(angleV * 3 + tarSeams[2].ph2) * tarSeams[2].amp2;
    const seamU3 = tarSeams[3].u0 + Math.sin(angleV + tarSeams[3].ph1) * tarSeams[3].amp1 + Math.sin(angleV * 2 + tarSeams[3].ph2) * tarSeams[3].amp2;

    for (let x = 0; x < size; x++) {
      const u = x * invSize;
      const idx = (y * size + x) * 4;

      // Seamless multi-scale fractal tarmac mineral aggregate + domain-warped dew/damp patches (fast octave budget)
      const macro = periodicFbm(u, v, 8, 8, 2, 17);
      const ridge = periodicRidgedFbm(u, v, 16, 16, 2, 251);
      const med = periodicValueNoise(u, v, 32, 32, 131);
      const fine = hash2Periodic(x, y, size, size, 991);
      const quartz = hash2Periodic(x, y, size, size, 2719);

      // Subtle dew/damp sheen patches on asphalt (gives rich glossy reflections under streetlamps & sunset!)
      const dampNoise = periodicDomainWarpFbm(u, v, 4, 4, 2, 0.14, 619);
      const roadLaneMask = smoothstep(0.06, 0.12, u) * (1 - smoothstep(0.88, 0.94, u));
      const dampMask = smoothstep(0.49, 0.72, dampNoise) * roadLaneMask;

      // Subtle mineral speckle & aggregate height
      const grit = (fine - 0.5) * 18 + (med - 0.5) * 12 + (macro - 0.5) * 11 + (ridge - 0.5) * 7;
      const brightSpeck = quartz > 0.962 ? (quartz - 0.962) * 680 : 0;

      // Base dark cool charcoal mineral tarmac (slightly richer/darker in damp slick zones)
      let r = (39 + grit * 0.90 + brightSpeck) * (1 - dampMask * 0.24);
      let g = (41 + grit * 0.93 + brightSpeck) * (1 - dampMask * 0.22);
      let b = (46 + grit * 1.00 + brightSpeck * 1.06) * (1 - dampMask * 0.18);
      let rough = lerp(218 + (fine - 0.5) * 30 + (macro - 0.5) * 26 - brightSpeck * 0.55, 42 + (fine - 0.5) * 16, dampMask);
      let bump = 128 + (fine - 0.5) * 62 + (med - 0.5) * 36 + (macro - 0.5) * 20 + (ridge - 0.5) * 18 + brightSpeck * 0.5;
      bump = lerp(bump, 128 + (fine - 0.5) * 12, dampMask * 0.72);

      // Subtle longitudinal paving joint down road center & lane dividers
      const paveJoint = Math.exp(-((u - 0.5) * (u - 0.5)) / 0.000018) * 0.35;
      r -= paveJoint * 10;
      g -= paveJoint * 10;
      b -= paveJoint * 9;
      bump -= paveJoint * 16;

      // Worn glossy tire track bands + subtle centerline oil darkening per lane
      let tireWear = 0;
      let oilCenter = 0;
      for (let li = 0; li < 4; li++) {
        const lc = laneCenters[li];
        const dl = u - (lc - tireTrackOffset);
        const dr = u - (lc + tireTrackOffset);
        const dc = u - lc;
        tireWear += Math.exp(-(dl * dl) / tireTrackSigma2) + Math.exp(-(dr * dr) / tireTrackSigma2);
        oilCenter += Math.exp(-(dc * dc) / 0.00095);
      }
      tireWear = Math.min(1, tireWear);
      const trackStreak = 0.85 + 0.15 * periodicValueNoise(u, v, 64, 4, 521);
      tireWear *= trackStreak;

      // Worn tracks are slightly darker, smoother/glossier, and pressed flatter
      r -= tireWear * 7.5 + oilCenter * 4.0;
      g -= tireWear * 7.2 + oilCenter * 3.8;
      b -= tireWear * 6.4 + oilCenter * 3.2;
      rough -= tireWear * 84 + oilCenter * 18;
      bump = lerp(bump, 128 + (fine - 0.5) * 26, tireWear * 0.55);

      // Subtle micro tar patch seams (dark smooth rubberized filler)
      let tar = 0;
      const d0 = Math.abs(u - seamU0);
      if (d0 < tarSeams[0].w) tar = Math.max(tar, 1 - d0 / tarSeams[0].w);
      const d1 = Math.abs(u - seamU1);
      if (d1 < tarSeams[1].w) tar = Math.max(tar, 1 - d1 / tarSeams[1].w);
      const d2 = Math.abs(u - seamU2);
      if (d2 < tarSeams[2].w) tar = Math.max(tar, 1 - d2 / tarSeams[2].w);
      const d3 = Math.abs(u - seamU3);
      if (d3 < tarSeams[3].w) tar = Math.max(tar, 1 - d3 / tarSeams[3].w);

      // Subtle transverse tar repair joints across half-road segments
      for (let ti = 0; ti < transJoints.length; ti++) {
        const tj = transJoints[ti];
        const vOff = tj.v0 + Math.sin(u * TWO_PI * 2 + tj.ph) * tj.amp;
        const dv = Math.abs(v - vOff);
        if (dv < tj.w) {
          const edgeMask = u > 0.08 && u < 0.92 ? 1 : 0.25;
          tar = Math.max(tar, (1 - dv / tj.w) * 0.68 * edgeMask);
        }
      }

      if (tar > 0.01) {
        const tS = tar * 0.72;
        r = lerp(r, 19, tS);
        g = lerp(g, 20, tS);
        b = lerp(b, 23, tS);
        rough = lerp(rough, 74, tS);
        bump = lerp(bump, 146, tS * 0.8);
      }

      // Outer shoulders: concrete curb/rumble strip slightly lighter than tarmac
      const inLeftShoulder = u < 0.056;
      const inRightShoulder = u > 0.944;
      if (inLeftShoulder || inRightShoulder) {
        const shMask = inLeftShoulder
          ? 1 - smoothstep(0.050, 0.057, u)
          : smoothstep(0.943, 0.950, u);
        const concrete = 84 + (fine - 0.5) * 16 + (macro - 0.5) * 14 + (med - 0.5) * 10;
        r = lerp(r, concrete, shMask);
        g = lerp(g, concrete + 1, shMask);
        b = lerp(b, concrete + 3, shMask);
        rough = lerp(rough, 226 + (fine - 0.5) * 18, shMask);
        bump = lerp(bump, 134 + (fine - 0.5) * 44, shMask);

        // Recessed rumble strip ribs
        const inRumble =
          (u >= 0.020 && u <= 0.044) || (u >= 0.956 && u <= 0.980);
        if (inRumble) {
          const rFade = inLeftShoulder
            ? smoothstep(0.020, 0.024, u) * (1 - smoothstep(0.040, 0.044, u))
            : smoothstep(0.956, 0.960, u) * (1 - smoothstep(0.976, 0.980, u));
          const groove = rumbleGroove * rFade;
          r -= groove * 16;
          g -= groove * 16;
          b -= groove * 15;
          bump -= groove * 52;
        }
      }

      // Painted road markings (with subtle aggregate wear texture)
      const paintGrain = 0.88 + 0.12 * med - (fine > 0.92 ? 0.16 : 0);

      // Solid amber outer edge lines
      const leftEdge = smoothstep(0.0565, 0.0585, u) * (1 - smoothstep(0.0705, 0.0725, u));
      const rightEdge = smoothstep(0.9275, 0.9295, u) * (1 - smoothstep(0.9415, 0.9435, u));
      const amberEdge = Math.max(leftEdge, rightEdge);

      // Double solid amber-yellow center divider (separates oncoming left 2 from player right 2)
      const centerAmberL = smoothstep(0.4815, 0.4835, u) * (1 - smoothstep(0.4935, 0.4955, u));
      const centerAmberR = smoothstep(0.5045, 0.5065, u) * (1 - smoothstep(0.5165, 0.5185, u));
      const amberCenter = Math.max(centerAmberL, centerAmberR);

      const amberMask = Math.max(amberEdge, amberCenter);
      if (amberMask > 0.005) {
        const p = amberMask * paintGrain;
        // Center divider slightly brighter rich amber-yellow; outer edges classic warm amber
        const targetR = amberCenter > amberEdge ? 240 : 228;
        const targetG = amberCenter > amberEdge ? 176 : 154;
        const targetB = amberCenter > amberEdge ? 30 : 28;
        r = lerp(r, targetR, p);
        g = lerp(g, targetG, p);
        b = lerp(b, targetB, p);
        rough = lerp(rough, 130 + (fine - 0.5) * 16, p);
        bump = lerp(bump, 150 + (fine - 0.5) * 24, p);
      }

      // Dashed white lane dividers between lanes 1-2 and 3-4
      if (dashEndFade > 0) {
        const w1 = smoothstep(0.271, 0.273, u) * (1 - smoothstep(0.283, 0.285, u));
        const w2 = smoothstep(0.715, 0.717, u) * (1 - smoothstep(0.727, 0.729, u));
        const whiteMask = Math.max(w1, w2) * dashEndFade;
        if (whiteMask > 0.005) {
          const p = whiteMask * (0.90 + 0.10 * med - (fine > 0.93 ? 0.18 : 0));
          r = lerp(r, 232, p);
          g = lerp(g, 234, p);
          b = lerp(b, 236, p);
          rough = lerp(rough, 124 + (fine - 0.5) * 16, p);
          bump = lerp(bump, 152 + (fine - 0.5) * 22, p);
        }
      }

      mData[idx] = clampByte(r);
      mData[idx + 1] = clampByte(g);
      mData[idx + 2] = clampByte(b);
      mData[idx + 3] = 255;

      const rv = clampByte(rough);
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;

      const bv = clampByte(bump);
      bData[idx] = bv;
      bData[idx + 1] = bv;
      bData[idx + 2] = bv;
      bData[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  const normalC = heightBytesToNormalCanvas(bData, size, size, 2.2, true, true);

  return {
    map: finalizeTexture(mapC, { isColor: true, anisotropy: maxAniso }),
    roughnessMap: finalizeTexture(roughC, { isColor: false, anisotropy: maxAniso }),
    bumpMap: finalizeTexture(bumpC, { isColor: false, anisotropy: maxAniso }),
    normalMap: finalizeTexture(normalC, { isColor: false, anisotropy: maxAniso }),
  };
}

// ---------------------------------------------------------------------------
// 2. Terrain Detail Multiplier Texture (256x256, seamless)
// ---------------------------------------------------------------------------

export function createTerrainDetailTexture(maxAniso = 4) {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const inv = 1 / size;

  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const idx = (y * size + x) * 4;

      // Subtle layered geological strata + organic lichen/grass tufts + fine grain (100% periodic)
      const warpU = (u + periodicValueNoise(u, v, 4, 4, 19) * 0.12) % 1;
      const strata = periodicFbm(warpU, v, 2, 12, 3, 41);
      const tuft = periodicFbm(u, v, 10, 10, 3, 83);
      const fine = hash2Periodic(x, y, size, size, 307);

      // Keep high mean (~226) so multiplying with vertex colors adds crisp detail without darkening
      const lum = 224 + (strata - 0.5) * 34 + (tuft - 0.5) * 30 + (fine - 0.5) * 26;
      d[idx] = clampByte(lum + (strata - 0.5) * 6);
      d[idx + 1] = clampByte(lum + (tuft - 0.5) * 4);
      d[idx + 2] = clampByte(lum - (strata - 0.5) * 5);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { isColor: true, anisotropy: maxAniso });
}

// Upgraded Terrain PBR bundle: fractal ridged detail albedo + tangent-space normal + roughness (256x256 for 4x faster boot)
export function createTerrainPBR(maxAniso = 4) {
  const size = 256;
  const { canvas: mapC, ctx: mapCtx } = makeCanvas(size, size);
  const { canvas: roughC, ctx: roughCtx } = makeCanvas(size, size);
  const mapImg = mapCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const hBytes = new Uint8ClampedArray(size * size * 4);
  const md = mapImg.data;
  const rd = roughImg.data;
  const inv = 1 / size;

  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const idx = (y * size + x) * 4;

      const strata = periodicDomainWarpFbm(u, v, 2, 10, 4, 0.14, 41);
      const ridge = periodicRidgedFbm(u, v, 8, 8, 4, 173);
      const tuft = periodicFbm(u, v, 12, 12, 3, 83);
      const fine = hash2Periodic(x, y, size, size, 307);

      const lum = 222 + (strata - 0.5) * 38 + (ridge - 0.5) * 34 + (tuft - 0.5) * 28 + (fine - 0.5) * 22;
      md[idx] = clampByte(lum + (strata - 0.5) * 7);
      md[idx + 1] = clampByte(lum + (tuft - 0.5) * 5);
      md[idx + 2] = clampByte(lum - (strata - 0.5) * 6);
      md[idx + 3] = 255;

      const hVal = clampByte(128 + (strata - 0.5) * 85 + (ridge - 0.5) * 95 + (tuft - 0.5) * 35 + (fine - 0.5) * 26);
      hBytes[idx] = hVal;
      hBytes[idx + 1] = hVal;
      hBytes[idx + 2] = hVal;
      hBytes[idx + 3] = 255;

      // Cracks slightly rougher, exposed rock ridges slightly smoother/specular
      const rv = clampByte(226 - (ridge - 0.5) * 44 + (fine - 0.5) * 18);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  const normalC = heightBytesToNormalCanvas(hBytes, size, size, 2.8, true, true);

  return {
    map: finalizeTexture(mapC, { isColor: true, anisotropy: maxAniso }),
    roughnessMap: finalizeTexture(roughC, { isColor: false, anisotropy: maxAniso }),
    normalMap: finalizeTexture(normalC, { isColor: false, anisotropy: maxAniso }),
  };
}

// ---------------------------------------------------------------------------
// 3. Corrugated Galvanized W-Beam Guardrail PBR (256x128, seamless along X)
// ---------------------------------------------------------------------------

export function createGuardrailPBR() {
  const w = 256;
  const h = 128;
  const { canvas: mapC, ctx: mapCtx } = makeCanvas(w, h);
  const { canvas: bumpC, ctx: bumpCtx } = makeCanvas(w, h);
  const { canvas: roughC, ctx: roughCtx } = makeCanvas(w, h);
  const { canvas: metalC, ctx: metalCtx } = makeCanvas(w, h);

  const mapImg = mapCtx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);
  const metalImg = metalCtx.createImageData(w, h);
  const md = mapImg.data;
  const bd = bumpImg.data;
  const rd = roughImg.data;
  const mt = metalImg.data;

  // Classic W-beam corrugated cross-section across v in [0, 1]
  // Crests near v = 0.25 and v = 0.75, deep center valley at v = 0.50, turned lips at 0.04 & 0.96
  const wProfile = (v) => {
    const lip = smoothstep(0.0, 0.09, v) * (1 - smoothstep(0.91, 1.0, v));
    const wave = -Math.cos((v - 0.05) / 0.9 * Math.PI * 4);
    const rounded = Math.sign(wave) * Math.pow(Math.abs(wave), 0.78);
    return (0.5 + 0.5 * rounded) * (0.28 + 0.72 * lip);
  };

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const prof = wProfile(v);
    const slope = (wProfile(Math.min(1, v + 0.01)) - wProfile(Math.max(0, v - 0.01))) * 50;
    // Slight road-spray weathering darkening toward bottom edge
    const grime = Math.pow(v, 2.2) * 0.24;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = (y * w + x) * 4;

      // Brushed horizontal metal streaks + galvanized zinc spangle crystals
      const streak = periodicValueNoise(u, v, 4, 48, 211) - 0.5;
      const spangle = periodicValueNoise(u, v, 32, 16, 613) - 0.5;
      const micro = hash2Periodic(x, y, w, h, 887) - 0.5;
      const patina = periodicFbm(u, v, 6, 4, 3, 443) - 0.5;

      // Fake self-shadowing & top-lit bevel shading across W-beam corrugation
      const bevelShade = -slope * 18;
      const ao = 0.68 + 0.32 * prof;

      let base = (176 + streak * 20 + spangle * 16 + micro * 10 + patina * 14 + bevelShade) * ao;
      // Subtle road-spray dirt near bottom
      base = lerp(base, 108, grime * (0.6 + 0.4 * Math.max(0, patina + 0.4)));

      // Vertical splice seam near x = 128 (overlapping panel edge)
      const dxSeam = Math.abs(x - 128);
      let bumpVal = 40 + prof * 175 + streak * 10 + micro * 8;
      if (dxSeam < 2) {
        base *= 0.58;
        bumpVal -= 46;
      } else if (dxSeam < 4) {
        base *= x > 128 ? 1.07 : 0.86;
      }

      // Subtle cool galvanized steel tint
      md[idx] = clampByte(base * 0.96);
      md[idx + 1] = clampByte(base * 0.99);
      md[idx + 2] = clampByte(base * 1.03);
      md[idx + 3] = 255;

      const bv = clampByte(bumpVal);
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;

      // Calibrated galvanized steel roughness (smooth brushed ridges vs rougher bottom grime) & metalness
      const dirtFactor = grime * (0.65 + 0.35 * Math.max(0, patina + 0.4));
      const rv = clampByte(lerp(72 + Math.abs(streak) * 48 + Math.abs(spangle) * 28, 198, dirtFactor));
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;

      const mv = clampByte(lerp(228 - Math.abs(spangle) * 20, 62, dirtFactor));
      mt[idx] = mv;
      mt[idx + 1] = mv;
      mt[idx + 2] = mv;
      mt[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  metalCtx.putImageData(metalImg, 0, 0);

  // Crisp galvanized hex mounting & splice bolts in the valley and flange lips
  const bolts = [
    { x: 64, y: 64, r: 5.5 },
    { x: 192, y: 64, r: 5.5 },
    { x: 120, y: 32, r: 4.0 },
    { x: 120, y: 96, r: 4.0 },
    { x: 136, y: 32, r: 4.0 },
    { x: 136, y: 96, r: 4.0 },
  ];

  for (const bolt of bolts) {
    // AO shadow ring on map
    const grad = mapCtx.createRadialGradient(bolt.x, bolt.y + 1, bolt.r * 0.4, bolt.x, bolt.y + 1, bolt.r * 1.85);
    grad.addColorStop(0, 'rgba(30, 34, 38, 0.72)');
    grad.addColorStop(0.55, 'rgba(40, 44, 48, 0.35)');
    grad.addColorStop(1, 'rgba(40, 44, 48, 0)');
    mapCtx.fillStyle = grad;
    mapCtx.beginPath();
    mapCtx.arc(bolt.x, bolt.y + 1, bolt.r * 1.85, 0, Math.PI * 2);
    mapCtx.fill();

    // Hex bolt head
    const drawHex = (ctx, cx, cy, rad) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const headGrad = mapCtx.createLinearGradient(bolt.x, bolt.y - bolt.r, bolt.x, bolt.y + bolt.r);
    headGrad.addColorStop(0, '#cfd6dc');
    headGrad.addColorStop(0.5, '#8e969e');
    headGrad.addColorStop(1, '#4c5258');
    mapCtx.fillStyle = headGrad;
    drawHex(mapCtx, bolt.x, bolt.y, bolt.r);
    mapCtx.fill();

    // Raised bolt dome in bumpMap
    const bGrad = bumpCtx.createRadialGradient(bolt.x, bolt.y, 0.5, bolt.x, bolt.y, bolt.r * 1.2);
    bGrad.addColorStop(0, 'rgb(252,252,252)');
    bGrad.addColorStop(0.75, 'rgb(215,215,215)');
    bGrad.addColorStop(1, 'rgb(95,95,95)');
    bumpCtx.fillStyle = bGrad;
    drawHex(bumpCtx, bolt.x, bolt.y, bolt.r * 1.05);
    bumpCtx.fill();
  }

  const normalC = heightBytesToNormalCanvas(
    bumpCtx.getImageData(0, 0, w, h).data,
    w,
    h,
    2.6,
    true,
    false
  );

  return {
    map: finalizeTexture(mapC, { isColor: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    bumpMap: finalizeTexture(bumpC, { isColor: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    normalMap: finalizeTexture(normalC, { isColor: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    roughnessMap: finalizeTexture(roughC, { isColor: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }),
    metalnessMap: finalizeTexture(metalC, { isColor: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }),
  };
}

// ---------------------------------------------------------------------------
// 4. 2x2 Diagonal Twill Carbon Fiber PBR (128x128, seamless)
// ---------------------------------------------------------------------------

export function createCarbonFiberTextures() {
  const size = 128;
  const cells = 16; // 4 full 2x2 twill repeats across 128px (8px per yarn bundle)
  const cellPx = size / cells;

  const { canvas: mapC, ctx: mapCtx } = makeCanvas(size, size);
  const { canvas: bumpC, ctx: bumpCtx } = makeCanvas(size, size);
  const mapImg = mapCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const md = mapImg.data;
  const bd = bumpImg.data;

  for (let y = 0; y < size; y++) {
    const cy = Math.floor(y / cellPx);
    const ly = (y % cellPx) / cellPx; // [0,1)
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cellPx);
      const lx = (x % cellPx) / cellPx; // [0,1)
      const idx = (y * size + x) * 4;

      // 2x2 diagonal twill weave rule
      const warpOnTop = ((cx + cy) & 3) < 2;

      let cross, along, strandTone;
      if (warpOnTop) {
        cross = lx;
        along = ly;
        strandTone = 0.72; // cooler satin sheen
      } else {
        cross = ly;
        along = lx;
        strandTone = 1.0; // brighter contrasting diagonal sheen
      }

      // Smooth curved yarn bundle crown profile across bundle width
      const edgeArch = Math.sin(cross * Math.PI);
      const crown = Math.pow(edgeArch, 0.52);
      // Slight dip where bundle dives beneath perpendicular yarn
      const underDip = 0.84 + 0.16 * Math.sin(along * Math.PI);
      // Fine parallel carbon micro-filaments inside each tow
      const filament = 0.90 + 0.10 * Math.sin(cross * Math.PI * 10);

      const height = crown * underDip * filament;
      // Dark resin interstitial crevice between yarns
      const resinAO = smoothstep(0.0, 0.16, cross) * (1 - smoothstep(0.84, 1.0, cross));

      const sheen = (16 + height * 54 * strandTone) * (0.45 + 0.55 * resinAO);
      md[idx] = clampByte(sheen * 0.97);
      md[idx + 1] = clampByte(sheen * 0.99);
      md[idx + 2] = clampByte(sheen * 1.04);
      md[idx + 3] = 255;

      const bv = clampByte(24 + height * 218 * (0.35 + 0.65 * resinAO));
      bd[idx] = bv;
      bd[idx + 1] = bv;
      bd[idx + 2] = bv;
      bd[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: finalizeTexture(mapC, { isColor: true }),
    bumpMap: finalizeTexture(bumpC, { isColor: false }),
  };
}

// ---------------------------------------------------------------------------
// 5. Directional Sport Tire Tread Bump (128x128, seamless)
// ---------------------------------------------------------------------------

export function createTireTreadBump() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const repeatsY = 4; // 4 seamless chevron pitches around tile

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const distCenter = Math.abs(u - 0.5);
      // Micro rubber grain on contact blocks
      const grain = (hash2Periodic(x, y, size, size, 1217) - 0.5) * 18;
      let h = 232 + grain;

      // 3 crisp circumferential main drainage channels (center + inner shoulders)
      const cMain = smoothstep(0.012, 0.024, Math.abs(u - 0.5));
      const cLeft = smoothstep(0.016, 0.032, Math.abs(u - 0.30));
      const cRight = smoothstep(0.016, 0.032, Math.abs(u - 0.70));
      const chanMask = Math.min(cMain, Math.min(cLeft, cRight));
      h = lerp(22, h, chanMask);

      // Swept directional V-shaped chevron water evacuation grooves
      const chevPhase = (v * repeatsY - distCenter * 2.15 + 4) % 1;
      const inChev = Math.min(chevPhase, 1 - chevPhase);
      const chevGroove = smoothstep(0.042, 0.075, inChev);
      // Keep thin solid stability ribs right along the center spine
      const chevDepth = distCenter > 0.045 ? chevGroove : 1;
      h = Math.min(h, lerp(28, 240, chevDepth));

      // Fine secondary diagonal sipes offset half-phase for wet-grip sports pattern
      if (distCenter > 0.14 && distCenter < 0.44) {
        const sipePhase = (v * repeatsY - distCenter * 2.15 + 4.5) % 1;
        const inSipe = Math.min(sipePhase, 1 - sipePhase);
        const sipeMask = smoothstep(0.012, 0.028, inSipe);
        h = Math.min(h, lerp(78, 240, sipeMask));
      }

      // Outer shoulder lateral block cuts (aggressive performance look)
      if (distCenter > 0.34) {
        const shPhase = (v * repeatsY * 2 + 0.25) % 1;
        const shCut = smoothstep(0.04, 0.085, Math.min(shPhase, 1 - shPhase));
        h = Math.min(h, lerp(34, 240, shCut));
      }

      // Subtle bevel rounding at tire sidewall transitions
      const edgeFade = smoothstep(0.0, 0.06, u) * (1 - smoothstep(0.94, 1.0, u));
      h *= 0.45 + 0.55 * edgeFade;

      const bv = clampByte(h);
      d[idx] = bv;
      d[idx + 1] = bv;
      d[idx + 2] = bv;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { isColor: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.RepeatWrapping });
}

// ---------------------------------------------------------------------------
// 6. Cross-Drilled Brushed Steel Brake Rotor (256x256)
// ---------------------------------------------------------------------------

export function createBrakeRotorTexture() {
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const rand = mulberry32(4207);
  // Precompute subtle lathe-turned concentric groove frequencies
  const ringShade = new Float32Array(132);
  for (let r = 0; r < ringShade.length; r++) {
    ringShade[r] =
      Math.sin(r * 1.45) * 9 +
      Math.sin(r * 3.7) * 5 +
      (rand() - 0.5) * 14;
  }

  for (let y = 0; y < size; y++) {
    const dy = (y - cy) / cx;
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / cx;
      const idx = (y * size + x) * 4;
      const r = Math.hypot(dx, dy);
      const rPx = Math.min(130, Math.floor(r * 128));
      const ang = Math.atan2(dy, dx);

      let red = 18;
      let green = 20;
      let blue = 23;

      if (r <= 0.965 && r >= 0.50) {
        // Anisotropic circular brushed sheen (signature twin-lobe highlight)
        const sheen = Math.pow(Math.abs(Math.sin(ang * 2 + 0.55)), 1.6) * 44;
        const grooves = ringShade[rPx];
        // Slight heat-cycle bronze tint toward inner braking sweep
        const heatTint = Math.exp(-((r - 0.54) * (r - 0.54)) / 0.012);
        const steel = 148 + sheen + grooves;
        red = steel + heatTint * 16;
        green = steel + heatTint * 5;
        blue = steel - heatTint * 10 + 4;

        // Subtle outer chamfer rim darkening
        if (r > 0.935) {
          const rim = smoothstep(0.935, 0.965, r);
          red = lerp(red, 58, rim);
          green = lerp(green, 60, rim);
          blue = lerp(blue, 64, rim);
        }
        // Inner sweep groove step
        if (r < 0.525) {
          const inner = 1 - smoothstep(0.50, 0.525, r);
          red = lerp(red, 44, inner);
          green = lerp(green, 45, inner);
          blue = lerp(blue, 48, inner);
        }
      } else if (r < 0.50 && r >= 0.25) {
        // Dark anodized forged aluminum rotor hat
        const hatAniso = Math.sin(ang * 2 + 0.3) * 8 + ringShade[rPx] * 0.35;
        red = 50 + hatAniso;
        green = 53 + hatAniso;
        blue = 58 + hatAniso;
        if (r > 0.46) {
          const step = smoothstep(0.46, 0.50, r);
          red *= 1 - step * 0.4;
          green *= 1 - step * 0.4;
          blue *= 1 - step * 0.4;
        }
      } else if (r < 0.25) {
        // Machined hub bore recess
        const boreRing = r > 0.19 ? 1 : 0;
        red = boreRing ? 78 : 22;
        green = boreRing ? 80 : 23;
        blue = boreRing ? 84 : 26;
      }

      d[idx] = clampByte(red);
      d[idx + 1] = clampByte(green);
      d[idx + 2] = clampByte(blue);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // 10 swept curved arms of cross-drilled ventilation holes (30 holes total)
  const arms = 10;
  for (let i = 0; i < arms; i++) {
    const baseAngle = (i / arms) * Math.PI * 2;
    for (let h = 0; h < 3; h++) {
      const dist = (0.58 + h * 0.135) * cx;
      const sweep = h * 0.145;
      const hx = cx + Math.cos(baseAngle + sweep) * dist;
      const hy = cy + Math.sin(baseAngle + sweep) * dist;
      const hr = 4.1 + h * 0.35;

      // Subtle machined chamfer ring
      ctx.fillStyle = 'rgba(220, 226, 234, 0.45)';
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Deep vent hole interior
      ctx.fillStyle = '#0c0d10';
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle cooling slot every other arm for motorsport rotor flair
    if (i % 2 === 0) {
      const slotAngle = baseAngle + Math.PI / arms + 0.08;
      ctx.save();
      ctx.strokeStyle = 'rgba(18, 20, 24, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(slotAngle) * (0.56 * cx), cy + Math.sin(slotAngle) * (0.56 * cx));
      ctx.lineTo(cx + Math.cos(slotAngle + 0.24) * (0.89 * cx), cy + Math.sin(slotAngle + 0.24) * (0.89 * cx));
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5 wheel lug/hat bolts on the inner aluminum bell
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bx = cx + Math.cos(a) * (0.355 * cx);
    const by = cy + Math.sin(a) * (0.355 * cx);

    ctx.fillStyle = '#15171b';
    ctx.beginPath();
    ctx.arc(bx, by, 7.2, 0, Math.PI * 2);
    ctx.fill();

    const boltGrad = ctx.createRadialGradient(bx - 1.5, by - 1.5, 0.5, bx, by, 5.2);
    boltGrad.addColorStop(0, '#cfd5dc');
    boltGrad.addColorStop(0.6, '#767d87');
    boltGrad.addColorStop(1, '#31353b');
    ctx.fillStyle = boltGrad;
    ctx.beginPath();
    ctx.arc(bx, by, 4.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, {
    isColor: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

// ---------------------------------------------------------------------------
// 7. Dark Honeycomb Hexagonal Air Intake Grille (128x128, seamless)
// ---------------------------------------------------------------------------

export function createGrilleTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);

  // Deep radiator shadow interior
  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, size, size);

  // Tileable grid: 8 columns x 10 staggered rows = exact seamless wrap in 128x128
  const cols = 8;
  const rows = 10;
  const colW = size / cols; // 16px
  const rowH = size / rows; // 12.8px
  const rx = colW * 0.52;
  const ry = rowH * 0.62;

  const drawHexCell = (cx, cy) => {
    // Pointy-top hex oriented cleanly across intake grille
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    // Inner recessed dark shading
    const cellGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    cellGrad.addColorStop(0, '#040507');
    cellGrad.addColorStop(0.55, '#090b0e');
    cellGrad.addColorStop(1, '#12151a');
    ctx.fillStyle = cellGrad;
    ctx.fill();

    // Lower rib shadow edge
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#14171c';
    ctx.stroke();

    // Crisp gunmetal specular bevel highlight on honeycomb frame
    ctx.lineWidth = 1.6;
    const ribGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    ribGrad.addColorStop(0, '#3e4550');
    ribGrad.addColorStop(0.5, '#252931');
    ribGrad.addColorStop(1, '#181b21');
    ctx.strokeStyle = ribGrad;
    ctx.stroke();
  };

  // Extra margin (-1..rows+1, -1..cols+1) ensures seamless border strokes
  for (let r = -1; r <= rows + 1; r++) {
    const offsetX = (r & 1) ? colW * 0.5 : 0;
    const cy = r * rowH;
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colW + offsetX;
      drawHexCell(cx, cy);
    }
  }

  return finalizeTexture(canvas, { isColor: true });
}

// ---------------------------------------------------------------------------
// 8. Soft Dual-Stage Contact Shadow AO (128x256, transparent edges)
// ---------------------------------------------------------------------------

export function createContactShadowTexture() {
  const w = 128;
  const h = 256;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Stage 1: Wide soft outer penumbra underbody ambient occlusion
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1.0, 1.98);
  const outer = ctx.createRadialGradient(0, 0, 12, 0, 0, 62);
  outer.addColorStop(0.0, 'rgba(0, 0, 0, 0.56)');
  outer.addColorStop(0.45, 'rgba(0, 0, 0, 0.36)');
  outer.addColorStop(0.75, 'rgba(0, 0, 0, 0.12)');
  outer.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stage 2: Tighter dark chassis core umbra directly under sill/floorpan
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(0.72, 1.76);
  const inner = ctx.createRadialGradient(0, 0, 6, 0, 0, 52);
  inner.addColorStop(0.0, 'rgba(0, 0, 0, 0.62)');
  inner.addColorStop(0.62, 'rgba(0, 0, 0, 0.34)');
  inner.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle grounded contact pockets beneath all 4 wheel footprints
  const wheels = [
    [w * 0.25, h * 0.24],
    [w * 0.75, h * 0.24],
    [w * 0.25, h * 0.76],
    [w * 0.75, h * 0.76],
  ];
  for (const [wx, wy] of wheels) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(0.75, 1.35);
    const wg = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
    wg.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    wg.addColorStop(0.6, 'rgba(0, 0, 0, 0.16)');
    wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTexture(canvas, {
    isColor: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

// ---------------------------------------------------------------------------
// 9. Fluffy Tire Smoke & Nitro Puff Sprite (128x128)
// ---------------------------------------------------------------------------

export function createSmokeTexture() {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const rand = mulberry32(9001);

  // Soft base radial puff
  const base = ctx.createRadialGradient(size * 0.5, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.44);
  base.addColorStop(0.0, 'rgba(255, 255, 255, 0.58)');
  base.addColorStop(0.5, 'rgba(242, 245, 250, 0.30)');
  base.addColorStop(1.0, 'rgba(235, 240, 248, 0.0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Overlapping fluffy organic billowing lobes
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const dist = 6 + rand() * 22;
    const px = size * 0.5 + Math.cos(angle) * dist;
    const py = size * 0.5 + Math.sin(angle) * dist;
    const rad = 18 + rand() * 20;
    // Slight top-lit volumetric shading
    const topBias = clamp01(0.65 - (py / size - 0.5) * 0.9);
    const tone = Math.round(lerp(218, 255, topBias));
    const alpha = 0.16 + rand() * 0.18;

    const g = ctx.createRadialGradient(px, py - rad * 0.12, 1, px, py, rad);
    g.addColorStop(0, `rgba(${tone}, ${Math.min(255, tone + 2)}, ${Math.min(255, tone + 5)}, ${alpha.toFixed(3)})`);
    g.addColorStop(0.58, `rgba(${tone - 8}, ${tone - 4}, ${tone + 1}, ${(alpha * 0.45).toFixed(3)})`);
    g.addColorStop(1, `rgba(${tone - 12}, ${tone - 8}, ${tone - 2}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, {
    isColor: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

// ---------------------------------------------------------------------------
// 10. Layered Billowing Alpine Cloud Sprite (256x128)
// ---------------------------------------------------------------------------

export function createCloudTexture() {
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Underside cool atmospheric shadow shelf (gives convincing alpine cumulus mass)
  const shadows = [
    { x: 74, y: 84, rx: 46, ry: 20, a: 0.42 },
    { x: 128, y: 86, rx: 64, ry: 22, a: 0.46 },
    { x: 182, y: 84, rx: 46, ry: 20, a: 0.40 },
  ];
  for (const s of shadows) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, s.ry / s.rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, s.rx);
    g.addColorStop(0, `rgba(182, 198, 222, ${s.a})`);
    g.addColorStop(0.65, `rgba(196, 210, 230, ${(s.a * 0.48).toFixed(3)})`);
    g.addColorStop(1, 'rgba(204, 216, 234, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Main stacked sunlit cumulus billowing domes
  const puffs = [
    { x: 54, y: 78, r: 28, a: 0.65 },
    { x: 84, y: 66, r: 36, a: 0.78 },
    { x: 112, y: 48, r: 38, a: 0.85 },
    { x: 138, y: 44, r: 40, a: 0.88 },
    { x: 168, y: 60, r: 34, a: 0.80 },
    { x: 198, y: 76, r: 28, a: 0.65 },
    { x: 100, y: 74, r: 32, a: 0.70 },
    { x: 152, y: 74, r: 34, a: 0.72 },
    { x: 126, y: 68, r: 38, a: 0.76 },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.14, p.y - p.r * 0.24, 2, p.x, p.y, p.r);
    g.addColorStop(0.0, `rgba(255, 254, 252, ${p.a})`);
    g.addColorStop(0.45, `rgba(246, 249, 254, ${(p.a * 0.72).toFixed(3)})`);
    g.addColorStop(0.80, `rgba(220, 230, 244, ${(p.a * 0.28).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(210, 222, 238, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft wispy base fade so cloud sits cleanly above mountain horizon
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createLinearGradient(0, 0, 0, h);
  mask.addColorStop(0.0, 'rgba(255,255,255,0)');
  mask.addColorStop(0.08, 'rgba(255,255,255,1)');
  mask.addColorStop(0.76, 'rgba(255,255,255,0.92)');
  mask.addColorStop(0.95, 'rgba(255,255,255,0)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  return finalizeTexture(canvas, {
    isColor: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });
}

// ---------------------------------------------------------------------------
// 11. Alpine Lake Ripple Bump Map (256x256, strictly periodic & seamless)
// ---------------------------------------------------------------------------

export function createWaterBumpTexture() {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const TWO_PI = Math.PI * 2;
  const inv = 1 / size;

  // Integer wave-vector packets guarantee mathematical seamlessness when scrolling UV
  const waves = [
    { kx: 2, ky: 3, amp: 0.24, ph: 0.4 },
    { kx: -3, ky: 2, amp: 0.20, ph: 1.9 },
    { kx: 4, ky: -1, amp: 0.16, ph: 3.1 },
    { kx: 1, ky: 5, amp: 0.15, ph: 0.8 },
    { kx: -5, ky: 4, amp: 0.11, ph: 2.6 },
    { kx: 7, ky: 3, amp: 0.09, ph: 4.2 },
    { kx: -4, ky: -7, amp: 0.08, ph: 1.3 },
    { kx: 9, ky: -6, amp: 0.06, ph: 5.0 },
    { kx: -11, ky: 5, amp: 0.05, ph: 0.2 },
    { kx: 6, ky: 11, amp: 0.04, ph: 3.7 },
  ];

  for (let y = 0; y < size; y++) {
    const v = y * inv;
    const av = v * TWO_PI;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const au = u * TWO_PI;
      const idx = (y * size + x) * 4;

      let h = 0;
      for (let i = 0; i < waves.length; i++) {
        const wv = waves[i];
        h += Math.sin(au * wv.kx + av * wv.ky + wv.ph) * wv.amp;
      }
      // Subtle organic cross-wind shimmer micro-noise
      const shimmer = (periodicValueNoise(u, v, 24, 24, 709) - 0.5) * 0.24;

      const val = clampByte(128 + (h * 0.72 + shimmer) * 112);
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { isColor: false });
}

// Tangent-space water ripple normal map for planar reflection & ocean specular shimmer
export function createWaterNormalTexture() {
  const size = 256;
  const TWO_PI = Math.PI * 2;
  const inv = 1 / size;
  const hBytes = new Uint8ClampedArray(size * size * 4);
  const waves = [
    { kx: 2, ky: 3, amp: 0.24, ph: 0.4 },
    { kx: -3, ky: 2, amp: 0.20, ph: 1.9 },
    { kx: 4, ky: -1, amp: 0.16, ph: 3.1 },
    { kx: 1, ky: 5, amp: 0.15, ph: 0.8 },
    { kx: -5, ky: 4, amp: 0.11, ph: 2.6 },
    { kx: 7, ky: 3, amp: 0.09, ph: 4.2 },
    { kx: -4, ky: -7, amp: 0.08, ph: 1.3 },
    { kx: 9, ky: -6, amp: 0.06, ph: 5.0 },
    { kx: -11, ky: 5, amp: 0.05, ph: 0.2 },
    { kx: 6, ky: 11, amp: 0.04, ph: 3.7 },
  ];

  for (let y = 0; y < size; y++) {
    const v = y * inv;
    const av = v * TWO_PI;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const au = u * TWO_PI;
      const idx = (y * size + x) * 4;
      let h = 0;
      for (let i = 0; i < waves.length; i++) {
        const wv = waves[i];
        h += Math.sin(au * wv.kx + av * wv.ky + wv.ph) * wv.amp;
      }
      const shimmer = (periodicDomainWarpFbm(u, v, 16, 16, 2, 0.08, 709) - 0.5) * 0.30;
      const val = clampByte(128 + (h * 0.72 + shimmer) * 118);
      hBytes[idx] = val;
      hBytes[idx + 1] = val;
      hBytes[idx + 2] = val;
      hBytes[idx + 3] = 255;
    }
  }

  const normalC = heightBytesToNormalCanvas(hBytes, size, size, 3.0, true, true);
  return finalizeTexture(normalC, { isColor: false });
}

// ---------------------------------------------------------------------------
// 12. European Alpine Emerald-Green Highway Gantry Sign (512x128)
// ---------------------------------------------------------------------------

export function createGantrySignTexture(kmLabel = 'KM 0', biomeLabel = 'ALPINE PASS') {
  const w = 512;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);

  // Subtle vertical emerald-green enamel highway sign gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#007d44');
  bg.addColorStop(0.5, '#006837');
  bg.addColorStop(1, '#004f29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic reflective sheen across top edge
  const sheen = ctx.createLinearGradient(0, 0, w * 0.6, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Crisp inset rounded white reflective border
  const pad = 8;
  const radius = 12;
  ctx.strokeStyle = '#f5f8f6';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(pad + radius, pad);
  ctx.lineTo(w - pad - radius, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + radius);
  ctx.lineTo(w - pad, h - pad - radius);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - radius, h - pad);
  ctx.lineTo(pad + radius, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - radius);
  ctx.lineTo(pad, pad + radius);
  ctx.quadraticCurveTo(pad, pad, pad + radius, pad);
  ctx.closePath();
  ctx.stroke();

  // Left vertical badge divider
  const divX = 152;
  ctx.strokeStyle = 'rgba(245, 248, 246, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(divX, 22);
  ctx.lineTo(divX, h - 22);
  ctx.stroke();

  // Minimalist European alpine twin-peak highway emblem above kmLabel
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(46, 54);
  ctx.lineTo(68, 28);
  ctx.lineTo(80, 42);
  ctx.lineTo(92, 24);
  ctx.lineTo(116, 54);
  ctx.closePath();
  ctx.fill();
  // Crisp snow ridge cutout triangle
  ctx.fillStyle = '#006837';
  ctx.beginPath();
  ctx.moveTo(77, 54);
  ctx.lineTo(84, 41);
  ctx.lineTo(91, 54);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Distance marker label (kmLabel)
  const kmText = String(kmLabel ?? 'KM 0').toUpperCase();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let kmFontSize = 30;
  ctx.font = `700 ${kmFontSize}px "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  while (kmFontSize > 18 && ctx.measureText(kmText).width > 122) {
    kmFontSize -= 2;
    ctx.font = `700 ${kmFontSize}px "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  }
  ctx.fillText(kmText, 81, 86);

  // Subtle European route accent pill / subtitle rule
  const biomeText = String(biomeLabel ?? 'ALPINE PASS').toUpperCase();
  const rightCenter = (divX + w - pad) * 0.5;
  const maxBiomeW = w - pad - divX - 34;

  // Main biome destination typography (auto-scaled so nothing ever clips)
  let biomeFontSize = 38;
  ctx.font = `800 ${biomeFontSize}px "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  while (biomeFontSize > 20 && ctx.measureText(biomeText).width > maxBiomeW) {
    biomeFontSize -= 2;
    ctx.font = `800 ${biomeFontSize}px "Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 32, 18, 0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(biomeText, rightCenter, 52);
  ctx.shadowColor = 'transparent';

  // Crisp subtle white horizontal rule + twin downward highway lane arrows
  const arrowY = 92;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(divX + 34, 78);
  ctx.lineTo(w - pad - 34, 78);
  ctx.stroke();

  const drawDownArrow = (ax, ay) => {
    ctx.fillStyle = '#f5f8f6';
    ctx.beginPath();
    ctx.moveTo(ax - 3.5, ay - 9);
    ctx.lineTo(ax + 3.5, ay - 9);
    ctx.lineTo(ax + 3.5, ay + 1);
    ctx.lineTo(ax + 9, ay + 1);
    ctx.lineTo(ax, ay + 13);
    ctx.lineTo(ax - 9, ay + 1);
    ctx.lineTo(ax - 3.5, ay + 1);
    ctx.closePath();
    ctx.fill();
  };

  drawDownArrow(rightCenter - 62, arrowY);
  drawDownArrow(rightCenter + 62, arrowY);

  // Subtle amber European highway distance dot badge between arrows
  ctx.fillStyle = '#f0b422';
  ctx.fillRect(rightCenter - 22, arrowY - 1, 44, 6);

  return finalizeTexture(canvas, {
    isColor: true,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    anisotropy: 4,
  });
}

// ---------------------------------------------------------------------------
// 13. Fast Baked Equirectangular Sky Environment Map (<10ms)
// ---------------------------------------------------------------------------

const SKY_ENV_PRESETS = {
  sunrise: {
    zenith: '#1e3260',
    mid: '#6a5b8a',
    horizon: '#f4a57a',
    ridge: '#2d2d45',
    ground: '#3d3938',
    nadir: '#1e1d20',
    sunColor: '#ffcf91',
    sunCore: '#fff6de',
    sunU: 0.72,
    sunV: 0.43,
    sunRadius: 0.085,
    cloudColor: 'rgba(255, 206, 174, 0.32)',
    stars: false,
  },
  day: {
    zenith: '#1f5fb3',
    mid: '#5ca0e6',
    horizon: '#d8eaff',
    ridge: '#536c87',
    ground: '#465448',
    nadir: '#293132',
    sunColor: '#fff2cc',
    sunCore: '#ffffff',
    sunU: 0.62,
    sunV: 0.25,
    sunRadius: 0.075,
    cloudColor: 'rgba(255, 255, 255, 0.34)',
    stars: false,
  },
  sunset: {
    zenith: '#1e1f4b',
    mid: '#7a3f6a',
    horizon: '#f6824b',
    ridge: '#281c2e',
    ground: '#362724',
    nadir: '#181417',
    sunColor: '#ff964a',
    sunCore: '#ffefc4',
    sunU: 0.28,
    sunV: 0.44,
    sunRadius: 0.095,
    cloudColor: 'rgba(255, 166, 120, 0.30)',
    stars: false,
  },
  night: {
    zenith: '#070b18',
    mid: '#111d3a',
    horizon: '#243a61',
    ridge: '#0d1424',
    ground: '#161b26',
    nadir: '#090b10',
    sunColor: '#7eb2f0',
    sunCore: '#e6f2ff',
    sunU: 0.36,
    sunV: 0.28,
    sunRadius: 0.055,
    cloudColor: 'rgba(130, 166, 218, 0.14)',
    stars: true,
  },
};

function resolveSkyPreset(timePreset) {
  if (typeof timePreset === 'string') {
    const key = timePreset.toLowerCase();
    if (key.includes('rise') || key.includes('dawn') || key.includes('morning')) return SKY_ENV_PRESETS.sunrise;
    if (key.includes('set') || key.includes('gold') || key.includes('dusk') || key.includes('even')) return SKY_ENV_PRESETS.sunset;
    if (key.includes('night') || key.includes('mid')) return SKY_ENV_PRESETS.night;
    return SKY_ENV_PRESETS.day;
  }

  if (timePreset && typeof timePreset === 'object') {
    const name = typeof timePreset.name === 'string'
      ? timePreset.name
      : typeof timePreset.id === 'string'
        ? timePreset.id
        : '';
    const base = name ? resolveSkyPreset(name) : SKY_ENV_PRESETS.day;
    const isNight =
      name.toLowerCase().includes('night') ||
      (timePreset.ambientIntensity != null && timePreset.ambientIntensity < 0.25);

    const zenith = toCssColor(timePreset.zenith ?? timePreset.skyTop ?? timePreset.topColor, base.zenith);
    const horizon = toCssColor(timePreset.horizon ?? timePreset.skyHorizon ?? timePreset.fogColor, base.horizon);
    const ground = toCssColor(timePreset.ground ?? timePreset.skyBottom ?? timePreset.hemiGround, base.ground);
    const sunColor = toCssColor(timePreset.sunColor ?? timePreset.lightColor, base.sunColor);

    const [zr, zg, zb] = parseColorToRgb(zenith);
    const [hr, hg, hb] = parseColorToRgb(horizon);
    const midFallback = `rgb(${Math.round(lerp(zr, hr, 0.52))}, ${Math.round(lerp(zg, hg, 0.52))}, ${Math.round(lerp(zb, hb, 0.52))})`;
    const mid = toCssColor(timePreset.mid ?? timePreset.skyMid, name ? base.mid : midFallback);

    let sunV = base.sunV;
    if (typeof timePreset.sunElevation === 'number') {
      sunV = clamp01(0.5 - timePreset.sunElevation / Math.PI);
    } else if (Array.isArray(timePreset.sunDir) && timePreset.sunDir.length === 3) {
      sunV = clamp01(0.5 - Math.asin(Math.max(-1, Math.min(1, timePreset.sunDir[1]))) / Math.PI);
    }

    return {
      ...base,
      zenith,
      mid,
      horizon,
      ground,
      sunColor,
      sunV,
      stars: isNight,
    };
  }

  return SKY_ENV_PRESETS.day;
}

export function createSkyEnvMap(renderer, timePreset = 'day') {
  const w = 256;
  const h = 128;
  const preset = resolveSkyPreset(timePreset);
  const { canvas, ctx } = makeCanvas(w, h);

  // Equirectangular vertical sky + horizon haze + ground bounce gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0.0, preset.zenith);
  skyGrad.addColorStop(0.28, preset.mid);
  skyGrad.addColorStop(0.47, preset.horizon);
  skyGrad.addColorStop(0.51, preset.horizon);
  skyGrad.addColorStop(0.57, preset.ground);
  skyGrad.addColorStop(1.0, preset.nadir);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Bright crisp horizon scattering band for automotive clearcoat horizon line
  const bandGrad = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.56);
  const [hr, hg, hb] = parseColorToRgb(preset.horizon);
  bandGrad.addColorStop(0.0, `rgba(${hr}, ${hg}, ${hb}, 0)`);
  bandGrad.addColorStop(0.52, `rgba(${Math.min(255, hr + 28)}, ${Math.min(255, hg + 28)}, ${Math.min(255, hb + 28)}, 0.42)`);
  bandGrad.addColorStop(1.0, `rgba(${hr}, ${hg}, ${hb}, 0)`);
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, h * 0.42, w, h * 0.14);

  // Subtle wispy upper cloud streaks (wrapped horizontally for seamless seam)
  const rand = mulberry32(preset.stars ? 331 : 719);
  ctx.fillStyle = preset.cloudColor;
  for (let i = 0; i < 14; i++) {
    const cx = rand() * w;
    const cy = h * (0.14 + rand() * 0.28);
    const rw = 16 + rand() * 32;
    const rh = 2.5 + rand() * 4.5;
    for (const shift of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(cx + shift, cy, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Faint upper-hemisphere star specks for night sky reflections
  if (preset.stars) {
    for (let i = 0; i < 90; i++) {
      const sx = rand() * w;
      const sy = rand() * h * 0.42;
      const br = 0.4 + rand() * 0.6;
      ctx.fillStyle = `rgba(220, 236, 255, ${br.toFixed(2)})`;
      ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // Soft distant alpine ridge silhouette band (creates realistic specular contrast)
  ctx.fillStyle = preset.ridge;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  for (let x = 0; x <= w; x += 2) {
    const t = (x / w) * Math.PI * 2;
    const peak =
      Math.abs(Math.sin(t * 3 + 0.4)) * 5.2 +
      Math.abs(Math.sin(t * 7 + 1.8)) * 3.1 +
      Math.abs(Math.sin(t * 13 + 0.9)) * 1.4;
    ctx.lineTo(x, h * 0.515 - peak);
  }
  ctx.lineTo(w, h * 0.535);
  ctx.lineTo(0, h * 0.535);
  ctx.closePath();
  ctx.fill();

  // Bright sun / moon atmospheric glow & crisp core (drawn wrapped at X seams)
  const sx = preset.sunU * w;
  const sy = preset.sunV * h;
  const haloR = preset.sunRadius * w * 2.1;
  const midR = preset.sunRadius * w * 0.95;
  const coreR = preset.sunRadius * w * 0.24;
  const [sr, sg, sb] = parseColorToRgb(preset.sunColor);

  for (const shift of [-w, 0, w]) {
    const px = sx + shift;
    if (px < -haloR || px > w + haloR) continue;

    const halo = ctx.createRadialGradient(px, sy, 0, px, sy, haloR);
    halo.addColorStop(0.0, `rgba(${sr}, ${sg}, ${sb}, 0.68)`);
    halo.addColorStop(0.32, `rgba(${sr}, ${sg}, ${sb}, 0.28)`);
    halo.addColorStop(1.0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, sy, haloR, 0, Math.PI * 2);
    ctx.fill();

    const mid = ctx.createRadialGradient(px, sy, 0, px, sy, midR);
    mid.addColorStop(0.0, preset.sunCore);
    mid.addColorStop(0.42, `rgba(${sr}, ${sg}, ${sb}, 0.72)`);
    mid.addColorStop(1.0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.arc(px, sy, midR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = preset.sunCore;
    ctx.beginPath();
    ctx.arc(px, sy, coreR, 0, Math.PI * 2);
    ctx.fill();
  }

  const equiTex = new THREE.CanvasTexture(canvas);
  equiTex.mapping = THREE.EquirectangularReflectionMapping;
  equiTex.colorSpace = THREE.SRGBColorSpace;
  equiTex.needsUpdate = true;

  if (!renderer) {
    return equiTex;
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(equiTex);
  equiTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

// ============================================================================
// Alpha-Cutout Botanical Leaf Card & Bark Textures (SpeedTree-style 60 FPS!)
// ============================================================================

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createBarkTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(404);

  ctx.fillStyle = '#47372a';
  ctx.fillRect(0, 0, w, h);

  // Deep vertical bark fissures
  for (let i = 0; i < 65; i++) {
    const x = rng() * w;
    const width = 1.5 + rng() * 5;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(26,18,13,0.65)' : 'rgba(98,80,64,0.38)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 32) {
      ctx.lineTo(x + (rng() - 0.5) * 4, y);
    }
    ctx.lineTo(x + width, h);
    ctx.lineTo(x + width, 0);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPineBoughTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(1337);
  ctx.clearRect(0, 0, size, size);

  const drawShoot = (x0, y0, angle, length, spread, needleCount, shade) => {
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;

    // Needles radiating both sides along the twig
    for (let i = 0; i < needleCount; i++) {
      const t = i / needleCount;
      const bx = x0 + (x1 - x0) * t;
      const by = y0 + (y1 - y0) * t;
      const nLen = (1 - t * 0.48) * spread * (0.78 + rng() * 0.42);
      for (const side of [-1, 1]) {
        const na = angle + side * (0.52 + rng() * 0.55);
        const nx = bx + Math.cos(na) * nLen;
        const ny = by + Math.sin(na) * nLen;
        const lum = Math.round(135 + t * 75 + (rng() - 0.5) * 35) * shade;
        const g = Math.min(255, Math.round(lum * 1.12));
        const r = Math.min(255, Math.round(lum * 0.92));
        const b = Math.min(255, Math.round(lum * 0.9));
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 4.2 + rng() * 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(nx, ny);
        ctx.stroke();
      }
    }

    // Dark woody twig center
    ctx.strokeStyle = '#3b2c20';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };

  // Main spine pointing UP (v=0 base at bottom -> v=1 tip at top)
  const cx = size * 0.5;
  drawShoot(cx, size * 0.92, -Math.PI / 2, size * 0.80, 56, 48, 0.85);
  // Lateral drooping sub-shoots fanning out symmetrically
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const by = size * (0.86 - t * 0.62);
    const len = size * (0.38 - t * 0.19);
    const spread = 46 - t * 14;
    for (const side of [-1, 1]) {
      const ang = -Math.PI / 2 + side * (0.68 + (1 - t) * 0.34 + (rng() - 0.5) * 0.12);
      drawShoot(cx + side * 6, by, ang, len, spread, 26 - i * 2, 0.95 + t * 0.18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLeafClusterTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(2026);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;

  // Delicate forked twig skeleton
  ctx.strokeStyle = '#3f2f22';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.9);
  ctx.quadraticCurveTo(cx - 12, cy + 40, cx + 8, cy - 60);
  ctx.stroke();

  const twigs = [
    [cx - 4, cy + 45, cx - 135, cy - 45],
    [cx + 2, cy + 30, cx + 140, cy - 55],
    [cx + 6, cy - 20, cx - 95, cy - 165],
    [cx + 6, cy - 35, cx + 100, cy - 160],
  ];
  ctx.lineWidth = 4;
  for (const [x0, y0, x1, y1] of twigs) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Paint ~72 neutral-tinted serrated oval leaves (tinted per biome via instanceColor!)
  const drawLeaf = (x, y, ang, len, wid, bright) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const v = Math.round(140 + bright * 112);
    ctx.fillStyle = `rgb(${Math.round(v * 0.96)},${v},${Math.round(v * 0.92)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid * 0.9, -len * 0.35, 0, -len);
    ctx.quadraticCurveTo(-wid * 0.9, -len * 0.35, 0, 0);
    ctx.fill();
    // Crisp midrib vein
    ctx.strokeStyle = `rgba(40,40,40,0.28)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len * 0.88);
    ctx.stroke();
    ctx.restore();
  };

  for (let i = 0; i < 82; i++) {
    const r = Math.sqrt(rng()) * (size * 0.39);
    const a = rng() * Math.PI * 2;
    const lx = cx + Math.cos(a) * r;
    const ly = cy - 15 + Math.sin(a) * r * 0.92;
    const leafAng = Math.atan2(ly - cy, lx - cx) + Math.PI * 0.5 + (rng() - 0.5) * 0.9;
    const len = 46 + rng() * 38;
    const wid = len * (0.36 + rng() * 0.14);
    const bright = 0.25 + (1 - r / (size * 0.42)) * 0.25 + (1 - ly / size) * 0.45 + rng() * 0.12;
    drawLeaf(lx, ly, leafAng, len, wid, Math.min(1, bright));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createSakuraClusterTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(8888);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;

  // Dark graceful cherry twig
  ctx.strokeStyle = '#332227';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 10, size * 0.92);
  ctx.quadraticCurveTo(cx + 22, cy + 25, cx - 8, cy - 125);
  ctx.stroke();

  // Paint ~54 delicate 5-petal sakura cherry blossoms
  const drawBlossom = (x, y, rad, rot, tint) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    for (let p = 0; p < 5; p++) {
      const pa = (p * Math.PI * 2) / 5;
      ctx.save();
      ctx.rotate(pa);
      const r = 248;
      const g = Math.round(166 + tint * 78);
      const b = Math.round(196 + tint * 52);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(0, -rad * 0.18);
      ctx.quadraticCurveTo(rad * 0.52, -rad * 0.55, rad * 0.14, -rad);
      ctx.lineTo(0, -rad * 0.84);
      ctx.lineTo(-rad * 0.14, -rad);
      ctx.quadraticCurveTo(-rad * 0.52, -rad * 0.55, 0, -rad * 0.18);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e0608a';
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 62; i++) {
    const r = Math.sqrt(rng()) * (size * 0.40);
    const a = rng() * Math.PI * 2;
    const bx = cx + Math.cos(a) * r;
    const by = cy - 12 + Math.sin(a) * r * 0.9;
    drawBlossom(bx, by, 26 + rng() * 20, rng() * Math.PI * 2, rng());
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCypressSprigTexture() {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = seededRand(5150);
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  for (let i = 0; i < 160; i++) {
    const t = i / 160; // 0 bottom -> 1 top
    const y = h * (0.94 - t * 0.88);
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI) * (w * 0.42);
    const bx = cx + (rng() - 0.5) * env * 1.45;
    const len = 24 + rng() * 32;
    const ang = -Math.PI / 2 + (bx < cx ? -0.25 : 0.25) + (rng() - 0.5) * 0.45;
    const v = Math.round(115 + (1 - Math.abs(bx - cx) / (w * 0.5)) * 75 + t * 50);
    ctx.strokeStyle = `rgb(${Math.round(v * 0.88)},${Math.min(255, Math.round(v * 1.12))},${Math.round(v * 0.9)})`;
    ctx.lineWidth = 7 + rng() * 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
