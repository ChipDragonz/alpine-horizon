import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const COCKPIT_CAMERA_OFFSET = new THREE.Vector3(-0.34, 1.07, 0.25);

export function createSportsCar(initialPaintHex = 0xb31227) {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Showroom Ferrari metallic clearcoat paint (NO transmission anywhere -> 60 FPS!)
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: initialPaintHex,
    metalness: 0.92,
    roughness: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
  });

  const alloyMaterial = new THREE.MeshStandardMaterial({
    color: 0xd4dae3,
    metalness: 0.95,
    roughness: 0.22,
    envMapIntensity: 1.4,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0d1826,
    metalness: 0.3,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.52,
    envMapIntensity: 1.7,
    depthWrite: false,
  });

  // Real forward headlight SpotLights (no shadows for high FPS)
  const spotLights = [];
  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight(0xf3f7ff, 0, 92, 0.56, 0.7, 1.05);
    spot.castShadow = false;
    spot.position.set(side * 0.72, 0.64, -2.05);
    const target = new THREE.Object3D();
    target.position.set(side * 1.1, -0.6, -34);
    bodyRoot.add(target);
    spot.target = target;
    bodyRoot.add(spot);
    spotLights.push(spot);
  }

  // Glow the real 3D Ferrari 458 taillight lenses (zero misaligned flat red circle stickers!)
  const realTaillightMat = new THREE.MeshStandardMaterial({
    color: 0xcc1118,
    emissive: 0xff1a1a,
    emissiveIntensity: 1.2,
    roughness: 0.14,
    metalness: 0.2,
  });

  const brakeLight = new THREE.PointLight(0xff2820, 0.8, 5.5, 1.8);
  brakeLight.position.set(0, 0.84, 2.55);
  bodyRoot.add(brakeLight);

  // Dual-layer animated Nitro flame cones positioned behind center triple exhausts
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xe0f7ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerGeo = new THREE.ConeGeometry(0.085, 1.15, 12, 1, true);
  outerGeo.translate(0, -0.575, 0);
  outerGeo.rotateX(-Math.PI / 2); // point backward along +Z
  const innerGeo = new THREE.ConeGeometry(0.044, 0.72, 10, 1, true);
  innerGeo.translate(0, -0.36, 0);
  innerGeo.rotateX(-Math.PI / 2);

  const flames = [];
  for (const x of [-0.11, 0, 0.11]) {
    const outer = new THREE.Mesh(outerGeo, outerFlameMat);
    const inner = new THREE.Mesh(innerGeo, innerFlameMat);
    outer.position.set(x, 0.34, 2.26);
    inner.position.set(x, 0.34, 2.26);
    outer.visible = false;
    inner.visible = false;
    bodyRoot.add(outer, inner);
    flames.push({ outer, inner });
  }

  // Runtime state for loaded GLB nodes
  const wheels = [];
  let steeringWheel = null;
  let steerRestQuat = null;
  const steerAxis = new THREE.Vector3(0, 1, 0); // ferrari.glb steering_wheel local +Y is column shaft
  const steerDeltaQuat = new THREE.Quaternion();
  let carModel = null;

  // Sculpted Racing Driver seated behind Ferrari steering wheel (-0.346, 0.799, -0.346)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(-0.35, 0.48, 0.16);
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.78, metalness: 0.05 });
  const suitAccentMat = new THREE.MeshStandardMaterial({ color: 0xd91c2b, roughness: 0.55, metalness: 0.12 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f9,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b111c,
    roughness: 0.05,
    metalness: 0.92,
    clearcoat: 1.0,
  });

  // Torso + shoulder racing harness pads
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.22), suitMat);
  torso.position.set(0, 0.18, 0);
  torso.rotation.x = 0.22; // slight reclined GT seat posture
  driverGroup.add(torso);

  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.23), suitAccentMat);
  chestStripe.position.set(0, 0.19, -0.005);
  chestStripe.rotation.x = 0.22;
  driverGroup.add(chestStripe);

  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.23), suitAccentMat);
    pad.position.set(side * 0.14, 0.36, -0.02);
    pad.rotation.x = 0.22;
    driverGroup.add(pad);
  }

  // Head + full-face racing helmet + tinted visor (pivots subtly into corners!)
  const driverHead = new THREE.Group();
  driverHead.position.set(0, 0.46, 0.04);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.09, 10), suitMat);
  neck.position.set(0, -0.03, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 14), helmetMat);
  helmet.scale.set(0.95, 1.02, 1.12);
  helmet.position.set(0, 0.06, -0.01);
  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.25), suitAccentMat);
  helmetStripe.position.set(0, 0.1, 0.01);
  helmetStripe.rotation.x = -0.35;
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.118, 0.075, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64), visorMat);
  visor.position.set(0, 0.068, -0.02);
  visor.rotation.x = 0.06;
  driverHead.add(neck, helmet, helmetStripe, visor);
  driverGroup.add(driverHead);

  // Arms reaching forward to grip the steering wheel rim
  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.32, -0.49); // sits at steering wheel center
  driverGroup.add(armPivot);
  for (const side of [-1, 1]) {
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.46, 8), suitMat);
    forearm.rotation.x = Math.PI / 2 - 0.12;
    forearm.rotation.z = side * 0.14;
    forearm.position.set(side * 0.175, -0.02, 0.21);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), suitAccentMat);
    glove.scale.set(0.95, 0.85, 1.15);
    glove.position.set(side * 0.155, 0.0, 0.0);
    armPivot.add(forearm, glove);
  }
  bodyRoot.add(driverGroup);

  // Load real high-poly Ferrari 458 Italia GLB + baked AO shadow locally from /public
  const baseUrl = import.meta.env.BASE_URL || './';
  const shadowTex = new THREE.TextureLoader().load(`${baseUrl}models/ferrari_ao.png`);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(`${baseUrl}draco/gltf/`);

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  loader.load(
    `${baseUrl}models/ferrari.glb`,
    (gltf) => {
      carModel = gltf.scene.children[0];

      // Replace hero PBR materials for true showroom finish
      const bodyObj = carModel.getObjectByName('body');
      if (bodyObj) bodyObj.material = bodyMaterial;

      for (const name of ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr', 'trim']) {
        const obj = carModel.getObjectByName(name);
        if (obj) obj.material = alloyMaterial;
      }

      const glassObj = carModel.getObjectByName('glass');
      if (glassObj) glassObj.material = glassMaterial;

      const tailObj = carModel.getObjectByName('lights_red');
      if (tailObj) tailObj.material = realTaillightMat;

      // Enable shadows cleanly on primary silhouette meshes
      carModel.traverse((child) => {
        if (child.isMesh) {
          const isGlass = child.name === 'glass';
          child.castShadow = !isGlass;
          child.receiveShadow = !isGlass;
        }
      });

      steeringWheel = carModel.getObjectByName('steering_wheel') || null;
      if (steeringWheel) {
        steerRestQuat = steeringWheel.quaternion.clone();
      }

      // Wrap front wheels in steering pivot groups so they both steer & spin cleanly
      const wheelDefs = [
        { name: 'wheel_fl', isFront: true },
        { name: 'wheel_fr', isFront: true },
        { name: 'wheel_rl', isFront: false },
        { name: 'wheel_rr', isFront: false },
      ];

      for (const def of wheelDefs) {
        const wheel = carModel.getObjectByName(def.name);
        if (!wheel) continue;
        if (def.isFront && wheel.parent) {
          const steerGroup = new THREE.Group();
          steerGroup.position.copy(wheel.position);
          steerGroup.rotation.order = 'YXZ';
          wheel.parent.add(steerGroup);
          wheel.position.set(0, 0, 0);
          steerGroup.add(wheel);
          wheels.push({
            spin: wheel,
            steer: steerGroup,
            pivot: steerGroup,
            basePos: steerGroup.position.clone(),
            isFront: true,
          });
        } else {
          wheels.push({
            spin: wheel,
            steer: null,
            pivot: wheel,
            basePos: wheel.position.clone(),
            isFront: false,
          });
        }
      }

      // Grounded baked Ferrari ambient occlusion contact shadow
      const aoPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          blending: THREE.MultiplyBlending,
          toneMapped: false,
          transparent: true,
          premultipliedAlpha: true,
          depthWrite: false,
        })
      );
      aoPlane.rotation.x = -Math.PI / 2;
      aoPlane.position.y = 0.012;
      aoPlane.renderOrder = 2;
      carModel.add(aoPlane);

      bodyRoot.add(carModel);
      console.info('[Alpine Horizon] Loaded Ferrari 458 Italia GLB cleanly');
    },
    undefined,
    (err) => {
      console.error('[Alpine Horizon] Failed to load ferrari.glb:', err);
    }
  );

  let headGlow = 1;
  let brakeGlow = 0;
  let nitroBlend = 0;
  let elapsed = 0;

  function setPaintColor(hex) {
    bodyMaterial.color.setHex(hex);
  }

  function setDriverHeadVisible(visible) {
    driverHead.visible = visible;
    // Clear windshield completely inside Cockpit view so the road ahead is 100% unobstructed!
    glassMaterial.opacity = visible ? 0.52 : 0.08;
  }

  function updateVisuals({
    speed = 0,
    steerAngle = 0,
    braking = false,
    nitroActive = false,
    nitroHoldTime = 0,
    headlightsOn = true,
    pitch = 0,
    roll = 0,
    suspensionY = 0,
    dt = 0.016,
  }) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    elapsed += safeDt;

    // Spin wheels proportionally to real ground speed (wheel radius ≈ 0.34m)
    const dAngle = (speed / 0.34) * safeDt;
    for (const w of wheels) {
      w.spin.rotation.x -= dAngle;
      if (w.isFront && w.steer) {
        w.steer.rotation.y = steerAngle;
      }
    }

    if (steeringWheel && steerRestQuat) {
      // Exact rotation around Ferrari's tilted steering column shaft (+Y local points forward into dash)
      // Counter-clockwise when steering left (steerAngle > 0) = negative angle around forward shaft
      steerDeltaQuat.setFromAxisAngle(steerAxis, -steerAngle * 2.4);
      steeringWheel.quaternion.copy(steerRestQuat).multiply(steerDeltaQuat);
    }

    // Animate driver head leaning/looking into corners + gloved hands tracking wheel rim
    driverHead.rotation.y = steerAngle * 0.48;
    driverHead.rotation.z = steerAngle * 0.18;
    armPivot.rotation.z = steerAngle * 1.15;

    // Subtle chassis weight transfer pitch & roll + damped landing shock compression
    const bp = pitch * 0.85;
    const br = roll * 0.85;
    bodyRoot.position.y = suspensionY;
    bodyRoot.rotation.x = bp;
    bodyRoot.rotation.z = br;

    // Keep all 4 tires firmly planted at y = 0 while bodyRoot tilts & compresses on its suspension
    const sinP = Math.sin(bp);
    const cosP = Math.cos(bp);
    const sinR = Math.sin(br);
    const cosR = Math.cos(br);
    for (const w of wheels) {
      const targetY = w.basePos.y;
      const fix = ((targetY - suspensionY - w.basePos.x * sinR) / cosR + w.basePos.z * sinP) / cosP - targetY;
      w.pivot.position.y = targetY + fix;
    }

    // Headlights
    const hlTarget = headlightsOn ? 1 : 0;
    headGlow += (hlTarget - headGlow) * Math.min(1, safeDt * 10);
    for (const s of spotLights) s.intensity = headGlow * 105;

    // Brake & taillight illumination (glows the real 3D Ferrari taillight lenses!)
    const brakeTarget = braking ? 1 : 0;
    brakeGlow += (brakeTarget - brakeGlow) * Math.min(1, safeDt * 18);
    realTaillightMat.emissiveIntensity = 0.45 + headGlow * 1.15 + brakeGlow * 4.2;
    brakeLight.intensity = 0.55 + headGlow * 0.9 + brakeGlow * 4.5;

    // Nitro exhaust flames
    const nitroTarget = nitroActive ? 1 : 0;
    nitroBlend += (nitroTarget - nitroBlend) * Math.min(1, safeDt * 16);
    const showFlames = nitroBlend > 0.03;
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.outer.visible = showFlames;
      f.inner.visible = showFlames;
      if (!showFlames) continue;
      const phase = elapsed * 60 + i * 1.9;
      const boostScale = 1.0 + Math.min(2.0, nitroHoldTime * 0.35);
      const len = nitroBlend * boostScale * (0.8 + 0.42 * Math.abs(Math.sin(phase)));
      const rad = (0.85 + 0.25 * Math.cos(phase * 2.1)) * (1.0 + Math.min(0.5, nitroHoldTime * 0.1));
      f.outer.scale.set(rad, rad, len * 1.15);
      f.inner.scale.set(rad * 0.9, rad * 0.9, len);
    }
    if (showFlames) {
      outerFlameMat.color.setHex(Math.sin(elapsed * 44) > 0 ? 0xff7b1f : 0x3b82f6);
      outerFlameMat.opacity = Math.min(1, 0.72 * nitroBlend + 0.22);
      innerFlameMat.opacity = Math.min(1, 0.95 * nitroBlend);
    }
  }

  function getCockpitCameraOffset() {
    return COCKPIT_CAMERA_OFFSET.clone();
  }

  return {
    group,
    wheels,
    setPaintColor,
    setDriverHeadVisible,
    updateVisuals,
    getCockpitCameraOffset,
  };
}
