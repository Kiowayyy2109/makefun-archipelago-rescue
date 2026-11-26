// Deterministic scenes for the screenshots (shots.json drives them through ?shot=...&seed=...). Each scene
// poses the plane and the course exactly, so the pictures in screenshots/ are real renders of this code,
// taken the same way every time.

export function applyShot(state, name) {
  const { plane, world } = state;
  if (name === 'start') {
    state.mode = 'title';
    plane.x = world.start.x;
    plane.y = 0;
    plane.z = world.start.z;
    plane.heading = 0;
    plane.throttle = 0.3;
    plane.speed = 0;
    return true;
  }
  if (name === 'play') {
    state.mode = 'fly';
    plane.x = -10;
    plane.y = 84;
    plane.z = 828;
    plane.heading = 0.02;
    plane.pitch = 0.03;
    plane.roll = -0.14;
    plane.speed = 44;
    plane.vy = 1.1;
    plane.throttle = 0.72;
    plane.airborne = true;
    world.rings[0].passed = true;
    world.rings[1].passed = true;
    state.ringsPassed = 2;
    state.score = 1000;
    state.time = 47;
    return true;
  }
  if (name === 'end') {
    state.mode = 'delivered';
    // Posed on short final over the island, so the end panel floats over the runway it just used —
    // parked on the strip itself, the camera would sit inside the island and see only sea.
    plane.x = world.runway.x;
    plane.y = 30;
    plane.z = 2300;
    plane.heading = 0;
    plane.speed = 0;
    plane.throttle = 0;
    for (const ring of world.rings) ring.passed = true;
    state.ringsPassed = 6;
    state.time = 164;
    state.result = { ringScore: 3000, landingScore: 1500, timeBonus: 980, total: 5480 };
    state.score = 5480;
    return true;
  }
  return false;
}
