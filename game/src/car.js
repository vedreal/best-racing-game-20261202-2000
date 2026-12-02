// Cars: player physics and the AI drivers. A car is a point with a
// heading and a velocity; grip pulls the velocity toward the heading so
// the car feels planted on tarmac, loose on grass, and sideways on the
// handbrake. The AI steers toward a lookahead point on the racing line
// and brakes for the curvature ahead.

import { CAR_PHYSICS, TRACK } from './config.js';
import { nearestSample, pointAt } from './track.js';

export function makeCar(spec, index) {
  return {
    index,
    spec,
    name: spec.name,
    x: 0, y: 0, heading: 0,
    vx: 0, vy: 0,
    speed: 0,
    steerSmooth: 0,
    offTrack: false,
    drifting: false,
    // Race bookkeeping, owned by race.js but stored on the car.
    lap: 1,
    sample: 0,
    prevU: 0,
    progress: 0,
    passedHalf: false,
    lapStartTime: 0,
    lastLapMs: null,
    bestLapMs: null,
    totalMs: 0,
    finished: false,
    finishMs: null,
    position: index + 1,
    // AI state.
    aiOffset: 0,
    aiTargetSpeed: 0,
    skill: 0.92 + index * 0.02,
    // Skid-mark trail (world points the renderer draws).
    skidTrail: [],
  };
}

// Place a car on a grid slot just behind the start line.
export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const u = 1 - (row * 0.012 + 0.012);
  const at = pointAt(track, u);
  const lateral = side * TRACK.halfWidth * 0.45;
  car.x = at.point[0] + at.normal[0] * lateral;
  car.y = at.point[1] + at.normal[1] * lateral;
  car.heading = Math.atan2(at.tangent[1], at.tangent[0]);
  car.vx = 0; car.vy = 0; car.speed = 0;
  car.sample = Math.floor(u * track.samples);
  car.prevU = u;
  car.progress = car.sample / track.samples * track.length;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// One physics step. `drive` is { throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool } from the player or the AI.
export function stepCar(car, track, dt, drive) {
  const near = nearestSample(track, car.x, car.y);
  car.sample = near.index;
  car.offTrack = Math.abs(near.lateral) > TRACK.halfWidth;
  const onGrass = car.offTrack;
  const topSpeed = onGrass ? CAR_PHYSICS.offTrackTopSpeed : car.spec.topSpeed;
  const accel = onGrass ? CAR_PHYSICS.offTrackAccel : car.spec.accel;
  const grip = car.drifting
    ? CAR_PHYSICS.driftGrip
    : onGrass ? CAR_PHYSICS.offTrackGrip : car.spec.grip;

  // Steering fades as speed rises, so the car stays controllable flat out,
  // and the input ramps up instead of snapping: a keyboard has no analog
  // stick, so a held key must not spin the car in a second.
  const speedRatio = clamp(Math.abs(car.speed) / topSpeed, 0, 1);
  const steerRate = CAR_PHYSICS.steerRate + (CAR_PHYSICS.steerAtSpeed - CAR_PHYSICS.steerRate) * speedRatio;
  car.steerSmooth += (drive.steer - car.steerSmooth) * Math.min(1, 7 * dt);
  car.heading += car.steerSmooth * steerRate * dt * (car.speed >= 0 ? 1 : -1) * clamp(Math.abs(car.speed) / 80, 0.15, 1);

  // Longitudinal force.
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  if (drive.throttle > 0) forwardSpeed += accel * drive.throttle * dt;
  if (drive.brake > 0) {
    const decel = CAR_PHYSICS.brake * drive.brake * dt;
    forwardSpeed = forwardSpeed > 0 ? Math.max(0, forwardSpeed - decel) : forwardSpeed - decel * 0.4;
  }
  // Drag and the top-speed cap. Drag is small enough that the cap, not
  // drag, sets top speed: at 560 px/s drag is ~165 px/s^2, well under accel.
  forwardSpeed -= forwardSpeed * Math.abs(forwardSpeed) * CAR_PHYSICS.drag * 0.00004 * dt * 60;
  if (forwardSpeed > topSpeed) forwardSpeed = topSpeed;
  if (forwardSpeed < -160) forwardSpeed = -160;

  // Rebuild velocity: forward component plus a lateral component that
  // grip shrinks toward zero (drift keeps more of it, so the tail steps out).
  const rightX = -forwardY;
  const rightY = forwardX;
  let lateralSpeed = car.vx * rightX + car.vy * rightY;
  const gripFactor = Math.exp(-grip * dt);
  lateralSpeed *= gripFactor;
  car.drifting = drive.handbrake && Math.abs(car.speed) > 120 && Math.abs(drive.steer) > 0.25;
  if (car.drifting) {
    // The handbrake kicks the tail out: extra lateral velocity, less grip.
    lateralSpeed += drive.steer * 90 * dt;
    forwardSpeed *= 1 - 0.25 * dt;
  }
  car.vx = forwardX * forwardSpeed + rightX * lateralSpeed;
  car.vy = forwardY * forwardSpeed + rightY * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Soft barrier: past the kerb the car is pushed back and scrubbed off,
  // so nobody can cut the whole circuit across the grass. Only the
  // velocity pointing out of the track is removed, so the car slides
  // along the barrier instead of getting pinned against it.
  const after = nearestSample(track, car.x, car.y);
  const limit = TRACK.halfWidth + 26;
  if (Math.abs(after.lateral) > limit) {
    const push = Math.abs(after.lateral) - limit;
    const sign = after.lateral > 0 ? 1 : -1;
    car.x -= track.normal[after.index][0] * sign * push;
    car.y -= track.normal[after.index][1] * sign * push;
    const nx = track.normal[after.index][0] * sign;
    const ny = track.normal[after.index][1] * sign;
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward;
      car.vy -= ny * outward;
    }
    car.vx *= 0.98;
    car.vy *= 0.98;
    car.speed = Math.hypot(car.vx, car.vy);
  }

  // Leave skid marks while drifting or braking hard at speed.
  if ((car.drifting || (drive.brake > 0.6 && car.speed > 260)) && car.skidTrail.length < 240) {
    const rearX = car.x - Math.cos(car.heading) * 16;
    const rearY = car.y - Math.sin(car.heading) * 16;
    car.skidTrail.push({ x: rearX, y: rearY, life: 1 });
  }
  for (const mark of car.skidTrail) mark.life -= dt * 0.12;
  while (car.skidTrail.length > 0 && car.skidTrail[0].life <= 0) car.skidTrail.shift();
  return near;
}

