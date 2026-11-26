// The archipelago: a start lagoon, six golden rings slaloming north, and Isla Serena with its runway at the
// far end. Everything is placed from the seed, in metres, with +Z as north and heading 0 pointing along +Z.

import { mulberry32, range } from './random.js';

export function buildWorld(seed) {
  const rng = mulberry32(seed * 7919 + 13);

  // The destination: a broad island with a deck 7 m over the sea and a runway strip down its middle.
  const destination = { x: 60, z: 2520, r: 235, h: 30, deck: 7, name: 'ISLA SERENA' };
  const runway = { x: destination.x, z0: 2400, z1: 2640, halfWidth: 15 };

  // Six rings on a gentle slalom so the pilot has to bank, not just hold the nose straight.
  const rings = [];
  for (let i = 0; i < 6; i++) {
    rings.push({
      x: 130 * Math.sin(i * 1.12 + 0.4),
      y: 74 + 16 * Math.sin(i * 0.9 + 0.3),
      z: 380 + i * 300,
      passed: false,
    });
  }

  // Decorative islands, kept clear of the ring line and of the destination.
  const islands = [
    { x: -300, z: 520, r: 95, h: 22 },
    { x: 330, z: 860, r: 125, h: 30 },
    { x: -410, z: 1300, r: 145, h: 36 },
    { x: 450, z: 1560, r: 105, h: 24 },
    { x: -210, z: 1980, r: 115, h: 26 },
    { x: -560, z: 2360, r: 155, h: 34 },
    { x: 540, z: 2180, r: 135, h: 28 },
    { x: 260, z: 400, r: 70, h: 16 },
  ].map((isle) => ({ ...isle, jitter: range(rng, 0, Math.PI * 2) }));

  // Clouds drift far above the course; fixed positions keep screenshots stable.
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    clouds.push({
      x: range(rng, -900, 900),
      y: range(rng, 130, 210),
      z: 200 + i * 210 + range(rng, -60, 60),
      s: range(rng, 26, 54),
    });
  }

  return { destination, runway, rings, islands, clouds, start: { x: 0, y: 0, z: 30, heading: 0 } };
}

// Height of the ground (or deck) under a point: the sea everywhere, the destination's deck on its island.
// Decorative islands are solid cones, approximated by a dome that falls off toward the shore.
export function groundHeight(world, x, z) {
  const d = world.destination;
  const distD = Math.hypot(x - d.x, z - d.z);
  if (distD < d.r) return d.deck;
  for (const isle of world.islands) {
    const dist = Math.hypot(x - isle.x, z - isle.z);
    if (dist < isle.r) {
      const t = 1 - dist / isle.r;
      return Math.max(0, isle.h * t * t - 1.5);
    }
  }
  return 0;
}

export function onRunway(world, x, z) {
  const r = world.runway;
  return Math.abs(x - r.x) <= r.halfWidth && z >= r.z0 && z <= r.z1;
}
