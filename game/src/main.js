// Archipelago Rescue — a seaplane delivery flight. Take off from the lagoon, thread six golden rings, and
// set down gently on Isla Serena's runway. This file owns the state machine and the flight model; the
// renderer only reads what this file writes.

import { PLANE, COURSE } from './config.js';
import { buildWorld, groundHeight, onRunway } from './world.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;

function freshState() {
  const world = buildWorld(seed);
  return {
    mode: 'title',
    world,
    time: 0,
    score: 0,
    ringsPassed: 0,
    paused: false,
    crashReason: '',
    result: null,
    started: false,
    plane: {
      x: world.start.x,
      y: 0,
      z: world.start.z,
      heading: world.start.heading,
      pitch: 0,
      roll: 0,
      speed: 0,
      vy: 0,
      throttle: 0,
      airborne: false,
    },
  };
}

let state = freshState();
const shotName = params.get('shot');
const isShot = shotName ? applyShot(state, shotName) : false;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const approach = (v, target, step) => v + clamp(target - v, -step, step);

function crash(reason) {
  state.mode = 'crashed';
  state.crashReason = reason;
}

function deliver() {
  const onStrip = onRunway(state.world, state.plane.x, state.plane.z);
  const landingScore = onStrip ? COURSE.runwayScore : COURSE.islandScore;
  const timeBonus = Math.max(0, COURSE.timeBonusCap - Math.floor(state.time) * COURSE.timeBonusPerSecond);
  state.result = {
    ringScore: state.ringsPassed * COURSE.ringScore,
    landingScore,
    timeBonus,
    total: state.score + landingScore + timeBonus,
  };
  state.score = state.result.total;
  state.mode = 'delivered';
}

function step(dt) {
  const plane = state.plane;
  const world = state.world;

  if (input.take('pause') && state.mode === 'fly') state.paused = !state.paused;
  if (state.paused) return;

  if (state.mode === 'title') {
    if (input.take('start')) {
      state.mode = 'fly';
      state.started = true;
    }
    return;
  }
  if (state.mode === 'delivered' || state.mode === 'crashed') {
    state.time += dt; // the end panels blink on state.time
    if (input.take('restart')) state = freshState();
    return;
  }
  if (input.take('restart')) {
    state = freshState();
    state.mode = 'fly';
    state.started = true;
    return;
  }

  state.time += dt;

  // Controls: W/S throttle, arrows pitch and bank, the mouse as a gentle second stick.
  plane.throttle = clamp(plane.throttle + input.axis(['KeyS'], ['KeyW']) * PLANE.throttleRate * dt, 0, 1);
  const bankInput = input.axis(['ArrowLeft'], ['ArrowRight']) || (input.mouse.x - 0.5) * 1.1;
  const pitchInput = input.axis(['ArrowDown'], ['ArrowUp']);
  const targetRoll = clamp(bankInput, -1, 1) * PLANE.maxBank;
  const targetPitch = clamp(pitchInput, -1, 1) * PLANE.maxPitch;
  plane.roll = approach(plane.roll, targetRoll, dt * 1.9);
  plane.pitch = approach(plane.pitch, targetPitch, dt * 1.6);
  plane.heading += Math.sin(plane.roll) * PLANE.turnRate * dt * (plane.airborne ? 1 : 0.25);

  // Speed chases the throttle; the floats drag on the water, the air much less.
  const targetSpeed = plane.throttle * 62;
  const rate = plane.airborne ? PLANE.accel * 0.55 : PLANE.accel;
  plane.speed = approach(plane.speed, targetSpeed, rate * dt);
  if (!plane.airborne) plane.speed = Math.max(0, plane.speed - PLANE.waterDrag * plane.speed * dt * 0.4);

  // Vertical speed from pitch and speed; a stalled wing stops holding the plane up.
  let vy = Math.sin(plane.pitch) * plane.speed * PLANE.climbFactor;
  if (plane.airborne && plane.speed < PLANE.stallSpeed) {
    vy -= (PLANE.stallSpeed - plane.speed) * 0.55;
    plane.pitch = approach(plane.pitch, -0.12, dt * 0.7);
  }
  plane.vy = vy;

  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  plane.x += fx * plane.speed * dt;
  plane.z += fz * plane.speed * dt;
  plane.y += plane.vy * dt;

  // Rings: close enough to the hoop's centre, in any direction, counts as threading it.
  for (const ring of world.rings) {
    if (ring.passed) continue;
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < COURSE.ringRadius + 4) {
      ring.passed = true;
      state.ringsPassed += 1;
      state.score += COURSE.ringScore;
    }
  }

  const ground = groundHeight(world, plane.x, plane.z);
  if (!plane.airborne) {
    plane.y = ground;
    plane.vy = 0;
    if (ground === 0 && plane.speed >= PLANE.liftSpeed && plane.pitch > 0.03) {
      plane.airborne = true;
      plane.y = 0.6;
    }
    return;
  }

  if (plane.y <= ground + 0.35) {
    const gentle = plane.vy >= PLANE.hardSink && plane.speed <= (ground > 0 ? PLANE.maxTouchSpeed + 14 : 58);
    if (ground > 0) {
      // Island ground: the destination's deck is a landing, anything else is terrain.
      const isDest = Math.hypot(plane.x - world.destination.x, plane.z - world.destination.z) < world.destination.r;
      if (isDest && plane.vy >= PLANE.gentleSink && plane.speed <= PLANE.maxTouchSpeed) {
        plane.y = ground;
        deliver();
      } else if (isDest) {
        crash('Too fast and too hard for the island deck — the clinic cargo is lost.');
      } else {
        crash('You met the island itself. The seaplane is beached for good.');
      }
    } else if (plane.vy >= PLANE.hardSink) {
      // A seaplane belongs on the water: a gentle arrival just floats again.
      plane.y = 0;
      plane.airborne = false;
      plane.vy = 0;
    } else {
      crash('Down too hard — the floats dug in and she flipped.');
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  step(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

if (isShot) {
  // A screenshot scene is a single still frame; render it once the fonts are in so text is crisp.
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => drawScene(ctx, state));
  }
  drawScene(ctx, state);
} else {
  requestAnimationFrame(frame);
}