// --- AI ------------------------------------------------------------------

// The AI looks ahead along the centreline, aims at a point a little
// further on (with its own lateral offset so the cars spread out), and
// picks a target speed from the sharpest curvature it can see ahead.
export function aiDrive(car, track, dt, raceTimeMs, playerProgress) {
  const lookSamples = 26;
  const ahead = pointAt(track, (car.sample + lookSamples) / track.samples);
  const targetX = ahead.point[0] + ahead.normal[0] * car.aiOffset;
  const targetY = ahead.point[1] + ahead.normal[1] * car.aiOffset;
  const dx = targetX - car.x;
  const dy = targetY - car.y;
  const desired = Math.atan2(dy, dx);
  let steerAngle = desired - car.heading;
  while (steerAngle > Math.PI) steerAngle -= 2 * Math.PI;
  while (steerAngle < -Math.PI) steerAngle += 2 * Math.PI;
  const steer = clamp(steerAngle * 2.2, -1, 1);

  // Slowest corner in the next stretch sets the target speed. Curvature
  // on this circuit runs 0 on the straights to ~0.10 in the hairpin.
  let worstCurve = 0;
  for (let k = 8; k < 70; k += 6) {
    const idx = (car.sample + k) % track.samples;
    worstCurve = Math.max(worstCurve, track.curvature[idx]);
  }
  let targetSpeed = car.spec.topSpeed * car.skill;
  if (worstCurve > 0.08) targetSpeed = Math.min(targetSpeed, 330);
  else if (worstCurve > 0.055) targetSpeed = Math.min(targetSpeed, 430);
  // Rubber band: a car far behind the player gets a little extra pace,
  // one far ahead eases off, so the field stays close for a whole race.
  const gap = playerProgress - car.progress;
  if (gap > 700) targetSpeed *= 1.07;
  if (gap < -700) targetSpeed *= 0.96;
  car.aiTargetSpeed = targetSpeed;

  const speed = car.speed;
  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed + 40 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}

// Pick each AI's racing-line offset when a race starts, so the field
// spreads across the track instead of queueing on the centreline.
export function assignAiOffsets(cars, rng) {
  const offsets = [-52, -18, 18, 52];
  for (let i = 1; i < cars.length; i++) {
    cars[i].aiOffset = offsets[Math.floor(rng() * offsets.length)];
  }
}
