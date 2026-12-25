import {
  PHYSICS,
  GOAL_DISTANCE_METERS,
  MAX_DRIVE_OFFSET,
  roadCenterX,
  roadSlopeX,
  roadElevationY,
  roadSlopeY,
} from '../core/config.js';

const GRAVITY = 9.81;
// Tuned GT3/GTE-class aerodynamic downforce (~1.02g @ 360 km/h) so crests give realistic ~0.1–2m hops instead of flying 20m high
const DOWNFORCE_COEFF = 0.001;
const NORMAL_LAT_GRIP = 15.5;
const DRIFT_LAT_GRIP = 2.25;
const DRIFT_MIN_SPEED = 10;
const DRIFT_SOFT_SLIP = 0.50; // ~29 deg: begins tapering over-rotation
const DRIFT_MAX_SLIP = 0.72;  // ~41 deg: keeps drifts controllable & clean

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class CarPhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.z = 0;
    this.x = roadCenterX(0) + 1.8;
    this.y = roadElevationY(0);
    this.vy = 0;
    this.airborne = false;
    this.airTime = 0;
    this.heading = Math.atan(roadSlopeX(0));
    this.roadPitch = -Math.atan(roadSlopeY(0));
    this.airPitch = this.roadPitch;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.lateralSpeed = 0;
    this.slipAngle = 0;
    this.driftIntensity = 0;
    this.steerAngle = 0;
    this.nitro = 100;
    this.nitroHoldTime = 0;
    this.distance = 0;
    this.maxSpeedKmh = 0;
    this.driveTime = 0;
    this.driftRunTime = 0;
    this.maxDriftTime = 0;
    this.pitch = 0;
    this.roll = 0;
    this.suspOffset = 0;
    this.suspVel = 0;
    this.braking = false;
    this.drifting = false;
    this.nitroActive = false;
    this.crashed = false;
    this.finished = false;
    this.crashInfo = null;
    this.railScrape = null;
    this.landingEvent = null;
    this.crashSpin = 0;
    this.shake = 0;
    this.yawRate = 0;
    this.currentLatGrip = NORMAL_LAT_GRIP;
  }

  update(input, dt) {
    this.crashInfo = null;
    this.railScrape = null;
    this.landingEvent = null;
    this.shake = Math.max(0, this.shake - dt * 2.6);

    // Damped spring-damper suspension heave (compresses on landing, rebounds smoothly)
    const suspAccel = -85 * this.suspOffset - 13 * this.suspVel;
    this.suspVel += suspAccel * dt;
    this.suspOffset = clamp(this.suspOffset + this.suspVel * dt, -0.14, 0.06);

    if (this.crashed) {
      const worldSpeed = Math.hypot(this.vx, this.vz);
      if (worldSpeed > 0.2) {
        this.x += this.vx * dt;
        this.z += this.vz * dt;
        const cx = roadCenterX(this.z);
        const offset = this.x - cx;
        if (Math.abs(offset) > MAX_DRIVE_OFFSET) {
          const side = Math.sign(offset);
          this.x = cx + side * MAX_DRIVE_OFFSET;
          this.vx = -side * Math.abs(this.vx) * 0.35;
        }
        this.y = roadElevationY(this.z);
        this.roadPitch = -Math.atan(roadSlopeY(this.z));
        this.heading += this.crashSpin * dt;

        const skidDecay = Math.exp(-3.4 * dt);
        this.vx *= skidDecay;
        this.vz *= skidDecay;
        this.crashSpin *= Math.exp(-2.4 * dt);

        const fx = -Math.sin(this.heading);
        const fz = -Math.cos(this.heading);
        const rx = Math.cos(this.heading);
        const rz = -Math.sin(this.heading);
        this.speed = this.vx * fx + this.vz * fz;
        this.lateralSpeed = this.vx * rx + this.vz * rz;
        this.slipAngle = Math.atan2(this.lateralSpeed, Math.max(4, Math.abs(this.speed)));
      } else {
        this.vx = 0;
        this.vz = 0;
        this.speed = 0;
        this.lateralSpeed = 0;
        this.slipAngle = 0;
      }
      this.driftIntensity = 0;
      this.nitroActive = false;
      this.drifting = false;
      return;
    }

    if (this.finished) {
      this.vx = 0;
      this.vz = 0;
      this.speed = 0;
      this.lateralSpeed = 0;
      this.slipAngle = 0;
      this.driftIntensity = 0;
      this.nitroActive = false;
      this.drifting = false;
      return;
    }

    // Car basis vectors (car faces -Z at heading = 0)
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    // Decompose world velocity into chassis-local forward & lateral axes
    let vFwd = this.vx * fx + this.vz * fz;
    let vLat = this.vx * rx + this.vz * rz;

    // Smooth hold-to-ramp Nitro capped at 360 km/h (100 m/s) — NO instant snap-back when releasing!
    const useNitro = Boolean(input.nitro && input.gas);
    this.nitroActive = useNitro;
    this.nitro = 100;
    if (useNitro) {
      this.nitroHoldTime = Math.min(6.0, this.nitroHoldTime + dt);
    } else {
      this.nitroHoldTime = Math.max(0, this.nitroHoldTime - dt * 2.8);
    }

    // Real-world ballistic flight when airborne over a crest: zero tire grip, gravity + aero drag only!
    if (this.airborne) {
      this.airTime += dt;
      this.braking = false;
      this.drifting = false;
      this.driftIntensity = 0;
      const airSpeed = Math.hypot(this.vx, this.vz);
      const dragFactor = Math.max(0.85, 1 - 0.00028 * airSpeed * dt);
      this.vx *= dragFactor;
      this.vz *= dragFactor;
      this.vy -= (GRAVITY + DOWNFORCE_COEFF * airSpeed * airSpeed) * dt;
      this.yawRate *= Math.exp(-1.1 * dt);
      this.heading += this.yawRate * dt;

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;

      // Lateral guardrail containment in case an angled takeoff drifts into a rail
      const cxAir = roadCenterX(this.z);
      const offAir = this.x - cxAir;
      if (Math.abs(offAir) > MAX_DRIVE_OFFSET) {
        const side = Math.sign(offAir);
        this.x = cxAir + side * (MAX_DRIVE_OFFSET - 0.14);
        this.vx = -side * Math.max(2.0, Math.abs(this.vx) * 0.35);
        this.railScrape = { x: this.x + side * 0.9, y: this.y + 0.5, z: this.z };
        this.shake = Math.max(this.shake, 0.22);
      }

      const groundY = roadElevationY(this.z);
      const slopeYNow = roadSlopeY(this.z);
      const roadVy = slopeYNow * this.vz;
      // Exact sign: driving toward -Z with vy > 0 (climbing) -> roadPitch > 0 (nose UP!); vy < 0 -> roadPitch < 0 (nose DOWN!)
      const targetAirPitch = clamp(Math.atan2(this.vy, Math.max(4, Math.abs(this.vz))), -0.48, 0.48);
      this.airPitch += (targetAirPitch - this.airPitch) * Math.min(1, dt * 7.5);
      this.roadPitch = this.airPitch;

      // Wheels leave ground -> suspension gently extends to droop limit
      this.suspOffset += (0.04 - this.suspOffset) * Math.min(1, dt * 4.5);

      if (this.airTime > 0.05 && this.y <= groundY && this.vy <= roadVy) {
        const impactVy = Math.max(0, roadVy - this.vy);
        this.y = groundY;
        this.vy = roadVy;
        this.airborne = false;
        this.roadPitch = -Math.atan(slopeYNow);
        if (this.airTime > 0.08 && impactVy > 0.7) {
          this.landingEvent = {
            strength: clamp(impactVy / 9.5, 0.15, 1.0),
            impactVy,
            x: this.x,
            y: groundY,
            z: this.z,
          };
          this.suspVel -= Math.min(2.6, impactVy * 0.32);
          this.shake = Math.max(this.shake, clamp(impactVy * 0.055, 0.08, 0.45));
        }
        this.airTime = 0;
      } else if (this.y < groundY) {
        // Keep flush with road tangent during the first 50ms of micro-separation
        this.y = groundY;
      }

      const fxA = -Math.sin(this.heading);
      const fzA = -Math.cos(this.heading);
      const rxA = Math.cos(this.heading);
      const rzA = -Math.sin(this.heading);
      this.speed = this.vx * fxA + this.vz * fzA;
      this.lateralSpeed = this.vx * rxA + this.vz * rzA;
      this.slipAngle = Math.atan2(this.lateralSpeed, Math.max(4, Math.abs(this.speed)));
      this.distance += Math.hypot(this.vx, this.vz) * dt;
      this.driveTime += dt;
      const kmhAir = this.getSpeedKmh();
      if (kmhAir > this.maxSpeedKmh) this.maxSpeedKmh = kmhAir;
      this.pitch += (0 - this.pitch) * Math.min(1, dt * 4.5);
      this.roll += (0 - this.roll) * Math.min(1, dt * 4.5);
      return;
    }

    const driftHeld = Boolean(input.drift && vFwd > DRIFT_MIN_SPEED);
    this.braking = Boolean(input.brake || input.drift);

    const slopeY = roadSlopeY(this.z);
    // HARDCORE tangible hill gravity: steep climbs pull hard, plunges slingshot you down!
    const hillAccel = slopeY * 9.8 * 1.45;

    // Longitudinal acceleration / smooth overspeed bleed / progressive braking
    if (input.gas) {
      if (useNitro) {
        const rampFactor = 1.0 + Math.min(1.4, this.nitroHoldTime * 0.35);
        vFwd += (PHYSICS.nitroAccel * rampFactor + hillAccel) * dt;
      } else if (vFwd > PHYSICS.maxSpeed) {
        // Releasing Nitro smoothly bleeds speed back down to cruising maxSpeed (never snaps instantly!)
        const bleed = (10.5 + (vFwd - PHYSICS.maxSpeed) * 0.55) * dt;
        vFwd = Math.max(PHYSICS.maxSpeed, vFwd - bleed + hillAccel * dt * 0.4);
      } else {
        const accelVal = driftHeld ? PHYSICS.accel * 0.45 : PHYSICS.accel;
        vFwd += (accelVal + hillAccel) * dt;
        if (vFwd > PHYSICS.maxSpeed) vFwd = PHYSICS.maxSpeed;
      }
    } else if (input.brake) {
      if (vFwd > 0.6) {
        vFwd -= (PHYSICS.brakeDecel + Math.max(0, vFwd - PHYSICS.maxSpeed) * 0.6) * dt;
      } else {
        vFwd -= PHYSICS.accel * 0.62 * dt;
      }
    } else {
      // Smooth realistic coasting deceleration from any speed (including 360 km/h nitro!)
      const sign = Math.sign(vFwd);
      const mag = Math.abs(vFwd);
      const coastScale = driftHeld ? 0.85 : 1.0;
      const drop = (PHYSICS.coastDrag * coastScale + mag * mag * PHYSICS.aeroDrag) * dt;
      vFwd = mag <= drop ? 0 : sign * (mag - drop) + hillAccel * dt * (vFwd >= 0 ? 1 : -1);
    }

    // Natural sideways rubber scrub slows the car cleanly during a drift so you don't fly into walls!
    if (driftHeld && vFwd > 8) {
      const scrub = (11.5 + Math.abs(vLat) * 1.1) * dt;
      vFwd = Math.max(8, vFwd - scrub);
    }

    vFwd = clamp(vFwd, PHYSICS.reverseMax, PHYSICS.nitroMaxSpeed);

    // Front wheel steering response (keyboard/buttons take priority; mobile tilt provides smooth analog steering)
    const buttonSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const steerInput = buttonSteer !== 0 ? buttonSteer : clamp(input.tiltSteer || 0, -1, 1);
    const speedFactor = 1 / (1 + Math.abs(vFwd) * 0.014);
    const targetSteer = steerInput * PHYSICS.maxSteerAngle * speedFactor;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, PHYSICS.steerSpeed * dt * 2.4);

    // Rear-tire lateral grip transition: sharp drop into drift, quick clean hookup on Shift release
    const targetLatGrip = driftHeld ? DRIFT_LAT_GRIP : NORMAL_LAT_GRIP;
    const gripRate = targetLatGrip < this.currentLatGrip ? 13.0 : 7.5;
    this.currentLatGrip += (targetLatGrip - this.currentLatGrip) * Math.min(1, gripRate * dt);

    // Yaw rotation with soft angular cap & counter-steer assist in drift
    const slipBefore = Math.atan2(vLat, Math.max(4, Math.abs(vFwd)));
    let targetYawRate = 0;

    if (Math.abs(vFwd) > 0.25) {
      const dir = Math.sign(vFwd);
      const speedRamp = Math.min(1, Math.abs(vFwd) / 11);

      if (driftHeld) {
        const absSlip = Math.abs(slipBefore);
        const pushingWider = steerInput * slipBefore > 0;
        let steerScale = 1.0;

        if (pushingWider) {
          steerScale = clamp(
            1 - (absSlip - DRIFT_SOFT_SLIP) / (DRIFT_MAX_SLIP - DRIFT_SOFT_SLIP),
            0.06,
            1.0
          );
        } else if (steerInput * slipBefore < 0) {
          // Crisp counter-steer authority for balancing or transitioning drifts
          steerScale = 1.05;
        }

        const driftYaw = steerInput * 1.62 * steerScale * dir * speedRamp;

        // Soft self-aligning caster torque keeps drift angles in ~20–48 deg range
        let alignYaw = 0;
        if (absSlip > DRIFT_MAX_SLIP) {
          alignYaw = -Math.sign(slipBefore) * (absSlip - DRIFT_MAX_SLIP) * 7.5;
        } else if (steerInput === 0) {
          alignYaw = -slipBefore * 1.75;
        } else if (pushingWider && absSlip > DRIFT_SOFT_SLIP) {
          const excess = (absSlip - DRIFT_SOFT_SLIP) / (DRIFT_MAX_SLIP - DRIFT_SOFT_SLIP);
          alignYaw = -Math.sign(slipBefore) * excess * 0.5;
        }

        targetYawRate = driftYaw + alignYaw;
      } else {
        targetYawRate = 1.92 * this.steerAngle * dir * speedRamp;
        // Help straighten residual slip smoothly after releasing Shift
        if (Math.abs(slipBefore) > 0.12 && steerInput * slipBefore <= 0) {
          targetYawRate -= slipBefore * 1.5;
        }
      }
    }

    const yawResponse = driftHeld ? 9.5 : 16.0;
    this.yawRate += (targetYawRate - this.yawRate) * Math.min(1, yawResponse * dt);

    // Preserve true world momentum across heading rotation, then apply rear-tire grip damping
    let worldVx = fx * vFwd + rx * vLat;
    let worldVz = fz * vFwd + rz * vLat;

    this.heading += this.yawRate * dt;

    // Gentle auto-straighten toward road direction after exiting a drift (prevents flying straight into wall!)
    if (!driftHeld && Math.abs(vFwd) > 5 && steerInput === 0) {
      const roadAngle = Math.atan(roadSlopeX(this.z));
      const diff = roadAngle - this.heading;
      this.heading += diff * Math.min(1, dt * 2.8);
    }

    const fx2 = -Math.sin(this.heading);
    const fz2 = -Math.cos(this.heading);
    const rx2 = Math.cos(this.heading);
    const rz2 = -Math.sin(this.heading);

    vFwd = worldVx * fx2 + worldVz * fz2;
    vLat = (worldVx * rx2 + worldVz * rz2) * Math.exp(-this.currentLatGrip * dt);

    if (Math.abs(vLat) < 0.01 && Math.abs(vFwd) < 0.2) {
      vLat = 0;
    }

    // Reconstruct world-space velocity and integrate position
    this.vx = fx2 * vFwd + rx2 * vLat;
    this.vz = fz2 * vFwd + rz2 * vLat;

    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const nextGroundY = roadElevationY(this.z);
    const nextSlopeY = roadSlopeY(this.z);
    const hStep = 1.0;
    const d2yDz2 = (roadSlopeY(this.z + hStep) - roadSlopeY(this.z - hStep)) / (2 * hStep);
    // True normal force N/m = (g + downforce + y'' * vz^2) / sqrt(1 + y'^2).
    // When centrifugal crest curvature exceeds gravity + Ferrari downforce (N < 0), tires naturally lift off!
    const downforceAccel = DOWNFORCE_COEFF * (this.vx * this.vx + this.vz * this.vz);
    const normalAccel = (GRAVITY + downforceAccel + d2yDz2 * this.vz * this.vz) / Math.hypot(1, nextSlopeY);
    if (normalAccel < -0.15 && this.vz < -25) {
      this.airborne = true;
      this.airTime = 0;
      this.y = nextGroundY;
      this.vy = nextSlopeY * this.vz;
      this.airPitch = -Math.atan(nextSlopeY);
      this.roadPitch = this.airPitch;
      this.drifting = false;
      this.driftIntensity = 0;
    } else {
      this.y = nextGroundY;
      this.vy = nextSlopeY * this.vz;
      this.roadPitch = -Math.atan(nextSlopeY);
    }

    this.speed = vFwd;
    this.lateralSpeed = vLat;
    this.slipAngle = Math.atan2(vLat, Math.max(4, Math.abs(vFwd)));

    this.driftIntensity =
      Math.abs(vFwd) > 8 && (input.drift || Math.abs(vLat) > 3.2)
        ? clamp(Math.abs(vLat) / 11, 0, 1)
        : 0;
    this.drifting = this.driftIntensity > 0.18;

    if (this.drifting) {
      this.nitro = Math.min(100, this.nitro + dt * 16 * this.driftIntensity);
    }

    const groundSpeed = Math.hypot(this.vx, this.vz);
    this.distance += groundSpeed * dt;
    if (this.driveTime > 0 || input.gas || groundSpeed > 0.25) {
      this.driveTime += dt;
    }
    const kmhNow = this.getSpeedKmh();
    if (kmhNow > this.maxSpeedKmh) this.maxSpeedKmh = kmhNow;
    if (this.drifting) {
      this.driftRunTime += dt;
      if (this.driftRunTime > this.maxDriftTime) this.maxDriftTime = this.driftRunTime;
    } else {
      this.driftRunTime = 0;
    }

    // 10 km victory condition
    if (this.distance >= GOAL_DISTANCE_METERS) {
      this.distance = GOAL_DISTANCE_METERS;
      this.finished = true;
      this.vx = 0;
      this.vz = 0;
      this.speed = 0;
      this.lateralSpeed = 0;
      this.slipAngle = 0;
      this.driftIntensity = 0;
      this.drifting = false;
      this.nitroActive = false;
      this.yawRate = 0;
      return;
    }

    // Smart guardrail collision:
    // - Glancing side-brush during drift -> sparks + bounce back cleanly onto asphalt (FUN & forgiving!)
    // - Hard head-on slam (high normal impact speed) -> full WRECKED crash & restart!
    const cx = roadCenterX(this.z);
    const offset = this.x - cx;
    if (Math.abs(offset) > MAX_DRIVE_OFFSET) {
      const side = Math.sign(offset);
      const slopeXNow = roadSlopeX(this.z);
      const invLen = 1 / Math.hypot(1, slopeXNow);
      // Component of velocity pushing straight INTO the guardrail wall
      const normalIntoWall = side * (this.vx - slopeXNow * this.vz) * invLen;
      const impactSpeed = Math.hypot(this.vx, this.vz);
      this.x = cx + side * (MAX_DRIVE_OFFSET - 0.14);

      if (normalIntoWall >= 12.5 && impactSpeed >= PHYSICS.crashMinSpeed) {
        this.crashed = true;
        this.crashInfo = {
          x: this.x + side * 0.95,
          y: this.y + 0.55,
          z: this.z,
          impactSpeed,
        };
        this.shake = 0.9;
        this.drifting = false;
        this.driftIntensity = 0;
        this.nitroActive = false;
        this.vx = -side * Math.min(9.5, Math.max(3.5, Math.abs(this.vx) * 0.38 + 2.5));
        this.vz *= 0.32;
        this.crashSpin = side * 1.65;
        this.yawRate = this.crashSpin;
        this.speed = this.vx * fx2 + this.vz * fz2;
        this.lateralSpeed = this.vx * rx2 + this.vz * rz2;
        this.slipAngle = Math.atan2(this.lateralSpeed, Math.max(4, Math.abs(this.speed)));
        return;
      }

      // Forgiving glancing rail guide: steer smoothly back along the highway!
      const roadAngle = Math.atan(slopeXNow);
      this.heading = roadAngle + side * 0.12;
      const fxR = -Math.sin(this.heading);
      const fzR = -Math.cos(this.heading);
      const keptSpeed = Math.max(0, impactSpeed * 0.88);
      this.vx = fxR * keptSpeed;
      this.vz = fzR * keptSpeed;
      this.speed = keptSpeed;
      this.lateralSpeed = 0;
      this.slipAngle = 0;
      this.yawRate *= 0.25;
      if (impactSpeed > 6) {
        this.railScrape = { x: this.x + side * 0.9, y: this.y + 0.5, z: this.z };
        this.shake = Math.min(0.32, this.shake + 0.1);
      }
    }

    // Chassis suspension pitch & roll driven by real longitudinal load and lateral G / vLat
    const targetPitch = useNitro
      ? 0.038
      : input.gas
        ? 0.018 + (driftHeld ? 0.008 : 0)
        : input.brake
          ? -0.032
          : driftHeld
            ? -0.01
            : 0;
    const latForce = vLat * 0.0052 + clamp(vFwd * this.yawRate, -32, 32) * 0.0014;
    const targetRoll = clamp(-latForce, -0.115, 0.115);

    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 8.5);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8.5);
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  getGearAndRpm() {
    if (this.speed < -0.5) {
      return { gear: 'R', rpmRatio: Math.min(1, Math.abs(this.speed) / 18) };
    }
    const kmh = this.getSpeedKmh();
    if (kmh < 2) return { gear: 'N', rpmRatio: 0.1 };
    const bands = [0, 30, 62, 95, 130, 165, 240];
    for (let i = 1; i < bands.length; i++) {
      if (kmh <= bands[i] || i === bands.length - 1) {
        const ratio = (kmh - bands[i - 1]) / Math.max(1, bands[i] - bands[i - 1]);
        return { gear: String(i), rpmRatio: Math.max(0.24, Math.min(1, 0.25 + ratio * 0.75)) };
      }
    }
    return { gear: '6', rpmRatio: 0.95 };
  }
}
