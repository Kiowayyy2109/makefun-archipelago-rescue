// All drawing. A simple chase camera projects the world onto the canvas: sky and sea, the islands, the
// destination runway, the golden rings, then the seaplane itself, and the instruments on top. Nothing here
// changes the game state; it only reads it.

import { VIEW, COLOURS } from './config.js';
import { groundHeight, onRunway } from './world.js';

const W = VIEW.width;
const H = VIEW.height;

function makeCamera(plane) {
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  return {
    x: plane.x - fx * 17,
    y: plane.y + 6.5,
    z: plane.z - fz * 17,
    heading: plane.heading,
    pitch: plane.pitch * 0.45,
    roll: plane.roll * 0.55,
  };
}

function project(cam, p) {
  const dx = p.x - cam.x;
  const dy = p.y - cam.y;
  const dz = p.z - cam.z;
  const c = Math.cos(cam.heading);
  const s = Math.sin(cam.heading);
  const vx = dx * c - dz * s;
  let vz = dx * s + dz * c;
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const vy = dy * cp - vz * sp;
  vz = dy * sp + vz * cp;
  if (vz < 1.2) return null;
  const f = VIEW.focal;
  let sx = W / 2 + (vx / vz) * f;
  let sy = H * VIEW.horizon - (vy / vz) * f;
  // Roll the whole picture around the view centre, opposite the bank, so the horizon tilts.
  const ox = sx - W / 2;
  const oy = sy - H * VIEW.horizon;
  const cr = Math.cos(cam.roll);
  const sr = Math.sin(cam.roll);
  sx = W / 2 + ox * cr - oy * sr;
  sy = H * VIEW.horizon + ox * sr + oy * cr;
  return { x: sx, y: sy, scale: f / vz, dist: vz };
}

function horizonLine(cam) {
  const fx = Math.sin(cam.heading);
  const fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading);
  const rz = -Math.sin(cam.heading);
  const mk = (side) => ({
    x: cam.x + fx * 2600 + rx * side * 2600,
    y: 0,
    z: cam.z + fz * 2600 + rz * side * 2600,
  });
  const a = project(cam, mk(-1));
  const b = project(cam, mk(1));
  if (!a || !b) return null;
  return { a, b };
}

function drawSkyAndSea(ctx, cam) {
  ctx.fillStyle = '#1c5d94';
  ctx.fillRect(0, 0, W, H);
  const line = horizonLine(cam);
  const hy = line ? (line.a.y + line.b.y) / 2 : H * VIEW.horizon;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, hy));
  sky.addColorStop(0, '#5f97cf');
  sky.addColorStop(0.75, '#a8cdec');
  sky.addColorStop(1, '#e8f3fd');
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  if (line) {
    // Extend the horizon line to the canvas edges.
    const dx = line.b.x - line.a.x;
    const dy = line.b.y - line.a.y;
    const y0 = line.a.y - (line.a.x / dx) * dy;
    const y1 = line.b.y + ((W - line.b.x) / dx) * dy;
    ctx.lineTo(W, y1);
    ctx.lineTo(0, y0);
  } else {
    ctx.lineTo(W, hy);
    ctx.lineTo(0, hy);
  }
  ctx.closePath();
  ctx.fill();

  // Sun, upper right, with a soft halo.
  const sun = ctx.createRadialGradient(W * 0.83, H * 0.15, 6, W * 0.83, H * 0.15, 130);
  sun.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
  sun.addColorStop(0.25, 'rgba(255, 226, 150, 0.55)');
  sun.addColorStop(1, 'rgba(255, 226, 150, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(W * 0.83 - 140, H * 0.15 - 140, 280, 280);
  ctx.fillStyle = '#ffedb8';
  ctx.beginPath();
  ctx.arc(W * 0.83, H * 0.15, 27, 0, Math.PI * 2);
  ctx.fill();
}

