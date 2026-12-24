import * as THREE from 'three';
import { roadElevationY, roadSlopeY } from '../core/config.js';
import { createSmokeTexture } from '../core/textures.js';

const MOTE_BOX_X = 56;
const MOTE_BOX_Z = 88;
const MOTE_MIN_Y = 0.55;
const MOTE_MAX_Y = 12.5;

const PETAL_BOX_X = 24;
const PETAL_BOX_Z = 68;
const PETAL_MIN_Y = 0.25;
const PETAL_MAX_Y = 9.5;

const PETAL_THEMES = {
  sakura: { colorA: 0xffa6c9, colorB: 0xffe8f2 },
  autumn: { colorA: 0xe63c1e, colorB: 0xf7be2e },
  canopy_avenue: { colorA: 0x62c43a, colorB: 0xebd846 },
};

const MAX_SKIDS = 340;
const SKID_WIDTH = 0.34;
const SKID_MIN_SEG = 0.22;
const SKID_MAX_SEG = 12.0;
const SKID_Y_OFFSET = 0.04;
const SKID_OVERLAP = 0.03;
const REAR_WHEEL_OFFSETS = [
  { x: -0.84, y: 0.04, z: 1.49 },
  { x: 0.84, y: 0.04, z: 1.49 },
];

const MOTE_STYLES = {
  dawn: { colorA: 0xffd7a8, colorB: 0xffe8cc, opacity: 0.28, size: 0.14, drift: 0.7 },
  day: { colorA: 0xfff4c2, colorB: 0xffffff, opacity: 0.18, size: 0.12, drift: 0.6 },
  golden: { colorA: 0xffba5c, colorB: 0xffe096, opacity: 0.32, size: 0.16, drift: 0.75 },
  night: { colorA: 0x8ef5ff, colorB: 0xffd966, opacity: 0.42, size: 0.18, drift: 0.85 },
};

function createSparkTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 224, 128, 0.95)');
  grad.addColorStop(0.55, 'rgba(255, 130, 32, 0.45)');
  grad.addColorStop(1.0, 'rgba(255, 64, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMoteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPetalTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size * 0.5;

  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(-0.28);

  // Crisp asymmetric petal / leaf silhouette
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(18, -16, 20, 10, 0, 24);
  ctx.bezierCurveTo(-18, 12, -16, -14, 0, -24);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-14, -22, 14, 22);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.6, 'rgba(245, 245, 245, 0.92)');
  grad.addColorStop(1.0, 'rgba(215, 215, 215, 0.85)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle central rib highlight for leaf/petal definition
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(2, 0, 0, 19);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSkidTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    // Slight deterministic rubber grain streak along tire travel axis
    const streakWave = 0.92 + 0.08 * Math.sin(v * Math.PI * 6);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      // Soft feathered outer edges so twin arcs blend seamlessly into asphalt
      const edge = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u));
      // Subtle dual circumferential grooves mimicking wide rear performance tire tread
      const g1 = smoothstep(0.015, 0.055, Math.abs(u - 0.34));
      const g2 = smoothstep(0.015, 0.055, Math.abs(u - 0.66));
      const tread = 0.38 + 0.62 * Math.min(g1, g2);
      // Heavier shoulder contact pressure for authentic racing rubber feel
      const shoulder = 0.86 + 0.14 * Math.sin(u * Math.PI * 2 - Math.PI * 0.5) * 0.5 + 0.07;
      const noise = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;
      const grain = 0.88 + noise * 0.16;

      const alpha = Math.max(0, Math.min(1, edge * tread * shoulder * streakWave * grain));
      const i = (y * size + x) * 4;
      d[i] = 12;
      d[i + 1] = 12;
      d[i + 2] = 15;
      d[i + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeSoftPointShader(texture, additive = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uScale: { value: 400.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aRot;
      varying float vAlpha;
      varying float vRot;
      varying vec3 vColor;
      uniform float uScale;
      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vRot = aRot;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mvPosition.z);
        gl_PointSize = clamp(aSize * (uScale / dist), 1.0, 260.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vRot;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float s = sin(vRot);
        float c = cos(vRot);
        uv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
        vec4 tex = texture2D(uMap, uv);
        float alpha = tex.a * vAlpha * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export class ParticleSystem {
  constructor(scene, quality) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'particle-system';
    this.scene.add(this.group);

    this.smokeTexture = createSmokeTexture();
    this.sparkTexture = createSparkTexture();
    this.moteTexture = createMoteTexture();
    this.petalTexture = createPetalTexture();
    this.skidTexture = createSkidTexture();

    this.smokePool = null;
    this.nitroPool = null;
    this.sparkPool = null;
    this.motePool = null;
    this.petalPool = null;
    this.skidPool = null;
    this.maxSkids = MAX_SKIDS;

    this.smokeCursor = 0;
    this.nitroCursor = 0;
    this.sparkCursor = 0;
    this.skidCursor = 0;
    this.smokeAccum = 0;
    this.nitroAccum = 0;
    this.time = 0;
    this.currentMoteOpacity = MOTE_STYLES.day.opacity;
    this.currentPetalOpacity = 0;
    this.pixelRatio = 1;

    this._prevWheelValid = [false, false];
    this._prevWheelPos = [new THREE.Vector3(), new THREE.Vector3()];

    // Reusable scratch vectors & matrices (zero per-frame GC)
    this._vLocal = new THREE.Vector3();
    this._vRight = new THREE.Vector3();
    this._vBack = new THREE.Vector3();
    this._vCurr = new THREE.Vector3();
    this._vMid = new THREE.Vector3();
    this._vScale = new THREE.Vector3();
    this._vSkidDir = new THREE.Vector3();
    this._vSkidNorm = new THREE.Vector3();
    this._vSkidRight = new THREE.Vector3();
    this._vSkidUp = new THREE.Vector3();
    this._skidBasis = new THREE.Matrix4();
    this._skidMatrix = new THREE.Matrix4();
    this._skidQuat = new THREE.Quaternion();
    this._vColorA = new THREE.Color();
    this._vColorB = new THREE.Color();
    this._vMix = new THREE.Color();

    this._initSkidPool();
    this.rebuild(quality);
  }

  _initSkidPool() {
    const count = this.maxSkids;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);

    const alphas = new Float32Array(count);
    const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
    geo.setAttribute('aAlpha', alphaAttr);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.skidTexture },
      },
      vertexShader: `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vViewDist;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vViewDist = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vViewDist;
        void main() {
          if (vAlpha <= 0.005) discard;
          float mask = texture2D(uMap, vUv).a;
          float distFade = 1.0 - smoothstep(135.0, 260.0, vViewDist);
          float alpha = mask * vAlpha * distFade;
          if (alpha <= 0.005) discard;
          gl_FragColor = vec4(0.018, 0.018, 0.022, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'skid-marks';
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    this.group.add(mesh);

    this.skidPool = { count, geo, mat, mesh, alphas, alphaAttr };
    this.clearSkids();
  }

  clearSkids() {
    const sk = this.skidPool;
    if (!sk) return;

    this._vMid.set(0, -9999, 0);
    this._skidQuat.identity();
    this._vScale.set(0, 0, 0);
    this._skidMatrix.compose(this._vMid, this._skidQuat, this._vScale);

    sk.alphas.fill(0);
    for (let i = 0; i < sk.count; i++) {
      sk.mesh.setMatrixAt(i, this._skidMatrix);
    }
    sk.mesh.instanceMatrix.needsUpdate = true;
    sk.alphaAttr.needsUpdate = true;
    this.skidCursor = 0;
    this._prevWheelValid[0] = false;
    this._prevWheelValid[1] = false;
  }

  _placeSkidSegment(prev, curr, segLen, intensity) {
    const sk = this.skidPool;
    if (!sk) return;

    const i = this.skidCursor;
    this.skidCursor = (i + 1) % sk.count;

    this._vMid.addVectors(prev, curr).multiplyScalar(0.5);
    this._vSkidDir.subVectors(curr, prev).multiplyScalar(1 / segLen);

    // Exact highway surface normal at midpoint so strip lies flush across crests & dips
    const slopeY = roadSlopeY(this._vMid.z);
    this._vSkidNorm.set(0, 1, -slopeY).normalize();

    if (Math.abs(this._vSkidDir.dot(this._vSkidNorm)) > 0.99) {
      this._vSkidRight.set(1, 0, 0);
    } else {
      this._vSkidRight.crossVectors(this._vSkidNorm, this._vSkidDir).normalize();
    }
    this._vSkidUp.crossVectors(this._vSkidDir, this._vSkidRight).normalize();

    this._skidBasis.makeBasis(this._vSkidRight, this._vSkidUp, this._vSkidDir);
    this._skidQuat.setFromRotationMatrix(this._skidBasis);
    this._vScale.set(SKID_WIDTH, 1, segLen + SKID_OVERLAP);
    this._skidMatrix.compose(this._vMid, this._skidQuat, this._vScale);

    sk.mesh.setMatrixAt(i, this._skidMatrix);
    // Opacity scales clearly with drift intensity with subtle per-segment rubber texture variation
    sk.alphas[i] = Math.min(0.84, (0.22 + intensity * 0.58) * (0.9 + Math.random() * 0.14));
  }

  _buildPointPool(count, texture, additive) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const rots = new Float32Array(count);

    // Push inactive particles out of sight
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] = -9999;
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 1;
      colors[i * 3 + 2] = 1;
      sizes[i] = 0.0;
      alphas[i] = 0.0;
      rots[i] = 0.0;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aRot', new THREE.BufferAttribute(rots, 1));

    const mat = makeSoftPointShader(texture, additive);
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = additive ? 3 : 2;
    this.group.add(points);

    return {
      count,
      geo,
      mat,
      points,
      positions,
      colors,
      sizes,
      alphas,
      rots,
      vx: new Float32Array(count),
      vy: new Float32Array(count),
      vz: new Float32Array(count),
      life: new Float32Array(count),
      maxLife: new Float32Array(count),
      baseSize: new Float32Array(count),
      rotSpeed: new Float32Array(count),
      phase: new Float32Array(count),
      huePick: new Float32Array(count),
    };
  }

  _disposePool(pool) {
    if (!pool) return;
    this.group.remove(pool.points);
    pool.geo.dispose();
    pool.mat.dispose();
  }

  dispose() {
    this._disposePool(this.smokePool);
    this._disposePool(this.nitroPool);
    this._disposePool(this.sparkPool);
    this._disposePool(this.motePool);
    this._disposePool(this.petalPool);
    if (this.skidPool) {
      this.group.remove(this.skidPool.mesh);
      this.skidPool.geo.dispose();
      this.skidPool.mat.dispose();
      this.skidPool = null;
    }
    this.smokePool = null;
    this.nitroPool = null;
    this.sparkPool = null;
    this.motePool = null;
    this.petalPool = null;

    this.smokeTexture.dispose();
    this.sparkTexture.dispose();
    this.moteTexture.dispose();
    this.petalTexture.dispose();
    this.skidTexture.dispose();
    this.scene.remove(this.group);
  }

  rebuild(quality) {
    this._disposePool(this.smokePool);
    this._disposePool(this.nitroPool);
    this._disposePool(this.sparkPool);
    this._disposePool(this.motePool);
    this._disposePool(this.petalPool);

    const smokeCount = Math.max(8, Math.floor(quality?.smokeCount ?? 36));
    const nitroCount = Math.max(10, Math.floor(smokeCount * 0.65));
    const sparkCount = Math.max(8, Math.floor(quality?.sparkCount ?? 28));
    const moteCount = Math.max(16, Math.floor(quality?.moteCount ?? 80));
    const petalCount = Math.max(64, Math.floor(moteCount * 1.6));
    this.pixelRatio = Math.min(quality?.pixelRatio ?? 1, window.devicePixelRatio || 1);

    this.smokePool = this._buildPointPool(smokeCount, this.smokeTexture, false);
    this.nitroPool = this._buildPointPool(nitroCount, this.smokeTexture, true);
    this.sparkPool = this._buildPointPool(sparkCount, this.sparkTexture, true);
    this.motePool = this._buildPointPool(moteCount, this.moteTexture, true);
    this.petalPool = this._buildPointPool(petalCount, this.petalTexture, false);
    this.petalPool.mat.uniforms.uOpacity.value = this.currentPetalOpacity;

    this.smokeCursor = 0;
    this.nitroCursor = 0;
    this.sparkCursor = 0;
    this.smokeAccum = 0;
    this.nitroAccum = 0;

    // Seed ambient dust motes / fireflies in a seamless wrapping box around origin
    const mp = this.motePool;
    for (let i = 0; i < mp.count; i++) {
      const mx = (Math.random() - 0.5) * MOTE_BOX_X;
      const mz = -MOTE_BOX_Z * 0.72 + Math.random() * MOTE_BOX_Z;
      const my = roadElevationY(mz) + MOTE_MIN_Y + Math.random() * (MOTE_MAX_Y - MOTE_MIN_Y);
      const i3 = i * 3;
      mp.positions[i3] = mx;
      mp.positions[i3 + 1] = my;
      mp.positions[i3 + 2] = mz;
      mp.vx[i] = (Math.random() - 0.5) * 0.9;
      mp.vy[i] = (Math.random() - 0.5) * 0.4;
      mp.vz[i] = (Math.random() - 0.5) * 0.7;
      mp.phase[i] = Math.random() * Math.PI * 2;
      mp.huePick[i] = Math.random();
      mp.baseSize[i] = 0.65 + Math.random() * 0.95;
      mp.sizes[i] = 0.28 * mp.baseSize[i];
      mp.alphas[i] = 0.6;
    }
    mp.geo.attributes.position.needsUpdate = true;
    mp.geo.attributes.aSize.needsUpdate = true;
    mp.geo.attributes.aAlpha.needsUpdate = true;

    // Seed falling petals / autumn leaves in a seamless wrapping box around origin
    const pp = this.petalPool;
    for (let i = 0; i < pp.count; i++) {
      const px = (Math.random() - 0.5) * PETAL_BOX_X;
      const pz = -PETAL_BOX_Z * 0.75 + Math.random() * PETAL_BOX_Z;
      const py = roadElevationY(pz) + PETAL_MIN_Y + Math.random() * (PETAL_MAX_Y - PETAL_MIN_Y);
      const i3 = i * 3;
      pp.positions[i3] = px;
      pp.positions[i3 + 1] = py;
      pp.positions[i3 + 2] = pz;
      pp.vx[i] = (Math.random() - 0.5) * 1.1;
      pp.vy[i] = -(1.15 + Math.random() * 1.35);
      pp.vz[i] = (Math.random() - 0.5) * 0.8;
      pp.phase[i] = Math.random() * Math.PI * 2;
      pp.huePick[i] = Math.random();
      pp.baseSize[i] = 0.26 + Math.random() * 0.22;
      pp.sizes[i] = pp.baseSize[i];
      pp.rots[i] = Math.random() * Math.PI * 2;
      pp.rotSpeed[i] = (Math.random() - 0.5) * 3.2;
      pp.alphas[i] = 0.9;
    }
    pp.geo.attributes.position.needsUpdate = true;
    pp.geo.attributes.aSize.needsUpdate = true;
    pp.geo.attributes.aAlpha.needsUpdate = true;
    pp.geo.attributes.aRot.needsUpdate = true;
  }

  _spawnSmokePuff(x, y, z, vx, vy, vz, size, maxLife, shade, intensity = 1) {
    const p = this.smokePool;
    if (!p) return;
    const i = this.smokeCursor;
    this.smokeCursor = (i + 1) % p.count;
    const i3 = i * 3;

    p.positions[i3] = x;
    p.positions[i3 + 1] = y;
    p.positions[i3 + 2] = z;
    p.vx[i] = vx;
    p.vy[i] = vy;
    p.vz[i] = vz;
    p.life[i] = 0;
    p.maxLife[i] = maxLife;
    p.baseSize[i] = size;
    p.sizes[i] = size * 0.52;
    p.alphas[i] = 0.25 + intensity * 0.35;
    p.rots[i] = Math.random() * Math.PI * 2;
    p.rotSpeed[i] = (Math.random() - 0.5) * 3.0;
    p.phase[i] = Math.random() * Math.PI * 2;
    p.huePick[i] = intensity;

    p.colors[i3] = shade;
    p.colors[i3 + 1] = Math.min(1, shade + 0.012);
    p.colors[i3 + 2] = Math.min(1, shade + 0.036);
  }

  _spawnNitroPuff(x, y, z, vx, vy, vz, size, maxLife) {
    const p = this.nitroPool;
    if (!p) return;
    const i = this.nitroCursor;
    this.nitroCursor = (i + 1) % p.count;
    const i3 = i * 3;

    p.positions[i3] = x;
    p.positions[i3 + 1] = y;
    p.positions[i3 + 2] = z;
    p.vx[i] = vx;
    p.vy[i] = vy;
    p.vz[i] = vz;
    p.life[i] = 0;
    p.maxLife[i] = maxLife;
    p.baseSize[i] = size;
    p.sizes[i] = size * 0.65;
    p.alphas[i] = 0.85;
    p.rots[i] = Math.random() * Math.PI * 2;
    p.rotSpeed[i] = (Math.random() - 0.5) * 4.5;

    p.colors[i3] = 0.36;
    p.colors[i3 + 1] = 0.94;
    p.colors[i3 + 2] = 1.0;
  }

  emitSparks(x, y, z, count = 10) {
    const p = this.sparkPool;
    if (!p) return;
    const n = Math.min(Math.max(1, Math.floor(count)), p.count);

    for (let k = 0; k < n; k++) {
      const i = this.sparkCursor;
      this.sparkCursor = (i + 1) % p.count;
      const i3 = i * 3;

      const angle = Math.random() * Math.PI * 2;
      const hSpeed = 5.5 + Math.random() * 13.5;
      p.positions[i3] = x + (Math.random() - 0.5) * 0.35;
      p.positions[i3 + 1] = y + Math.random() * 0.25;
      p.positions[i3 + 2] = z + (Math.random() - 0.5) * 0.35;

      p.vx[i] = Math.cos(angle) * hSpeed;
      p.vy[i] = 3.2 + Math.random() * 8.5;
      p.vz[i] = Math.sin(angle) * hSpeed;
      p.life[i] = 0;
      p.maxLife[i] = 0.28 + Math.random() * 0.38;
      p.baseSize[i] = 0.24 + Math.random() * 0.26;
      p.sizes[i] = p.baseSize[i];
      p.alphas[i] = 1.0;
      p.rots[i] = 0;

      // White-hot to bright amber initial spark tint
      p.colors[i3] = 1.0;
      p.colors[i3 + 1] = 0.78 + Math.random() * 0.2;
      p.colors[i3 + 2] = 0.26 + Math.random() * 0.42;
    }
  }

  _updateBillboardScale() {
    const h = Math.min(window.innerHeight || 720, 2160);
    // Perspective factor for ~60 deg FOV: ~0.866 * drawingBufferHeight
    const scale = h * 0.86 * this.pixelRatio;
    this.smokePool.mat.uniforms.uScale.value = scale;
    this.nitroPool.mat.uniforms.uScale.value = scale;
    this.sparkPool.mat.uniforms.uScale.value = scale;
    this.motePool.mat.uniforms.uScale.value = scale;
    if (this.petalPool) this.petalPool.mat.uniforms.uScale.value = scale;
  }

  update(dt, { carGroup, carY, drifting = false, driftIntensity, nitroActive = false, timePresetId = 'day', speed = 0, zone = '', biomeId = '' } = {}) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.time += safeDt;
    this._updateBillboardScale();

    const refX = carGroup ? carGroup.position.x : 0;
    const refZ = carGroup ? carGroup.position.z : 0;
    const refY = carY !== undefined ? carY : (carGroup ? carGroup.position.y : roadElevationY(refZ));

    if (carGroup) {
      this._vRight.set(1, 0, 0).applyQuaternion(carGroup.quaternion);
      this._vBack.set(0, 0, 1).applyQuaternion(carGroup.quaternion);
    } else {
      this._vRight.set(1, 0, 0);
      this._vBack.set(0, 0, 1);
    }

    // Safely resolve drift state & intensity while staying compatible with callers omitting driftIntensity
    const hasDriftIntensity = driftIntensity !== undefined && driftIntensity !== null;
    const rawIntensity = hasDriftIntensity ? Number(driftIntensity) : (drifting ? 1 : 0);
    const driftPower = Number.isFinite(rawIntensity) ? Math.max(0, Math.min(1, rawIntensity)) : 0;
    const isDrifting = driftPower > 0.02 && (Boolean(drifting) || (hasDriftIntensity && driftPower > 0.15));

    // 1. Lay persistent twin rubber skid marks tracking both rear wheels along actual travel segments
    if (carGroup && isDrifting && Math.abs(speed) > 4) {
      let wroteSkid = false;
      for (let w = 0; w < 2; w++) {
        const off = REAR_WHEEL_OFFSETS[w];
        this._vLocal.set(off.x, off.y, off.z).applyQuaternion(carGroup.quaternion);
        const wx = refX + this._vLocal.x;
        const wz = refZ + this._vLocal.z;
        const wy = roadElevationY(wz) + SKID_Y_OFFSET;
        this._vCurr.set(wx, wy, wz);

        if (!this._prevWheelValid[w]) {
          this._prevWheelPos[w].copy(this._vCurr);
          this._prevWheelValid[w] = true;
          continue;
        }

        const segLen = this._prevWheelPos[w].distanceTo(this._vCurr);
        if (segLen > SKID_MAX_SEG) {
          // Handle teleport/reset discontinuities without stretching a line across the map
          this._prevWheelPos[w].copy(this._vCurr);
          continue;
        }
        if (segLen >= SKID_MIN_SEG) {
          this._placeSkidSegment(this._prevWheelPos[w], this._vCurr, segLen, driftPower);
          this._prevWheelPos[w].copy(this._vCurr);
          wroteSkid = true;
        }
      }
      if (wroteSkid && this.skidPool) {
        this.skidPool.mesh.instanceMatrix.needsUpdate = true;
        this.skidPool.alphaAttr.needsUpdate = true;
      }
    } else {
      this._prevWheelValid[0] = false;
      this._prevWheelValid[1] = false;
    }

    // 2. Emit thick billowing tire smoke from both rear wheel contact patches during drifting
    if (carGroup && isDrifting && Math.abs(speed) > 6 && this.smokePool) {
      const avgLife = 0.72 + driftPower * 0.52;
      // Scale emission dynamically with pool size so plumes stay dense without abrupt puff popping
      const poolPairsPerSec = Math.min(28, Math.max(9, this.smokePool.count / (2 * avgLife)));
      const emitRate = poolPairsPerSec * (0.48 + 0.52 * driftPower);
      this.smokeAccum = Math.min(this.smokeAccum + safeDt * emitRate, 3);

      while (this.smokeAccum >= 1) {
        this.smokeAccum -= 1;
        for (let w = 0; w < 2; w++) {
          const off = REAR_WHEEL_OFFSETS[w];
          const sideSign = Math.sign(off.x);
          this._vLocal.set(off.x, 0.14, off.z).applyQuaternion(carGroup.quaternion);
          const wx = refX + this._vLocal.x + (Math.random() - 0.5) * 0.24;
          const wz = refZ + this._vLocal.z + (Math.random() - 0.5) * 0.24;
          const wy = roadElevationY(wz) + 0.16 + Math.random() * 0.08;

          const outKick = sideSign * (1.85 + driftPower * 2.15 + Math.random() * 1.55);
          const backKick = 1.2 + Math.random() * 2.35;
          const vx = this._vRight.x * outKick + this._vBack.x * backKick + (Math.random() - 0.5) * 1.15;
          const vy = 0.95 + driftPower * 0.5 + Math.random() * 1.15;
          const vz = this._vRight.z * outKick + this._vBack.z * backKick + (Math.random() - 0.5) * 1.15;
          const shade = 0.80 + Math.random() * 0.16;
          const size = (1.28 + driftPower * 0.62) + Math.random() * 0.64;
          const life = (0.64 + driftPower * 0.42) + Math.random() * 0.42;
          this._spawnSmokePuff(wx, wy, wz, vx, vy, vz, size, life, shade, driftPower);
        }
      }
    } else {
      this.smokeAccum = 0;
    }

    // 3. Emit cyan-tinted exhaust trail puffs during nitroActive
    if (carGroup && nitroActive) {
      this.nitroAccum += safeDt * 42;
      while (this.nitroAccum >= 1) {
        this.nitroAccum -= 1;
        for (const side of [-0.52, 0.52]) {
          this._vLocal.set(side, 0.34, 2.20).applyQuaternion(carGroup.quaternion);
          const wx = refX + this._vLocal.x + (Math.random() - 0.5) * 0.08;
          const wy = refY + this._vLocal.y + (Math.random() - 0.5) * 0.06;
          const wz = refZ + this._vLocal.z;
          const jet = 7.5 + Math.random() * 5.0;
          this._spawnNitroPuff(
            wx,
            wy,
            wz,
            this._vBack.x * jet + (Math.random() - 0.5) * 1.1,
            (Math.random() - 0.35) * 0.8,
            this._vBack.z * jet + (Math.random() - 0.5) * 1.1,
            0.55 + Math.random() * 0.32,
            0.18 + Math.random() * 0.16,
          );
        }
      }
    } else {
      this.nitroAccum = 0;
    }

    // 4. Step smoke pool (billowing swirl + lush outward expansion)
    const sp = this.smokePool;
    const smokeDrag = Math.exp(-1.85 * safeDt);
    for (let i = 0; i < sp.count; i++) {
      if (sp.alphas[i] <= 0) continue;
      sp.life[i] += safeDt;
      if (sp.life[i] >= sp.maxLife[i]) {
        sp.alphas[i] = 0;
        sp.positions[i * 3 + 1] = -9999;
        continue;
      }
      const t = sp.life[i] / sp.maxLife[i];
      const i3 = i * 3;
      const ph = sp.phase[i];
      const curl = Math.sin(this.time * 3.8 + ph) * 1.45 * safeDt;
      sp.vx[i] = sp.vx[i] * smokeDrag + curl * this._vRight.x;
      sp.vz[i] = sp.vz[i] * smokeDrag + curl * this._vRight.z;
      sp.vy[i] += (0.58 - t * 0.25) * safeDt;
      sp.positions[i3] += sp.vx[i] * safeDt;
      sp.positions[i3 + 1] += sp.vy[i] * safeDt;
      sp.positions[i3 + 2] += sp.vz[i] * safeDt;
      sp.rots[i] += sp.rotSpeed[i] * (0.65 + 0.55 * (1 - t)) * safeDt;
      sp.sizes[i] = sp.baseSize[i] * (0.52 + t * 2.85);
      // Quick puff-in, thick billowing hold, smooth lingering fade-out scaled by driftIntensity
      const peakAlpha = 0.28 + sp.huePick[i] * 0.36;
      sp.alphas[i] = Math.min(1, t * 6.5) * Math.pow(1 - t, 1.55) * peakAlpha;
    }
    sp.geo.attributes.position.needsUpdate = true;
    sp.geo.attributes.aSize.needsUpdate = true;
    sp.geo.attributes.aAlpha.needsUpdate = true;
    sp.geo.attributes.aRot.needsUpdate = true;
    sp.geo.attributes.color.needsUpdate = true;

    // 5. Step nitro exhaust pool
    const np = this.nitroPool;
    const nitroDrag = Math.exp(-3.5 * safeDt);
    for (let i = 0; i < np.count; i++) {
      if (np.alphas[i] <= 0) continue;
      np.life[i] += safeDt;
      if (np.life[i] >= np.maxLife[i]) {
        np.alphas[i] = 0;
        np.positions[i * 3 + 1] = -9999;
        continue;
      }
      const t = np.life[i] / np.maxLife[i];
      const i3 = i * 3;
      np.vx[i] *= nitroDrag;
      np.vy[i] *= nitroDrag;
      np.vz[i] *= nitroDrag;
      np.positions[i3] += np.vx[i] * safeDt;
      np.positions[i3 + 1] += np.vy[i] * safeDt;
      np.positions[i3 + 2] += np.vz[i] * safeDt;
      np.rots[i] += np.rotSpeed[i] * safeDt;
      np.sizes[i] = np.baseSize[i] * (0.65 + t * 1.45);
      np.alphas[i] = (1 - t) * (1 - t) * 0.78;
      // Shift from white-cyan core into rich electric blue-cyan
      np.colors[i3] = 0.48 * (1 - t);
      np.colors[i3 + 1] = 0.96 - t * 0.34;
      np.colors[i3 + 2] = 1.0;
    }
    np.geo.attributes.position.needsUpdate = true;
    np.geo.attributes.aSize.needsUpdate = true;
    np.geo.attributes.aAlpha.needsUpdate = true;
    np.geo.attributes.aRot.needsUpdate = true;
    np.geo.attributes.color.needsUpdate = true;

    // 6. Step spark pool with gravity & road bounce
    const kp = this.sparkPool;
    const sparkDrag = Math.exp(-1.1 * safeDt);
    for (let i = 0; i < kp.count; i++) {
      if (kp.alphas[i] <= 0) continue;
      kp.life[i] += safeDt;
      if (kp.life[i] >= kp.maxLife[i]) {
        kp.alphas[i] = 0;
        kp.positions[i * 3 + 1] = -9999;
        continue;
      }
      const t = kp.life[i] / kp.maxLife[i];
      const i3 = i * 3;

      kp.vy[i] -= 26.0 * safeDt;
      kp.vx[i] *= sparkDrag;
      kp.vz[i] *= sparkDrag;

      const nx = kp.positions[i3] + kp.vx[i] * safeDt;
      let ny = kp.positions[i3 + 1] + kp.vy[i] * safeDt;
      const nz = kp.positions[i3 + 2] + kp.vz[i] * safeDt;

      // Bounce off curved sloping highway surface
      const groundY = roadElevationY(nz) + 0.05;
      if (ny < groundY) {
        ny = groundY;
        kp.vy[i] = Math.abs(kp.vy[i]) * 0.42;
        kp.vx[i] *= 0.78;
        kp.vz[i] *= 0.78;
      }

      kp.positions[i3] = nx;
      kp.positions[i3 + 1] = ny;
      kp.positions[i3 + 2] = nz;
      kp.sizes[i] = kp.baseSize[i] * (1.0 - t * 0.55);
      kp.alphas[i] = 1.0 - t * t;

      // Cool from white-gold to amber-orange ember
      kp.colors[i3] = 1.0;
      kp.colors[i3 + 1] = Math.max(0.18, 0.90 - t * 0.76);
      kp.colors[i3 + 2] = Math.max(0.02, 0.48 * (1 - t * 1.4));
    }
    kp.geo.attributes.position.needsUpdate = true;
    kp.geo.attributes.aSize.needsUpdate = true;
    kp.geo.attributes.aAlpha.needsUpdate = true;
    kp.geo.attributes.color.needsUpdate = true;

    // 7. Step ambient dust motes / night fireflies wrapping seamlessly around car
    const mp = this.motePool;
    const style = MOTE_STYLES[timePresetId] || MOTE_STYLES.day;
    this.currentMoteOpacity += (style.opacity - this.currentMoteOpacity) * Math.min(1, safeDt * 3.0);
    mp.mat.uniforms.uOpacity.value = this.currentMoteOpacity;
    this._vColorA.setHex(style.colorA);
    this._vColorB.setHex(style.colorB);

    const halfX = MOTE_BOX_X * 0.5;
    const zAhead = -MOTE_BOX_Z * 0.72;
    const zBehind = MOTE_BOX_Z * 0.28;
    const isNight = timePresetId === 'night';

    for (let i = 0; i < mp.count; i++) {
      const i3 = i * 3;
      const ph = mp.phase[i];
      let x = mp.positions[i3] + (mp.vx[i] + Math.sin(this.time * 0.7 + ph) * 0.45) * style.drift * safeDt;
      let y = mp.positions[i3 + 1] + (mp.vy[i] + Math.cos(this.time * 0.9 + ph * 1.3) * 0.35) * style.drift * safeDt;
      let z = mp.positions[i3 + 2] + mp.vz[i] * style.drift * safeDt;

      // Wrap seamlessly in X and Z around car so motes never run out at any distance
      const dxMote = x - refX;
      if (dxMote > halfX || dxMote < -halfX) {
        x = Math.abs(dxMote) > MOTE_BOX_X
          ? refX + (Math.random() - 0.5) * MOTE_BOX_X
          : x - Math.sign(dxMote) * MOTE_BOX_X;
      }

      const dzMote = z - refZ;
      if (dzMote > zBehind || dzMote < zAhead) {
        z = Math.abs(dzMote) > MOTE_BOX_Z
          ? refZ + zAhead + Math.random() * MOTE_BOX_Z
          : z + (dzMote > zBehind ? -MOTE_BOX_Z : MOTE_BOX_Z);
        x = refX + (Math.random() - 0.5) * MOTE_BOX_X;
        y = roadElevationY(z) + MOTE_MIN_Y + Math.random() * (MOTE_MAX_Y - MOTE_MIN_Y);
      }

      // Keep motes floating smoothly above local road / terrain band
      const minY = roadElevationY(z) + MOTE_MIN_Y;
      const maxY = roadElevationY(z) + MOTE_MAX_Y;
      if (y < minY) y = maxY - Math.random() * 1.5;
      else if (y > maxY) y = minY + Math.random() * 1.5;

      mp.positions[i3] = x;
      mp.positions[i3 + 1] = y;
      mp.positions[i3 + 2] = z;

      const twinkle = isNight
        ? 0.25 + 0.75 * Math.pow(Math.sin(this.time * 2.2 + ph) * 0.5 + 0.5, 2.0)
        : 0.45 + 0.55 * (Math.sin(this.time * 1.2 + ph) * 0.5 + 0.5);

      mp.alphas[i] = twinkle;
      mp.sizes[i] = style.size * mp.baseSize[i] * (isNight ? 0.8 + twinkle * 0.5 : 1.0);

      this._vMix.copy(this._vColorA).lerp(this._vColorB, mp.huePick[i]);
      mp.colors[i3] = this._vMix.r;
      mp.colors[i3 + 1] = this._vMix.g;
      mp.colors[i3 + 2] = this._vMix.b;
    }

    mp.geo.attributes.position.needsUpdate = true;
    mp.geo.attributes.aSize.needsUpdate = true;
    mp.geo.attributes.aAlpha.needsUpdate = true;
    mp.geo.attributes.color.needsUpdate = true;

    // 8. Step falling petals / autumn leaves in sakura, autumn, or canopy_avenue (outside tunnels)
    const pp = this.petalPool;
    if (pp) {
      const petalsActive = zone !== 'tunnel' && (zone === 'canopy_avenue' || biomeId === 'sakura' || biomeId === 'autumn');
      const targetPetalOpacity = petalsActive ? 0.88 : 0.0;
      this.currentPetalOpacity += (targetPetalOpacity - this.currentPetalOpacity) * Math.min(1, safeDt * 2.5);
      pp.mat.uniforms.uOpacity.value = this.currentPetalOpacity;

      if (this.currentPetalOpacity > 0.005 || petalsActive) {
        const themeKey = biomeId === 'sakura' ? 'sakura' : (biomeId === 'autumn' ? 'autumn' : 'canopy_avenue');
        const theme = PETAL_THEMES[themeKey];
        this._vColorA.setHex(theme.colorA);
        this._vColorB.setHex(theme.colorB);

        const pHalfX = PETAL_BOX_X * 0.5;
        const pZAhead = -PETAL_BOX_Z * 0.75;
        const pZBehind = PETAL_BOX_Z * 0.25;

        for (let i = 0; i < pp.count; i++) {
          const i3 = i * 3;
          const ph = pp.phase[i];
          const flutterX = Math.sin(this.time * 2.1 + ph) * 1.45;
          const flutterZ = Math.cos(this.time * 1.7 + ph * 1.3) * 0.65;
          const flutterY = Math.sin(this.time * 2.6 + ph * 0.7) * 0.28;

          // Vehicle slipstream wake: sweep nearby petals outward & backward at speed
          const relX = pp.positions[i3] - refX;
          const relZ = pp.positions[i3 + 2] - refZ;
          const wakeRatio = Math.min(1, Math.max(0, (speed - 8) / 42));
          const inWake = wakeRatio > 0 && Math.abs(relX) < 6.5 && Math.abs(relZ) < 12.0;
          const swirlX = inWake ? Math.sign(relX || Math.sin(ph)) * wakeRatio * 5.2 : 0;
          const swirlZ = inWake ? wakeRatio * (8.0 + Math.sin(this.time * 6 + ph) * 3.0) : 0;

          let x = pp.positions[i3] + (pp.vx[i] + flutterX + swirlX) * safeDt;
          let y = pp.positions[i3 + 1] + (pp.vy[i] + flutterY) * safeDt;
          let z = pp.positions[i3 + 2] + (pp.vz[i] + flutterZ + swirlZ) * safeDt;

          const dxP = x - refX;
          if (dxP > pHalfX || dxP < -pHalfX) {
            x = Math.abs(dxP) > PETAL_BOX_X
              ? refX + (Math.random() - 0.5) * PETAL_BOX_X
              : x - Math.sign(dxP) * PETAL_BOX_X;
          }

          const dzP = z - refZ;
          if (dzP > pZBehind || dzP < pZAhead) {
            z = Math.abs(dzP) > PETAL_BOX_Z
              ? refZ + pZAhead + Math.random() * PETAL_BOX_Z
              : z + (dzP > pZBehind ? -PETAL_BOX_Z : PETAL_BOX_Z);
            x = refX + (Math.random() - 0.5) * PETAL_BOX_X;
            y = roadElevationY(z) + PETAL_MIN_Y + Math.random() * (PETAL_MAX_Y - PETAL_MIN_Y);
          }

          const groundY = roadElevationY(z);
          const minPY = groundY + PETAL_MIN_Y;
          const maxPY = groundY + PETAL_MAX_Y;
          if (y < minPY) {
            y = maxPY - Math.random() * 1.8;
            x = refX + (Math.random() - 0.5) * PETAL_BOX_X;
          } else if (y > maxPY + 2.0) {
            y = maxPY - Math.random() * 1.5;
          }

          pp.positions[i3] = x;
          pp.positions[i3 + 1] = y;
          pp.positions[i3 + 2] = z;

          pp.rots[i] += (pp.rotSpeed[i] + Math.sin(this.time * 2.8 + ph) * 1.5) * safeDt;
          pp.sizes[i] = pp.baseSize[i] * (0.85 + 0.22 * Math.sin(this.time * 3.1 + ph));

          // Soft fade near ground and top canopy edge so respawns never pop
          const hNorm = Math.max(0, Math.min(1, (y - minPY) / (PETAL_MAX_Y - PETAL_MIN_Y)));
          const edgeFade = Math.min(1, hNorm * 6.0) * Math.min(1, (1.0 - hNorm) * 5.0 + 0.25);
          pp.alphas[i] = 0.92 * edgeFade;

          this._vMix.copy(this._vColorA).lerp(this._vColorB, pp.huePick[i]);
          pp.colors[i3] = this._vMix.r;
          pp.colors[i3 + 1] = this._vMix.g;
          pp.colors[i3 + 2] = this._vMix.b;
        }

        pp.geo.attributes.position.needsUpdate = true;
        pp.geo.attributes.aSize.needsUpdate = true;
        pp.geo.attributes.aAlpha.needsUpdate = true;
        pp.geo.attributes.aRot.needsUpdate = true;
        pp.geo.attributes.color.needsUpdate = true;
      }
    }
  }
}
