import type { ControlInputState, SurfaceType, VehicleSpec } from './types';
import type { CircleCollider } from './worldBuilder';
import {
  OCEAN_LEVEL,
  PLAYABLE_LIMIT,
  getSurfaceGrip,
  getSurfaceType,
  terrainHeightAt,
} from './worldData';

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number; // radians, 0 = +Z
  speedMs: number; // signed forward speed
  speedKmh: number;
  steeringAngle: number; // radians
  wheelSpinRad: number;
  rpm: number;
  gear: number; // -1 = R, 1..gearCount
  throttleOut: number;
  brakingOut: boolean;
  slipRatio: number; // 0..1 tire squeal/drift factor
  pitchRad: number; // suspension dive/squat
  rollRad: number; // suspension body roll
  suspensionBounce: number;
  fuelLiters: number;
  damage01: number;
  engineRunning: boolean;
  surface: SurfaceType;
  odometerDeltaKm: number;
  collisionSeverity: number; // >0 this frame if collided
}

export function createInitialPhysicsState(
  spec: VehicleSpec,
  x: number,
  z: number,
  heading: number,
  fuelLiters?: number,
  damage01 = 0
): VehiclePhysicsState {
  return {
    x,
    y: terrainHeightAt(x, z),
    z,
    vx: 0,
    vz: 0,
    heading,
    speedMs: 0,
    speedKmh: 0,
    steeringAngle: 0,
    wheelSpinRad: 0,
    rpm: spec.audio.idleRpm,
    gear: 1,
    throttleOut: 0,
    brakingOut: false,
    slipRatio: 0,
    pitchRad: 0,
    rollRad: 0,
    suspensionBounce: 0,
    fuelLiters: fuelLiters ?? spec.fuelTankLiters,
    damage01,
    engineRunning: true,
    surface: 'asphalt',
    odometerDeltaKm: 0,
    collisionSeverity: 0,
  };
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  spec: VehicleSpec,
  input: ControlInputState,
  dt: number,
  opts: {
    transmission: 'auto' | 'manual';
    steeringSensitivity: number;
    weatherIsWet: boolean;
    colliders: CircleCollider[];
    hitTraffic: { pushX: number; pushZ: number; impactSpeed: number } | null;
    elapsed: number;
  }
): void {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  state.collisionSeverity = 0;

  // Determine ground surface & tire grip
  const surface = getSurfaceType(state.x, state.z, opts.weatherIsWet);
  state.surface = surface;
  const grip = getSurfaceGrip(surface, spec.offroadCapability);

  // Fuel check — engine stalls if empty
  const hasFuel = state.fuelLiters > 0.01;
  state.engineRunning = hasFuel;

  // Forward & right unit vectors
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  const rx = Math.cos(state.heading);
  const rz = -Math.sin(state.heading);

  let fwdSpeed = state.vx * fx + state.vz * fz;
  let latSpeed = state.vx * rx + state.vz * rz;

  const topSpeedMs = (spec.topSpeedKmh / 3.6) * (surface === 'asphalt' || surface === 'wet' ? 1 : 0.72 + spec.offroadCapability * 0.28);
  const maxRevMs = 13.5;

  // Smooth speed-sensitive steering angle
  const speedRatio = Math.min(1, Math.abs(fwdSpeed) / 48);
  const maxSteer = (0.56 - speedRatio * 0.3) * opts.steeringSensitivity;
  const steerInput = input.steerLeft - input.steerRight; // +left turns heading + (CCW from top)
  const targetSteer = steerInput * maxSteer;
  state.steeringAngle += (targetSteer - state.steeringAngle) * Math.min(1, clampedDt * (steerInput !== 0 ? 7.5 : 10));

  // Throttle / Brake / Reverse handling
  let driveForce = 0;
  let braking = false;

  if (input.throttle > 0.01 && hasFuel) {
    if (fwdSpeed < -0.5) {
      // Pressing gas while reversing applies brakes smoothly
      driveForce = spec.brakingMs2 * 1.15;
      braking = true;
    } else {
      const accelMult = Math.max(0.18, 1 - Math.pow(Math.max(0, fwdSpeed) / topSpeedMs, 1.85));
      driveForce = input.throttle * spec.accelerationMs2 * accelMult * (0.65 + grip * 0.35);
      if (opts.transmission === 'auto' && state.gear === -1) state.gear = 1;
    }
  }

  if (input.brake > 0.01) {
    if (fwdSpeed > 0.75) {
      // Braking forward motion
      driveForce -= input.brake * spec.brakingMs2 * (0.55 + grip * 0.45);
      braking = true;
    } else if (hasFuel) {
      // Smooth reverse gear
      if (opts.transmission === 'auto') state.gear = -1;
      const revMult = Math.max(0, 1 - Math.abs(fwdSpeed) / maxRevMs);
      driveForce -= input.brake * spec.accelerationMs2 * 0.56 * revMult;
    }
  }

  if (input.handbrake) {
    braking = true;
    const hbDecel = spec.brakingMs2 * 0.92;
    if (Math.abs(fwdSpeed) < hbDecel * clampedDt) fwdSpeed = 0;
    else fwdSpeed -= Math.sign(fwdSpeed) * hbDecel * clampedDt;
  }

  // Rolling & aerodynamic drag
  const drag = 0.24 + (surface === 'sand' || surface === 'snow' ? 0.55 : surface === 'grass' || surface === 'dirt' ? 0.25 : 0);
  fwdSpeed += (driveForce - fwdSpeed * drag * 0.095 - Math.sign(fwdSpeed) * (Math.abs(fwdSpeed) > 0.08 ? 0.45 : 0)) * clampedDt;
  if (Math.abs(fwdSpeed) < 0.05 && input.throttle < 0.01 && input.brake < 0.01) fwdSpeed = 0;

  // Steering yaw rate (proportional to speed, flipped in reverse)
  const turnSign = fwdSpeed >= -0.05 ? 1 : -1;
  const speedTurnFactor = Math.min(1, Math.abs(fwdSpeed) / 4.2);
  const handbrakeYawBoost = input.handbrake ? 1.55 : 1.0;
  const yawRate =
    state.steeringAngle *
    (1.95 + spec.handling * 0.85) *
    speedTurnFactor *
    turnSign *
    handbrakeYawBoost *
    (0.65 + grip * 0.35);
  state.heading += yawRate * clampedDt;

  // Reconstruct velocity with lateral grip (allows crisp drift with handbrake or wet/sand surfaces!)
  const lateralGrip = input.handbrake ? 2.4 : 6.8 * grip * spec.handling;
  latSpeed *= Math.max(0, 1 - lateralGrip * clampedDt);

  const nfx = Math.sin(state.heading);
  const nfz = Math.cos(state.heading);
  const nrx = Math.cos(state.heading);
  const nrz = -Math.sin(state.heading);

  state.vx = nfx * fwdSpeed + nrx * latSpeed;
  state.vz = nfz * fwdSpeed + nrz * latSpeed;

  const prevX = state.x;
  const prevZ = state.z;
  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  // World playable bounds + Ocean shoreline guardrail
  if (Math.abs(state.x) > PLAYABLE_LIMIT) {
    state.x = Math.sign(state.x) * PLAYABLE_LIMIT;
    state.vx *= -0.35;
    state.collisionSeverity = Math.max(state.collisionSeverity, 0.35);
  }
  if (state.z < -PLAYABLE_LIMIT) {
    state.z = -PLAYABLE_LIMIT;
    state.vz *= -0.35;
    state.collisionSeverity = Math.max(state.collisionSeverity, 0.35);
  }

  // Prevent driving deep underwater off the beach
  const nextY = terrainHeightAt(state.x, state.z);
  if (nextY < OCEAN_LEVEL + 0.15) {
    state.x = prevX;
    state.z = prevZ;
    state.vx *= -0.3;
    state.vz *= -0.3;
  }

  // World static building/prop collisions
  const carRadius = 1.65;
  for (let i = 0; i < opts.colliders.length; i++) {
    const col = opts.colliders[i];
    const dx = state.x - col.x;
    const dz = state.z - col.z;
    const minDist = col.radius + carRadius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist && dSq > 0.0001) {
      const d = Math.sqrt(dSq);
      const nxC = dx / d;
      const nzC = dz / d;
      const push = minDist - d;
      state.x += nxC * push;
      state.z += nzC * push;
      const impact = Math.abs(state.vx * nxC + state.vz * nzC);
      if (impact > 3.5) {
        const sev = Math.min(1, impact / 24);
        state.collisionSeverity = Math.max(state.collisionSeverity, sev);
        state.damage01 = Math.min(1, state.damage01 + sev * 0.14);
      }
      // Bounce softly along collision normal
      state.vx = (state.vx - 1.35 * (state.vx * nxC + state.vz * nzC) * nxC) * 0.6;
      state.vz = (state.vz - 1.35 * (state.vx * nxC + state.vz * nzC) * nzC) * 0.6;
    }
  }

  // AI Traffic collision response
  if (opts.hitTraffic) {
    state.x += opts.hitTraffic.pushX;
    state.z += opts.hitTraffic.pushZ;
    state.vx *= 0.45;
    state.vz *= 0.45;
    if (opts.hitTraffic.impactSpeed > 3) {
      const sev = Math.min(1, opts.hitTraffic.impactSpeed / 22);
      state.collisionSeverity = Math.max(state.collisionSeverity, sev);
      state.damage01 = Math.min(1, state.damage01 + sev * 0.1);
    }
  }

  // Smooth ground height following
  const targetY = Math.max(OCEAN_LEVEL + 0.2, terrainHeightAt(state.x, state.z));
  state.y += (targetY - state.y) * Math.min(1, clampedDt * 18);

  // Distance traveled & Fuel consumption (real RPM/throttle load model)
  const distM = Math.hypot(state.x - prevX, state.z - prevZ);
  state.odometerDeltaKm = distM / 1000;
  if (hasFuel) {
    const load = 0.25 + input.throttle * 1.1 + (surface === 'sand' || surface === 'snow' ? 0.3 : 0);
    const litersPerKm = (1 / Math.max(3, spec.fuelEfficiency)) * (0.7 + load * 0.45);
    const idleDrain = 0.0008 * clampedDt;
    // Slight acceleration so players genuinely experience refueling stations on long drives
    state.fuelLiters = Math.max(0, state.fuelLiters - (state.odometerDeltaKm * litersPerKm * 4.5 + idleDrain));
  }

  // Auto transmission shifting & RPM curve
  state.speedMs = fwdSpeed;
  state.speedKmh = Math.abs(fwdSpeed) * 3.6;
  const maxGears = spec.gearCount;
  if (opts.transmission === 'auto' && state.gear >= 1) {
    const perGearSpan = topSpeedMs / maxGears;
    const idealGear = Math.max(1, Math.min(maxGears, Math.ceil((Math.abs(fwdSpeed) + 1.5) / (perGearSpan * 0.94))));
    state.gear = idealGear;
  }
  const activeGearSpan = topSpeedMs / Math.max(1, maxGears);
  const gearMinSpeed = state.gear > 1 ? (state.gear - 1) * activeGearSpan * 0.68 : 0;
  const gearMaxSpeed = state.gear <= 0 ? maxRevMs : state.gear * activeGearSpan * 1.04;
  const ratioInGear = Math.max(0, Math.min(1, (Math.abs(fwdSpeed) - gearMinSpeed) / Math.max(2, gearMaxSpeed - gearMinSpeed)));
  const targetRpm = hasFuel
    ? spec.audio.idleRpm + Math.max(ratioInGear, input.throttle * 0.28) * (spec.audio.redlineRpm - spec.audio.idleRpm) * 0.96
    : 0;
  state.rpm += (targetRpm - state.rpm) * Math.min(1, clampedDt * 9);

  // Wheel rotation & Tire slip / squeal factor
  state.wheelSpinRad += (fwdSpeed / Math.max(0.25, spec.dimensions.wheelRadius)) * clampedDt;
  const latSlip = Math.min(1, Math.abs(latSpeed) / 9);
  const brakeSlip = braking && Math.abs(fwdSpeed) > 8 ? 0.55 : 0;
  state.slipRatio = Math.min(1, Math.max(latSlip, brakeSlip, input.handbrake && Math.abs(fwdSpeed) > 5 ? 0.9 : 0));

  // Suspension body pitch (dive/squat) & roll (cornering lean)
  const targetPitch = -driveForce * 0.0042 / spec.suspensionStiffness;
  const targetRoll = (latSpeed * 0.018 + yawRate * Math.abs(fwdSpeed) * 0.0014) / spec.suspensionStiffness;
  state.pitchRad += (Math.max(-0.08, Math.min(0.08, targetPitch)) - state.pitchRad) * Math.min(1, clampedDt * 8);
  state.rollRad += (Math.max(-0.1, Math.min(0.1, targetRoll)) - state.rollRad) * Math.min(1, clampedDt * 8);

  const roughFreq = surface === 'dirt' || surface === 'grass' || surface === 'sand' ? 0.032 : 0.006;
  state.suspensionBounce =
    Math.sin(opts.elapsed * 18) * roughFreq * Math.min(1, Math.abs(fwdSpeed) / 14);

  state.throttleOut = hasFuel ? input.throttle : 0;
  state.brakingOut = braking || input.brake > 0.05;
}
