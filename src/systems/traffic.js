import * as THREE from 'three';
import {
  LANE_OFFSETS,
  PHYSICS,
  roadCenterX,
  roadSlopeX,
  roadElevationY,
  roadSlopeY,
} from '../core/config.js';

const RECYCLE_BEHIND = 90;
const RECYCLE_AHEAD = -340;
const COLLISION_HALF_WIDTH = 0.975; // Combined ~1.95m box width
const COLLISION_WIDTH = COLLISION_HALF_WIDTH * 2;
const COLLISION_LENGTH = 4.3;

const SEDAN_SUV_COLORS = [
  0xc6ced6, // Silver frost
  0x344c6a, // Slate blue
  0x6b1d28, // Deep burgundy
  0x224438, // Forest green
  0x1e222a, // Obsidian
  0xdfd8ce, // Warm pearl
  0x5a6470, // Steel gray
  0x7c482e, // Copper bronze
  0x1c2b48, // Midnight navy
  0xdce2e8, // Alpine white
];

const VAN_COLORS = [
  0xdce2e8, // Alpine white
  0xadb6bf, // Fleet silver
  0x46525f, // Industrial slate
  0x2e5864, // Alpine service teal
  0xcfd5da, // Pearl gray
];

function createWheelTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Rubber sidewall
  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, size, size);

  // Subtle sidewall sheen ring
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
  ctx.strokeStyle = '#252a32';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Alloy outer lip
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#9aa4b2';
  ctx.fill();

  // Dark inner brake barrel
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.29, 0, Math.PI * 2);
  ctx.fillStyle = '#232830';
  ctx.fill();

  // 5 twin-inspired alloy spokes
  ctx.strokeStyle = '#c8d0dc';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * size * 0.30, cy + Math.sin(a) * size * 0.30);
    ctx.stroke();
  }

  // Center hubcap
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.085, 0, Math.PI * 2);
  ctx.fillStyle = '#dce3ec';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.038, 0, Math.PI * 2);
  ctx.fillStyle = '#3b4250';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBeamTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // Soft dual-beam cone fading cleanly forward
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 246, 218, 0.85)');
  grad.addColorStop(0.28, 'rgba(255, 240, 200, 0.36)');
  grad.addColorStop(0.7, 'rgba(255, 232, 185, 0.09)');
  grad.addColorStop(1.0, 'rgba(255, 232, 185, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(w * 0.34, h);
  ctx.lineTo(w * 0.66, h);
  ctx.lineTo(w * 0.98, 0);
  ctx.lineTo(w * 0.02, 0);
  ctx.closePath();
  ctx.fill();

  // Soften lateral edges via radial vignette mask
  ctx.globalCompositeOperation = 'destination-in';
  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  sideGrad.addColorStop(0.2, 'rgba(255,255,255,1)');
  sideGrad.addColorStop(0.8, 'rgba(255,255,255,1)');
  sideGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class TrafficSystem {
  constructor(scene, count = 10) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'traffic-system';
    this.scene.add(this.group);

    this.vehicles = [];
    this.headlightsOn = false;
    this.lastPlayerZ = 0;

    this._initSharedAssets();
    this.rebuild(count);
  }

  _initSharedAssets() {
    this.wheelTexture = createWheelTexture();
    this.beamTexture = createBeamTexture();

    this.sharedMats = {
      glass: new THREE.MeshStandardMaterial({
        color: 0x0e1824,
        metalness: 0.85,
        roughness: 0.14,
      }),
      trimDark: new THREE.MeshStandardMaterial({
        color: 0x1a1f27,
        metalness: 0.25,
        roughness: 0.72,
      }),
      trimMetal: new THREE.MeshStandardMaterial({
        color: 0x9aa4b0,
        metalness: 0.82,
        roughness: 0.28,
      }),
      tire: new THREE.MeshStandardMaterial({
        color: 0x171a1f,
        metalness: 0.05,
        roughness: 0.9,
      }),
      wheelCap: new THREE.MeshStandardMaterial({
        map: this.wheelTexture,
        metalness: 0.55,
        roughness: 0.35,
      }),
      headlight: new THREE.MeshStandardMaterial({
        color: 0xdde6f2,
        emissive: 0xfff1cc,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.2,
      }),
      taillight: new THREE.MeshStandardMaterial({
        color: 0xa8131d,
        emissive: 0xff1e2a,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.15,
      }),
      beam: new THREE.MeshBasicMaterial({
        map: this.beamTexture,
        color: 0xfff0cc,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    };

    this.wheelMultiMat = [
      this.sharedMats.tire,
      this.sharedMats.wheelCap,
      this.sharedMats.wheelCap,
    ];

    this.sharedGeos = {
      // Wheel cylinders rotated so axis sits along X
      wheelSedan: this._makeWheelGeo(0.34, 0.25),
      wheelSuv: this._makeWheelGeo(0.40, 0.28),
      wheelVan: this._makeWheelGeo(0.38, 0.27),

      // Sedan (type 0): ~1.88m W x 4.55m L x 1.38m H
      sedanBody: new THREE.BoxGeometry(1.86, 0.58, 4.52),
      sedanGreenhouse: new THREE.BoxGeometry(1.56, 0.46, 2.22),
      sedanRoof: new THREE.BoxGeometry(1.48, 0.08, 1.72),
      sedanGrille: new THREE.BoxGeometry(1.16, 0.22, 0.08),
      sedanBumper: new THREE.BoxGeometry(1.88, 0.18, 4.60),
      sedanHeadlight: new THREE.BoxGeometry(0.38, 0.14, 0.08),
      sedanTaillight: new THREE.BoxGeometry(0.48, 0.13, 0.08),

      // Alpine SUV (type 1): ~1.98m W x 4.65m L x 1.78m H
      suvBody: new THREE.BoxGeometry(1.96, 0.72, 4.62),
      suvGreenhouse: new THREE.BoxGeometry(1.74, 0.62, 2.94),
      suvRoof: new THREE.BoxGeometry(1.68, 0.09, 2.74),
      suvRail: new THREE.BoxGeometry(0.07, 0.09, 2.42),
      suvGrille: new THREE.BoxGeometry(1.26, 0.28, 0.09),
      suvHeadlight: new THREE.BoxGeometry(0.40, 0.17, 0.08),
      suvTaillight: new THREE.BoxGeometry(0.42, 0.20, 0.08),

      // Utility Van (type 2): ~2.02m W x 4.85m L x 2.08m H
      vanCargo: new THREE.BoxGeometry(2.00, 1.56, 3.82),
      vanNose: new THREE.BoxGeometry(1.94, 0.72, 1.06),
      vanWindshield: new THREE.BoxGeometry(1.76, 0.56, 0.90),
      vanRack: new THREE.BoxGeometry(1.68, 0.07, 0.12),
      vanBumper: new THREE.BoxGeometry(2.04, 0.24, 4.90),
      vanHeadlight: new THREE.BoxGeometry(0.36, 0.20, 0.08),
      vanTaillight: new THREE.BoxGeometry(0.20, 0.44, 0.08),

      // Ground headlight pool plane (shared across all cars, hidden in daylight)
      beam: new THREE.PlaneGeometry(3.4, 9.2),
    };
    this.sharedGeos.beam.rotateX(-Math.PI / 2);

    this.bodyMaterials = [];
  }

  _makeWheelGeo(radius, width) {
    const geo = new THREE.CylinderGeometry(radius, radius, width, 14);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }

  _getBodyMaterial(hex, isVan) {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      metalness: isVan ? 0.32 : 0.62,
      roughness: isVan ? 0.40 : 0.26,
    });
    this.bodyMaterials.push(mat);
    return mat;
  }

  _buildVehicleMesh(type, colorHex) {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    const wheels = [];
    const bodyMat = this._getBodyMaterial(colorHex, type === 2);
    let wheelRadius = 0.34;
    let frontZ = -2.26;

    if (type === 0) {
      // Executive Sedan (13 meshes + optional beam)
      wheelRadius = 0.34;
      frontZ = -2.28;

      const bumper = new THREE.Mesh(this.sharedGeos.sedanBumper, this.sharedMats.trimDark);
      bumper.position.set(0, 0.34, 0);
      root.add(bumper);

      const body = new THREE.Mesh(this.sharedGeos.sedanBody, bodyMat);
      body.position.set(0, 0.66, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      const greenhouse = new THREE.Mesh(this.sharedGeos.sedanGreenhouse, this.sharedMats.glass);
      greenhouse.position.set(0, 1.13, 0.14);
      root.add(greenhouse);

      const roof = new THREE.Mesh(this.sharedGeos.sedanRoof, bodyMat);
      roof.position.set(0, 1.37, 0.16);
      roof.castShadow = true;
      root.add(roof);

      const grille = new THREE.Mesh(this.sharedGeos.sedanGrille, this.sharedMats.trimMetal);
      grille.position.set(0, 0.56, -2.26);
      root.add(grille);

      for (const sx of [-0.66, 0.66]) {
        const hl = new THREE.Mesh(this.sharedGeos.sedanHeadlight, this.sharedMats.headlight);
        hl.position.set(sx, 0.67, -2.26);
        root.add(hl);

        const tl = new THREE.Mesh(this.sharedGeos.sedanTaillight, this.sharedMats.taillight);
        tl.position.set(sx * 0.94, 0.72, 2.26);
        root.add(tl);
      }

      const wCoords = [
        [-0.90, wheelRadius, -1.36],
        [0.90, wheelRadius, -1.36],
        [-0.90, wheelRadius, 1.36],
        [0.90, wheelRadius, 1.36],
      ];
      for (const [wx, wy, wz] of wCoords) {
        const w = new THREE.Mesh(this.sharedGeos.wheelSedan, this.wheelMultiMat);
        w.position.set(wx, wy, wz);
        root.add(w);
        wheels.push(w);
      }
    } else if (type === 1) {
      // Alpine SUV (14 meshes + optional beam)
      wheelRadius = 0.40;
      frontZ = -2.33;

      const body = new THREE.Mesh(this.sharedGeos.suvBody, bodyMat);
      body.position.set(0, 0.78, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      const greenhouse = new THREE.Mesh(this.sharedGeos.suvGreenhouse, this.sharedMats.glass);
      greenhouse.position.set(0, 1.41, 0.34);
      root.add(greenhouse);

      const roof = new THREE.Mesh(this.sharedGeos.suvRoof, bodyMat);
      roof.position.set(0, 1.74, 0.36);
      roof.castShadow = true;
      root.add(roof);

      for (const sx of [-0.66, 0.66]) {
        const rail = new THREE.Mesh(this.sharedGeos.suvRail, this.sharedMats.trimMetal);
        rail.position.set(sx, 1.82, 0.44);
        root.add(rail);
      }

      const grille = new THREE.Mesh(this.sharedGeos.suvGrille, this.sharedMats.trimDark);
      grille.position.set(0, 0.74, -2.31);
      root.add(grille);

      for (const sx of [-0.68, 0.68]) {
        const hl = new THREE.Mesh(this.sharedGeos.suvHeadlight, this.sharedMats.headlight);
        hl.position.set(sx, 0.84, -2.31);
        root.add(hl);

        const tl = new THREE.Mesh(this.sharedGeos.suvTaillight, this.sharedMats.taillight);
        tl.position.set(sx * 1.04, 0.90, 2.31);
        root.add(tl);
      }

      const wCoords = [
        [-0.95, wheelRadius, -1.42],
        [0.95, wheelRadius, -1.42],
        [-0.95, wheelRadius, 1.42],
        [0.95, wheelRadius, 1.42],
      ];
      for (const [wx, wy, wz] of wCoords) {
        const w = new THREE.Mesh(this.sharedGeos.wheelSuv, this.wheelMultiMat);
        w.position.set(wx, wy, wz);
        root.add(w);
        wheels.push(w);
      }
    } else {
      // Utility Van (14 meshes + optional beam)
      wheelRadius = 0.38;
      frontZ = -2.44;

      const bumper = new THREE.Mesh(this.sharedGeos.vanBumper, this.sharedMats.trimDark);
      bumper.position.set(0, 0.38, 0);
      root.add(bumper);

      const cargo = new THREE.Mesh(this.sharedGeos.vanCargo, bodyMat);
      cargo.position.set(0, 1.24, 0.48);
      cargo.castShadow = true;
      cargo.receiveShadow = true;
      root.add(cargo);

      const nose = new THREE.Mesh(this.sharedGeos.vanNose, bodyMat);
      nose.position.set(0, 0.82, -1.88);
      nose.castShadow = true;
      root.add(nose);

      const windshield = new THREE.Mesh(this.sharedGeos.vanWindshield, this.sharedMats.glass);
      windshield.position.set(0, 1.50, -1.52);
      windshield.rotation.x = 0.36;
      root.add(windshield);

      for (const rz of [-0.55, 1.25]) {
        const rack = new THREE.Mesh(this.sharedGeos.vanRack, this.sharedMats.trimMetal);
        rack.position.set(0, 2.05, rz);
        root.add(rack);
      }

      for (const sx of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(this.sharedGeos.vanHeadlight, this.sharedMats.headlight);
        hl.position.set(sx, 0.76, -2.41);
        root.add(hl);

        const tl = new THREE.Mesh(this.sharedGeos.vanTaillight, this.sharedMats.taillight);
        tl.position.set(sx * 1.18, 0.96, 2.39);
        root.add(tl);
      }

      const wCoords = [
        [-0.96, wheelRadius, -1.52],
        [0.96, wheelRadius, -1.52],
        [-0.96, wheelRadius, 1.48],
        [0.96, wheelRadius, 1.48],
      ];
      for (const [wx, wy, wz] of wCoords) {
        const w = new THREE.Mesh(this.sharedGeos.wheelVan, this.wheelMultiMat);
        w.position.set(wx, wy, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    // Soft additive headlight ground beam pool (toggled with headlightsOn)
    const beam = new THREE.Mesh(this.sharedGeos.beam, this.sharedMats.beam);
    beam.position.set(0, 0.09, frontZ - 4.55);
    beam.visible = this.headlightsOn;
    beam.renderOrder = 1;
    root.add(beam);

    return { root, wheels, wheelRadius, beam };
  }

  _disposeVehicles() {
    for (const v of this.vehicles) {
      this.group.remove(v.mesh);
    }
    this.vehicles.length = 0;

    for (const mat of this.bodyMaterials) {
      mat.dispose();
    }
    this.bodyMaterials.length = 0;
  }

  dispose() {
    this._disposeVehicles();
    for (const geo of Object.values(this.sharedGeos)) {
      geo.dispose();
    }
    for (const mat of Object.values(this.sharedMats)) {
      mat.dispose();
    }
    this.wheelTexture.dispose();
    this.beamTexture.dispose();
    this.scene.remove(this.group);
  }

  rebuild(count = 10) {
    this._disposeVehicles();
    const safeCount = Math.max(0, Math.floor(count));

    for (let i = 0; i < safeCount; i++) {
      const type = i % 3; // 0: Sedan, 1: SUV, 2: Van
      const palette = type === 2 ? VAN_COLORS : SEDAN_SUV_COLORS;
      const color = palette[(i * 3 + Math.floor(Math.random() * palette.length)) % palette.length];
      const { root, wheels, wheelRadius, beam } = this._buildVehicleMesh(type, color);
      const laneIndex = i % LANE_OFFSETS.length;
      const oncoming = laneIndex < 2;
      const dir = oncoming ? 1 : -1;
      const baseSpeed = this._pickLaneSpeed(laneIndex);

      this.group.add(root);
      this.vehicles.push({
        id: i,
        type,
        mesh: root,
        wheels,
        wheelRadius,
        beam,
        laneIndex,
        laneOffset: LANE_OFFSETS[laneIndex],
        oncoming,
        dir,
        baseSpeed,
        speed: baseSpeed,
        x: 0,
        y: 0,
        z: 0,
        nearMissAwarded: false,
        collisionCooldown: 0,
      });
    }

    this.setHeadlightsOn(this.headlightsOn);
    this.reset(this.lastPlayerZ);
  }

  _pickLaneSpeed(laneIndex) {
    if (laneIndex === 0) return 20 + Math.random() * 6; // Oncoming outer (+Z)
    if (laneIndex === 1) return 22 + Math.random() * 6; // Oncoming inner (+Z)
    if (laneIndex === 2) return 18 + Math.random() * 5; // Same-dir passing (-Z)
    return 14 + Math.random() * 5;                      // Same-dir outer (-Z)
  }

  setHeadlightsOn(on) {
    this.headlightsOn = Boolean(on);
    this.sharedMats.headlight.emissiveIntensity = this.headlightsOn ? 3.8 : 0.35;
    this.sharedMats.headlight.color.setHex(this.headlightsOn ? 0xffffff : 0xdde6f2);
    this.sharedMats.taillight.emissiveIntensity = this.headlightsOn ? 2.8 : 0.85;
    this.sharedMats.beam.opacity = this.headlightsOn ? 0.25 : 0.0;

    for (const v of this.vehicles) {
      if (v.beam) v.beam.visible = this.headlightsOn;
    }
  }

  _minClearanceInLane(laneIndex, candidateZ, excludeVehicle) {
    let minGap = Infinity;
    for (const other of this.vehicles) {
      if (other === excludeVehicle || other.laneIndex !== laneIndex) continue;
      const gap = Math.abs(other.z - candidateZ);
      if (gap < minGap) minGap = gap;
    }
    return minGap;
  }

  _assignNonOverlappingSlot(vehicle, zMin, zMax, preferredLane = null) {
    let bestLane = preferredLane ?? vehicle.laneIndex;
    let bestZ = zMin + Math.random() * (zMax - zMin);
    let bestGap = -1;

    const lanes = [0, 1, 2, 3];
    const attempts = 16;

    for (let a = 0; a < attempts; a++) {
      const lane =
        a < 4 && preferredLane !== null
          ? preferredLane
          : lanes[(vehicle.id + a + Math.floor(Math.random() * 4)) & 3];
      const z = zMin + Math.random() * (zMax - zMin);
      const gap = this._minClearanceInLane(lane, z, vehicle);
      if (gap >= 30) {
        bestLane = lane;
        bestZ = z;
        bestGap = gap;
        break;
      }
      if (gap > bestGap) {
        bestGap = gap;
        bestLane = lane;
        bestZ = z;
      }
    }

    vehicle.laneIndex = bestLane;
    vehicle.laneOffset = LANE_OFFSETS[bestLane];
    vehicle.oncoming = bestLane < 2;
    vehicle.dir = vehicle.oncoming ? 1 : -1;
    vehicle.baseSpeed = this._pickLaneSpeed(bestLane);
    vehicle.speed = vehicle.baseSpeed;
    vehicle.z = bestZ;
    vehicle.nearMissAwarded = false;
    vehicle.collisionCooldown = 0;
    this._syncVehicleTransform(vehicle);
  }

  _syncVehicleTransform(v) {
    const cx = roadCenterX(v.z);
    const sx = roadSlopeX(v.z);
    const cy = roadElevationY(v.z);
    const sy = roadSlopeY(v.z);

    v.x = cx + v.laneOffset;
    v.y = cy;

    v.mesh.position.set(v.x, v.y, v.z);
    // Vehicle local forward is -Z; align yaw and pitch with direction of travel
    const yaw = Math.atan2(-v.dir * sx, -v.dir);
    const pitch = Math.atan2(v.dir * sy, Math.hypot(1, sx));
    v.mesh.rotation.set(pitch, yaw, 0);
  }

  reset(playerZ = 0) {
    this.lastPlayerZ = playerZ;
    const count = this.vehicles.length;
    if (count === 0) return;

    // Distribute vehicles evenly from -320m ahead to +68m behind, keeping spawn lane clear
    const totalSpan = 388;
    const step = totalSpan / Math.max(1, count);

    for (let i = 0; i < count; i++) {
      const v = this.vehicles[i];
      const laneIndex = i % LANE_OFFSETS.length;
      v.laneIndex = laneIndex;
      v.laneOffset = LANE_OFFSETS[laneIndex];
      v.oncoming = laneIndex < 2;
      v.dir = v.oncoming ? 1 : -1;
      v.baseSpeed = this._pickLaneSpeed(laneIndex);
      v.speed = v.baseSpeed;

      let candidateZ = playerZ - 320 + i * step + (Math.random() - 0.5) * step * 0.45;
      // Keep an open launch zone right around the player
      const dz = candidateZ - playerZ;
      if (Math.abs(dz) < 28) {
        candidateZ = playerZ - 46 - (i % 4) * 14;
      } else if (!v.oncoming && dz > -48 && dz < 16) {
        candidateZ = playerZ - 64 - (i % 3) * 18;
      }

      v.z = candidateZ;
      v.nearMissAwarded = false;
      v.collisionCooldown = 0;
    }

    // Resolve any accidental tight overlaps in the same lane
    for (let i = 0; i < count; i++) {
      const v = this.vehicles[i];
      if (this._minClearanceInLane(v.laneIndex, v.z, v) < 22) {
        this._assignNonOverlappingSlot(v, playerZ - 320, playerZ - 55, v.laneIndex);
      } else {
        this._syncVehicleTransform(v);
      }
    }
  }

  update(dt, playerState, playing = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const pZ = playerState ? playerState.z : this.lastPlayerZ;
    const pX = playerState ? playerState.x : 0;
    const pY = playerState ? playerState.y : roadElevationY(pZ);
    const pSpeed = playerState ? playerState.speed : 0;
    this.lastPlayerZ = pZ;

    const nearMisses = [];
    let collision = null;
    let maxImpact = -1;

    // Gentle lane headway spacing so traffic vehicles never ghost through each other
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      let targetSpeed = v.baseSpeed;

      for (let j = 0; j < this.vehicles.length; j++) {
        if (i === j) continue;
        const other = this.vehicles[j];
        if (other.laneIndex !== v.laneIndex) continue;
        const aheadDist = (other.z - v.z) * v.dir;
        if (aheadDist > 0 && aheadDist < 18) {
          const safeSpeed = Math.max(0, other.speed * Math.max(0, (aheadDist - 7.5) / 10.5));
          if (safeSpeed < targetSpeed) targetSpeed = safeSpeed;
        }
      }

      v.speed += (targetSpeed - v.speed) * Math.min(1, safeDt * 4.5);
    }

    // Advance, recycle, transform & check interactions
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.collisionCooldown > 0) v.collisionCooldown = Math.max(0, v.collisionCooldown - safeDt);

      const moveDist = v.speed * safeDt;
      v.z += v.dir * moveDist;

      const dzRel = v.z - pZ;
      if (dzRel > RECYCLE_BEHIND) {
        // Vehicle fell behind player -> spawn cleanly far ahead
        this._assignNonOverlappingSlot(v, pZ - 332, pZ - 245);
      } else if (dzRel < RECYCLE_AHEAD) {
        // Vehicle drifted far ahead (e.g., player idle or reversing) -> spawn cleanly behind
        this._assignNonOverlappingSlot(v, pZ + 45, pZ + 85);
      } else {
        this._syncVehicleTransform(v);
      }

      // Roll all 4 wheels proportional to distance traveled
      const dRot = moveDist / v.wheelRadius;
      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x -= dRot;
      }

      if (!playing || !playerState) continue;

      const dx = pX - v.x;
      const dz = pZ - v.z;
      const dy = pY - v.y;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);
      const absDy = Math.abs(dy);

      if (absDy > 2.5) continue;

      // Bounding box collision check (~1.95m wide x 4.3m long)
      if (absDx < COLLISION_WIDTH && absDz < COLLISION_LENGTH) {
        v.nearMissAwarded = true;
        if (v.collisionCooldown <= 0) {
          v.collisionCooldown = 0.55;
          const playerVz = -pSpeed;
          const carVz = v.dir * v.speed;
          const impactSpeed = Math.max(6, Math.abs(playerVz - carVz));
          if (impactSpeed > maxImpact) {
            maxImpact = impactSpeed;
            collision = {
              side: dx >= 0 ? 1 : -1,
              impactSpeed,
              x: (pX + v.x) * 0.5,
              y: v.y + 0.78,
              z: (pZ + v.z) * 0.5,
            };
          }
        }
        continue;
      }

      // Near-miss detection (once per vehicle pass at speed > 18 m/s)
      if (
        !v.nearMissAwarded &&
        pSpeed > 18 &&
        absDx < PHYSICS.nearMissDistX &&
        absDz < PHYSICS.nearMissDistZ
      ) {
        v.nearMissAwarded = true;
        nearMisses.push({
          x: v.x,
          y: v.y + 1.55,
          z: v.z,
          bonus: v.oncoming
            ? Math.round(PHYSICS.nearMissBonus * 1.5)
            : PHYSICS.nearMissBonus,
        });
      }
    }

    return { nearMisses, collision };
  }

  getMinimapPoints(playerZ) {
    const refX = roadCenterX(playerZ);
    const points = [];
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dz = v.z - playerZ;
      if (dz >= -110 && dz <= 25) {
        points.push({
          dx: v.x - refX,
          dz,
          oncoming: v.oncoming,
        });
      }
    }
    return points;
  }
}
