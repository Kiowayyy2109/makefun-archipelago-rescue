// Archipelago Rescue — tuning constants. One place for every number the physics and the renderer share,
// so the game can be rebalanced without hunting through the drawing code.

export const VIEW = { width: 1280, height: 720, focal: 620, horizon: 0.52 };

export const PLANE = {
  minSpeed: 0, // m/s on the water at rest
  waterDrag: 0.55, // how fast the floats bleed speed
  throttleRate: 0.45, // throttle units per second at full key press
  accel: 15, // m/s gained per second at full throttle
  liftSpeed: 26, // water speed at which a gentle pitch-up lifts the plane off
  stallSpeed: 21, // below this, airborne, the nose drops and the plane sinks
  maxBank: 0.62, // radians of bank at full deflection
  turnRate: 0.85, // heading radians per second at full bank
  maxPitch: 0.34, // radians of climb / dive command
  climbFactor: 0.58, // share of forward speed converted to vertical speed at full pitch
  hardSink: -6.5, // vertical speed (m/s) that breaks the plane on touchdown
  gentleSink: -3.5, // vertical speed that still counts as a gentle arrival
  maxTouchSpeed: 36, // fastest gentle touchdown on the island deck
};

export const COURSE = {
  ringRadius: 26, // metres; fly the centre of the hoop
  ringScore: 500,
  runwayScore: 1500,
  islandScore: 800,
  timeBonusPerSecond: 5,
  timeBonusCap: 1800,
};

export const COLOURS = {
  ink: '#0e2233',
  panel: 'rgba(8, 26, 43, 0.72)',
  panelEdge: 'rgba(190, 226, 255, 0.55)',
  hudText: '#eaf6ff',
  hudDim: '#9db8cc',
  accent: '#ffb43a',
  good: '#43d17c',
  bad: '#ff5d47',
};