function drawSeaBands(ctx, cam) {
  ctx.lineWidth = 2;
  const first = Math.floor(cam.z / 60) * 60;
  for (let k = 0; k < 42; k++) {
    const z = first + k * 60;
    const a = project(cam, { x: cam.x - 750, y: 0, z });
    const b = project(cam, { x: cam.x + 750, y: 0, z });
    if (!a || !b) continue;
    const alpha = Math.max(0, 0.16 - a.dist / 4200);
    if (alpha <= 0.01) continue;
    ctx.strokeStyle = `rgba(210, 238, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawClouds(ctx, cam, clouds) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  for (const cloud of clouds) {
    const p = project(cam, cloud);
    if (!p || p.x < -220 || p.x > W + 220) continue;
    const s = cloud.s * p.scale;
    if (s < 4) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s * 1.5, s * 0.52, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - s * 0.8, p.y + s * 0.1, s * 0.85, s * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + s * 0.85, p.y + s * 0.08, s * 0.95, s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIsland(ctx, cam, isle, isDestination) {
  const base = project(cam, { x: isle.x, y: 0, z: isle.z });
  if (!base || base.x < -500 || base.x > W + 500) return;
  const peak = project(cam, { x: isle.x, y: isle.h, z: isle.z });
  if (!peak) return;
  const rx = isle.r * base.scale;
  const domeRy = Math.max(6, (base.y - peak.y) / 2 + rx * 0.12, rx * 0.17);

  ctx.fillStyle = 'rgba(10, 40, 66, 0.35)';
  ctx.beginPath();
  ctx.ellipse(base.x + rx * 0.06, base.y + rx * 0.05, rx * 1.04, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDestination ? '#3f9e58' : '#3a9455';
  ctx.beginPath();
  ctx.ellipse(base.x, (base.y + peak.y) / 2, rx * 0.94, domeRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e9d8a6';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, rx, rx * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tree dots, placed from the island's own jitter so they never move between frames.
  ctx.fillStyle = 'rgba(23, 94, 46, 0.8)';
  for (let i = 0; i < 5; i++) {
    const ang = isle.jitter + i * 1.7;
    const tx = base.x + Math.cos(ang) * rx * 0.45;
    const ty = (base.y + peak.y) / 2 + Math.sin(ang) * domeRy * 0.4;
    const tr = Math.max(1.6, rx * 0.045);
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRunway(ctx, cam, world) {
  const d = world.destination;
  const r = world.runway;
  const y = d.deck + 0.4;
  const corners = [
    { x: r.x - r.halfWidth, y, z: r.z0 },
    { x: r.x + r.halfWidth, y, z: r.z0 },
    { x: r.x + r.halfWidth, y, z: r.z1 },
    { x: r.x - r.halfWidth, y, z: r.z1 },
  ].map((p) => project(cam, p));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#39424c';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 1; i < 8; i++) {
    const z = r.z0 + ((r.z1 - r.z0) * i) / 8;
    const a = project(cam, { x: r.x - 1.1, y, z });
    const b = project(cam, { x: r.x + 1.1, y, z: z + 9 });
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x) + 1.5, Math.max(1.6, Math.abs(b.y - a.y)));
  }
  // Threshold bars at the near end.
  for (let i = -2; i <= 2; i++) {
    const a = project(cam, { x: r.x + i * 5.4 - 1.6, y, z: r.z0 + 4 });
    const b = project(cam, { x: r.x + i * 5.4 + 1.6, y, z: r.z0 + 22 });
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x) + 1.2, Math.max(1.6, Math.abs(b.y - a.y)));
  }
  // A windsock pole so the strip reads from the air.
  const poleBase = project(cam, { x: r.x + r.halfWidth + 9, y: d.deck, z: r.z0 + 26 });
  const poleTop = project(cam, { x: r.x + r.halfWidth + 9, y: d.deck + 13, z: r.z0 + 26 });
  if (poleBase && poleTop) {
    ctx.strokeStyle = '#e8eef4';
    ctx.lineWidth = Math.max(1.4, poleBase.scale * 0.5);
    ctx.beginPath();
    ctx.moveTo(poleBase.x, poleBase.y);
    ctx.lineTo(poleTop.x, poleTop.y);
    ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.moveTo(poleTop.x, poleTop.y);
    ctx.lineTo(poleTop.x + 11 * poleTop.scale * 0.14 + 7, poleTop.y + 2);
    ctx.lineTo(poleTop.x, poleTop.y + 4.5);
    ctx.closePath();
    ctx.fill();
  }
  const label = project(cam, { x: d.x, y: d.deck + 30, z: d.z });
  if (label && label.dist < 1500) {
    ctx.font = '700 21px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillText('ISLA SERENA', label.x, label.y);
  }
}

function drawRings(ctx, cam, rings) {
  const nextIdx = rings.findIndex((r) => !r.passed);
  rings.forEach((ring, i) => {
    const p = project(cam, ring);
    if (!p) return;
    const rx = 26 * p.scale;
    if (rx < 3 || p.x < -rx || p.x > W + rx) return;
    const ry = rx * 0.94;
    ctx.lineWidth = Math.min(11, Math.max(2.2, rx * 0.16));
    if (ring.passed) {
      ctx.strokeStyle = 'rgba(67, 209, 124, 0.75)';
    } else if (i === nextIdx) {
      ctx.strokeStyle = COLOURS.accent;
      ctx.shadowColor = 'rgba(255, 180, 58, 0.8)';
      ctx.shadowBlur = 18;
    } else {
      ctx.strokeStyle = 'rgba(235, 244, 255, 0.7)';
    }
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, rx * 0.045);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawPlaneShadow(ctx, cam, plane, world) {
  const gy = groundHeight(world, plane.x, plane.z);
  const p = project(cam, { x: plane.x, y: gy + 0.3, z: plane.z });
  if (!p) return;
  const alt = plane.y - gy;
  const alpha = Math.max(0.05, 0.32 - alt * 0.0035);
  const rx = Math.min(110, Math.max(7, 30 * p.scale * 0.55));
  ctx.fillStyle = `rgba(6, 26, 44, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlane(ctx, plane, t) {
  const cx = W / 2;
  const cy = H * 0.615 + plane.pitch * 120;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.8);
  const s = 1.55;

  // Floats and struts.
  ctx.fillStyle = '#d8433a';
  for (const fx of [-46, 46]) {
    ctx.beginPath();
    ctx.ellipse(fx * s * 0.62, 44 * s * 0.62, 17 * s * 0.62, 5.6 * s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d6a75';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx * s * 0.62, 40 * s * 0.62);
    ctx.lineTo(fx * s * 0.34, 16 * s * 0.62);
    ctx.stroke();
  }
  // Main wing.
  ctx.fillStyle = '#f2f5f7';
  ctx.beginPath();
  ctx.moveTo(-118 * s * 0.62, -6);
  ctx.lineTo(118 * s * 0.62, -6);
  ctx.lineTo(96 * s * 0.62, 10);
  ctx.lineTo(-96 * s * 0.62, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0e7c86';
  ctx.fillRect(-118 * s * 0.62, -6, 20 * s * 0.62, 16);
  ctx.fillRect(98 * s * 0.62, -6, 20 * s * 0.62, 16);
  // Fuselage (seen from behind: a rounded body tapering up to the tail).
  const body = ctx.createLinearGradient(0, -58, 0, 40);
  body.addColorStop(0, '#fdfefe');
  body.addColorStop(1, '#c9d4dc');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, 38);
  ctx.quadraticCurveTo(-21, -6, -11, -30);
  ctx.quadraticCurveTo(-6, -52, 0, -54);
  ctx.quadraticCurveTo(6, -52, 11, -30);
  ctx.quadraticCurveTo(21, -6, 17, 38);
  ctx.quadraticCurveTo(0, 45, -17, 38);
  ctx.fill();
  ctx.fillStyle = '#d8433a';
  ctx.fillRect(-18.5, 8, 37, 7);
  // Canopy hint and tail fin.
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.ellipse(0, -26, 8.5, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(-3.4, -50);
  ctx.lineTo(0, -84);
  ctx.lineTo(3.4, -50);
  ctx.closePath();
  ctx.fill();
  // Tailplane.
  ctx.fillStyle = '#e8edf1';
  ctx.fillRect(-37, -47, 74, 7);
  // Propeller blur (pusher prop at the back of the cabin, drawn as a soft disc).
  const blur = 0.16 + 0.1 * Math.sin(t * 47);
  ctx.fillStyle = `rgba(30, 40, 50, ${plane.throttle > 0.03 ? blur.toFixed(3) : 0.1})`;
  ctx.beginPath();
  ctx.ellipse(0, -8, 30, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights.
  ctx.fillStyle = '#ff4444';
  ctx.beginPath();
  ctx.arc(-116 * s * 0.62, 2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3aff7a';
  ctx.beginPath();
  ctx.arc(116 * s * 0.62, 2, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------ HUD ------------------------------ */

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function readout(ctx, x, y, label, value) {
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '600 13px "Liberation Sans", Arial, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = '700 30px "Liberation Mono", monospace';
  ctx.fillText(value, x, y + 32);
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawCompass(ctx, heading) {
  const cx = W / 2;
  panel(ctx, cx - 170, 16, 340, 44);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 160, 18, 320, 40);
  ctx.clip();
  ctx.textAlign = 'center';
  const deg = ((heading * 180) / Math.PI) % 360;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const world = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (deg - Math.round(deg / 5) * 5)) * 4.4;
    if (names[world]) {
      ctx.fillStyle = COLOURS.hudText;
      ctx.font = '700 17px "Liberation Sans", Arial, sans-serif';
      ctx.fillText(names[world], x, 46);
    } else {
      ctx.fillStyle = COLOURS.hudDim;
      ctx.fillRect(x - 0.75, 34, 1.5, 9);
    }
  }
  ctx.restore();
  ctx.fillStyle = COLOURS.accent;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 62);
  ctx.lineTo(cx + 6, 62);
  ctx.lineTo(cx, 70);
  ctx.closePath();
  ctx.fill();
}

function drawHorizonGauge(ctx, plane) {
  const cx = 86;
  const cy = H - 92;
  const r = 56;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.8);
  ctx.translate(0, plane.pitch * 95);
  ctx.fillStyle = '#5f97cf';
  ctx.fillRect(-r - 8, -r - 90, (r + 8) * 2, r + 90);
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(-r - 8, 0, (r + 8) * 2, r + 90);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  for (const off of [-24, -12, 12, 24]) {
    ctx.beginPath();
    ctx.moveTo(-11, off);
    ctx.lineTo(11, off);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLOURS.accent;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.lineTo(cx, cy + 6);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 26, cy);
  ctx.stroke();
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '600 12px "Liberation Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r + 17);
}

function drawHud(ctx, state) {
  const { plane } = state;
  panel(ctx, 16, 16, 300, 66);
  readout(ctx, 30, 40, 'ALT · FT', String(Math.max(0, Math.round(plane.y * 3.281))).padStart(4, ' '));
  readout(ctx, 128, 40, 'SPD · KT', String(Math.round(plane.speed * 1.944)).padStart(3, ' '));
  readout(ctx, 224, 40, 'V/S · FPM', String(Math.round(plane.vy * 196.85)).padStart(4, ' '));

  panel(ctx, W - 316, 16, 300, 66);
  readout(ctx, W - 302, 40, 'SCORE', String(state.score).padStart(5, ' '));
  readout(ctx, W - 190, 40, 'RINGS', `${state.ringsPassed}/6`);
  readout(ctx, W - 100, 40, 'TIME', formatTime(state.time));

  drawCompass(ctx, plane.heading);
  drawHorizonGauge(ctx, plane);

  // Throttle bar, bottom right.
  panel(ctx, W - 190, H - 66, 174, 50);
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '600 12px "Liberation Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', W - 176, H - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(W - 176, H - 34, 146, 10);
  ctx.fillStyle = COLOURS.accent;
  ctx.fillRect(W - 176, H - 34, 146 * plane.throttle, 10);
}

function centrePanel(ctx, w, h) {
  const x = (W - w) / 2;
  const y = (H - h) / 2 - 16;
  ctx.fillStyle = 'rgba(7, 22, 38, 0.86)';
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, state) {
  // The panel rides high on the screen so the seaplane stays visible below it, floating on the lagoon.
  const w = 700;
  const h = 330;
  const x = (W - w) / 2;
  const y = 96;
  ctx.fillStyle = 'rgba(7, 22, 38, 0.86)';
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '700 25px "Liberation Sans", Arial, sans-serif';
  ctx.fillText('A R C H I P E L A G O   R E S C U E', W / 2, y + 50);
  ctx.fillStyle = COLOURS.hudText;
  ctx.font = '700 30px "Liberation Serif", Georgia, serif';
  ctx.fillText('Fly the medicine to Isla Serena', W / 2, y + 92);
  ctx.fillStyle = '#c8dcea';
  ctx.font = '17px "Liberation Sans", Arial, sans-serif';
  ctx.fillText('Take off from the lagoon, thread all six golden rings,', W / 2, y + 134);
  ctx.fillText('then set the seaplane down gently on the island runway.', W / 2, y + 160);
  ctx.font = '16px "Liberation Mono", monospace';
  ctx.fillStyle = '#9db8cc';
  ctx.fillText('W / S ........ throttle', W / 2, y + 204);
  ctx.fillText('ARROWS ....... bank & pitch  (mouse steers too)', W / 2, y + 228);
  ctx.fillText('R ............ restart        P .. pause', W / 2, y + 252);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '700 21px "Liberation Sans", Arial, sans-serif';
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, y + 300);
  }
}

function drawEnd(ctx, state) {
  const delivered = state.mode === 'delivered';
  const { y } = centrePanel(ctx, 640, 356);
  ctx.textAlign = 'center';
  ctx.fillStyle = delivered ? COLOURS.good : COLOURS.bad;
  ctx.font = '700 37px "Liberation Serif", Georgia, serif';
  ctx.fillText(delivered ? 'DELIVERY COMPLETE' : 'DOWN IN THE ARCHIPELAGO', W / 2, y + 66);
  ctx.fillStyle = '#c8dcea';
  ctx.font = '17px "Liberation Sans", Arial, sans-serif';
  if (delivered) {
    const r = state.result;
    ctx.font = '19px "Liberation Mono", monospace';
    ctx.fillStyle = COLOURS.hudText;
    ctx.fillText(`Rings ......... ${r.ringScore}`, W / 2, y + 122);
    ctx.fillText(`Landing ....... ${r.landingScore}`, W / 2, y + 154);
    ctx.fillText(`Time bonus .... ${r.timeBonus}`, W / 2, y + 186);
    ctx.font = '700 26px "Liberation Mono", monospace';
    ctx.fillStyle = COLOURS.accent;
    ctx.fillText(`TOTAL  ${r.total}`, W / 2, y + 234);
    ctx.font = '16px "Liberation Sans", Arial, sans-serif';
    ctx.fillStyle = '#c8dcea';
    ctx.fillText(`The clinic has its medicine — ${state.ringsPassed} of 6 rings, ${formatTime(state.time)} en route.`, W / 2, y + 272);
  } else {
    ctx.fillText(state.crashReason, W / 2, y + 118);
    ctx.fillText(`Rings flown: ${state.ringsPassed} of 6 · Score ${state.score}`, W / 2, y + 152);
  }
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '700 20px "Liberation Sans", Arial, sans-serif';
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    ctx.fillText('PRESS R TO FLY AGAIN', W / 2, y + 318);
  }
}

function drawWarnings(ctx, state) {
  const { plane } = state;
  let warn = null;
  if (plane.airborne && plane.speed < 21.5) warn = 'STALL — NOSE DOWN, ADD POWER';
  else if (plane.airborne && plane.vy < -5.2 && plane.y < 46) warn = 'PULL UP';
  else if (!plane.airborne && plane.speed > 4 && plane.speed < 25) warn = 'ON THE STEP — HOLD HER STEADY';
  ctx.textAlign = 'center';
  if (warn) {
    ctx.fillStyle = COLOURS.bad;
    ctx.font = '700 24px "Liberation Sans", Arial, sans-serif';
    ctx.fillText(warn, W / 2, 118);
  } else if (state.mode === 'fly') {
    const next = state.world.rings.find((r) => !r.passed);
    const dest = state.world.destination;
    const target = next ?? dest;
    const dist = Math.round(Math.hypot(target.x - plane.x, target.z - plane.z));
    ctx.fillStyle = 'rgba(234, 246, 255, 0.92)';
    ctx.font = '600 17px "Liberation Sans", Arial, sans-serif';
    ctx.fillText(next ? `NEXT RING · ${dist} M` : `ISLA SERENA · ${dist} M — LAND ON THE STRIP`, W / 2, 112);
  }
}

export function drawScene(ctx, state) {
  const cam = makeCamera(state.plane);
  drawSkyAndSea(ctx, cam);
  drawSeaBands(ctx, cam);
  drawClouds(ctx, cam, state.world.clouds);

  const all = [...state.world.islands.map((isle) => ({ isle, dest: false })),
               { isle: state.world.destination, dest: true }];
  all.sort((a, b) => {
    const da = Math.hypot(a.isle.x - cam.x, a.isle.z - cam.z);
    const db = Math.hypot(b.isle.x - cam.x, b.isle.z - cam.z);
    return db - da;
  });
  for (const { isle, dest } of all) drawIsland(ctx, cam, isle, dest);
  drawRunway(ctx, cam, state.world);
  drawRings(ctx, cam, state.world.rings);
  drawPlaneShadow(ctx, cam, state.plane, state.world);
  drawPlane(ctx, state.plane, state.time);

  drawHud(ctx, state);
  if (state.mode === 'fly') drawWarnings(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'delivered' || state.mode === 'crashed') drawEnd(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(7, 22, 38, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = '700 40px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
  }
}
