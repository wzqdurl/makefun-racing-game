// Rendering: the track, the cars, the particles, the HUD and every screen,
// all on one canvas. Nothing here loads anything: every pixel is drawn.
import { VIEW_W, VIEW_H, GAME_TITLE, LAPS_TO_WIN, CARS, TRACKS } from './config.js';
import { makeRng } from './random.js';

const FONT = 'Arial, Helvetica, sans-serif';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.decor = null; // per-track scenery, built once
  }

  buildDecor(track) {
    const rng = makeRng(track.def.id.length * 7919 + track.count);
    const trees = [];
    const bushes = [];
    const b = track.bounds;
    for (let i = 0; i < 240; i++) {
      const x = b.minX + rng() * (b.maxX - b.minX);
      const y = b.minY + rng() * (b.maxY - b.minY);
      const near = track.nearest(x, y, Math.floor(rng() * track.count));
      if (near.dist < track.halfWidth + 170) continue;
      if (rng() < 0.6) trees.push({ x, y, r: 16 + rng() * 22 });
      else bushes.push({ x, y, r: 8 + rng() * 12 });
    }
    this.decor = { trees, bushes };
  }

  // ---- world drawing ----

  drawTrack(ctx, track, zoom) {
    const def = track.def;
    const pts = track.samples;
    // Grass.
    ctx.fillStyle = def.grass;
    ctx.fillRect(-600, -600, track.bounds.maxX - track.bounds.minX + 1200, track.bounds.maxY - track.bounds.minY + 1200);
    // Mown stripes across the grass, for speed to read.
    ctx.fillStyle = def.grassDark;
    const b = track.bounds;
    for (let x = b.minX; x < b.maxX; x += 420) {
      ctx.fillRect(x, b.minY, 210, b.maxY - b.minY);
    }
    // Scenery.
    if (this.decor) {
      for (const bush of this.decor.bushes) {
        ctx.fillStyle = def.grassDark;
        ctx.beginPath(); ctx.arc(bush.x, bush.y, bush.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const t of this.decor.trees) {
        ctx.fillStyle = '#1d4a24';
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2f7a38';
        ctx.beginPath(); ctx.arc(t.x - t.r * 0.2, t.y - t.r * 0.2, t.r * 0.65, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Asphalt ribbon.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = def.asphalt;
    ctx.lineWidth = track.halfWidth * 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    // Curbs: alternating ticks on both edges.
    const m = pts.length;
    for (let i = 0; i < m; i += 5) {
      const s = pts[i];
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      const c = Math.floor(i / 5) % 2 === 0 ? def.curbA : def.curbB;
      ctx.strokeStyle = c;
      ctx.lineWidth = 7;
      for (const side of [-1, 1]) {
        const ex = s.x + nx * side * (track.halfWidth - 2);
        const ey = s.y + ny * side * (track.halfWidth - 2);
        const px = pts[(i + 5) % m];
        const pnx = -Math.sin(px.angle);
        const pny = Math.cos(px.angle);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(px.x + pnx * side * (track.halfWidth - 2), px.y + pny * side * (track.halfWidth - 2));
        ctx.stroke();
      }
    }
    // Centre dashes.
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 46]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Start / finish: a checkered band across the asphalt at sample 0.
    const s0 = pts[0];
    const nx = -Math.sin(s0.angle);
    const ny = Math.cos(s0.angle);
    const rows = 2, cols = 8;
    const w = (track.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
        const lx = -track.halfWidth + c * w;
        const ly = -16 + r * 16;
        const cx = s0.x + Math.cos(s0.angle) * ly + nx * lx;
        const cy = s0.y + Math.sin(s0.angle) * ly + ny * lx;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s0.angle);
        ctx.fillRect(-w / 2 - 1, -8, w + 2, 16);
        ctx.restore();
      }
    }
    // Grandstand blocks beside the start line.
    const gx = s0.x + nx * (track.halfWidth + 130);
    const gy = s0.y + ny * (track.halfWidth + 130);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(s0.angle);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-190, -46, 380, 92);
    ctx.fillStyle = '#475569';
    for (let i = 0; i < 4; i++) ctx.fillRect(-180 + i * 4, -38 + i * 20, 372 - i * 8, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('VELOCITY RUSH', 0, 6);
    ctx.restore();
  }

  drawSkids(ctx, particles) {
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.lineCap = 'round';
    for (const s of particles.skids) {
      ctx.globalAlpha = Math.min(0.55, s.a);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawCar(ctx, car, place, showName) {
    const def = car.def;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -def.length / 2 + 3, -def.width / 2 + 4, def.length, def.width, 9);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#0f172a';
    const wl = def.length * 0.3, ww = 7;
    ctx.fillRect(-wl, -def.width / 2 - 3, 16, ww);
    ctx.fillRect(wl - 4, -def.width / 2 - 3, 16, ww);
    ctx.fillRect(-wl, def.width / 2 - 4, 16, ww);
    ctx.fillRect(wl - 4, def.width / 2 - 4, 16, ww);
    // Body: nose, cabin, spoiler — a silhouette that reads at speed.
    ctx.fillStyle = car.dark;
    roundRect(ctx, -def.length / 2, -def.width / 2, def.length, def.width, 9);
    ctx.fill();
    ctx.fillStyle = car.color;
    roundRect(ctx, -def.length / 2 + 2, -def.width / 2 + 2, def.length - 4, def.width - 4, 8);
    ctx.fill();
    // Nose stripe.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(def.length / 2 - 12, -def.width / 2 + 2, 4, def.width - 4);
    // Windshield + roof + rear window.
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(def.length * 0.08, -def.width / 2 + 5);
    ctx.lineTo(def.length * 0.3, -def.width / 2 + 5);
    ctx.lineTo(def.length * 0.3, def.width / 2 - 5);
    ctx.lineTo(def.length * 0.08, def.width / 2 - 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.dark;
    roundRect(ctx, -def.length * 0.22, -def.width / 2 + 5, def.length * 0.26, def.width - 10, 4);
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-def.length / 2 - 4, -def.width / 2 - 2, 7, def.width + 4);
    // Headlights.
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(def.length / 2 - 3, -def.width / 2 + 4, 3, 6);
    ctx.fillRect(def.length / 2 - 3, def.width / 2 - 10, 3, 6);
    ctx.restore();
    // Place badge + name above the car.
    if (showName) {
      ctx.save();
      ctx.translate(car.x, car.y - def.width / 2 - 26);
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      const label = `${place ? `P${place} ` : ''}${car.name}`;
      const w = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(2,6,23,0.72)';
      roundRect(ctx, -w / 2, -13, w, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, 0, 3);
      ctx.restore();
    }
  }

  drawParticles(ctx, particles) {
    for (const p of particles.puffs) {
      const a = (1 - p.life / p.max) * 0.4;
      ctx.fillStyle = `rgba(226,232,240,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of particles.sparks) {
      const a = 1 - s.life / s.max;
      ctx.fillStyle = `rgba(253,224,71,${a.toFixed(3)})`;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    for (const c of particles.confetti) {
      const a = 1 - c.life / c.max;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { roundRect };
export { FONT };

// ---- frame, HUD and screens (appended to render.js) ----
import { CAMERA_ZOOM } from './config.js';

// Camera: follow the player with a little look-ahead, plus shake on scrapes.
export function frameRace(renderer, race) {
  const ctx = renderer.ctx;
  const player = race.player;
  const zoom = CAMERA_ZOOM;
  const lookX = player.vx * 0.22;
  const lookY = player.vy * 0.22;
  renderer.camX += (player.x + lookX - renderer.camX) * 0.08;
  renderer.camY += (player.y + lookY - renderer.camY) * 0.08;
  const shX = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake : 0;
  const shY = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake : 0;
  renderer.shake = Math.max(0, renderer.shake - 0.6);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.setTransform(zoom, 0, 0, zoom, VIEW_W / 2 - renderer.camX * zoom + shX, VIEW_H / 2 - renderer.camY * zoom + shY);
  renderer.drawTrack(ctx, race.track, zoom);
  renderer.drawSkids(ctx, race.particles);
  renderer.drawParticles(ctx, race.particles);
  const order = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of order) {
    renderer.drawCar(ctx, car, race.placeOf(car), true);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawHud(ctx, race);
  if (race.state === 'countdown') drawCountdown(ctx, race);
  if (race.state === 'paused') drawPaused(ctx);
  if (race.flashText) drawFlash(ctx, race.flashText, race.flashSub);
  // Speed streaks at the edges when flat out.
  if (player.speedKmh > 250 && race.state === 'racing') {
    ctx.strokeStyle = 'rgba(248,250,252,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const y = ((i * 173 + Math.floor(performance.now() / 16) * 31) % (VIEW_H + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(14, y);
      ctx.lineTo(14, y + 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(VIEW_W - 14, VIEW_H - y);
      ctx.lineTo(VIEW_W - 14, VIEW_H - y - 46);
      ctx.stroke();
    }
  }
}

function fmtTime(ms) {
  if (!ms && ms !== 0) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const t = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`;
}

function drawHud(ctx, race) {
  const player = race.player;
  const place = race.placeOf(player);
  // Top-left: lap + position.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  roundRect(ctx, 16, 14, 208, 86, 12);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(player.lap, race.laps)}/${race.laps}`, 30, 48);
  ctx.font = `900 22px ${FONT}`;
  ctx.fillStyle = place === 1 ? '#fbbf24' : '#f8fafc';
  ctx.fillText(`P${place} / ${race.cars.length}`, 30, 82);
  // Top-right: speed.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  roundRect(ctx, VIEW_W - 224, 14, 208, 86, 12);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText(String(player.speedKmh), VIEW_W - 62, 62);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('km/h', VIEW_W - 30, 62);
  ctx.fillStyle = '#334155';
  roundRect(ctx, VIEW_W - 208, 80, 176, 7, 3);
  ctx.fill();
  ctx.fillStyle = player.color;
  const frac = Math.min(1, player.speedKmh / 360);
  roundRect(ctx, VIEW_W - 208, 80, 176 * frac, 7, 3);
  ctx.fill();
  // Bottom-right: times.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  roundRect(ctx, VIEW_W - 268, VIEW_H - 92, 252, 76, 12);
  ctx.fill();
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('TIME', VIEW_W - 170, VIEW_H - 64);
  ctx.fillText('BEST LAP', VIEW_W - 170, VIEW_H - 38);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(fmtTime(race.raceMs), VIEW_W - 30, VIEW_H - 64);
  ctx.fillText(player.bestLapMs ? fmtTime(player.bestLapMs) : '--:--.---', VIEW_W - 30, VIEW_H - 38);
  // Bottom-left: minimap.
  drawMinimap(ctx, race);
  // Off-track warning.
  if (player.offTrack && race.state === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = `900 20px ${FONT}`;
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('OFF TRACK — SLOWING', VIEW_W / 2, VIEW_H - 24);
  }
  // Controls hint, top-centre where nothing else sits.
  ctx.textAlign = 'center';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = 'rgba(248,250,252,0.6)';
  ctx.fillText(race.sound.muted ? 'M — sound off' : 'M — mute · P — pause · R — restart', VIEW_W / 2, 30);
}

function drawMinimap(ctx, race) {
  const b = race.track.bounds;
  const w = 190, h = 132;
  const x0 = 16, y0 = VIEW_H - h - 16;
  const sx = w / (b.maxX - b.minX);
  const sy = h / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  roundRect(ctx, x0, y0, w, h, 12);
  ctx.fill();
  const ox = x0 + (w - (b.maxX - b.minX) * s) / 2;
  const oy = y0 + (h - (b.maxY - b.minY) * s) / 2;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.samples.forEach((p, i) => {
    const px = ox + (p.x - b.minX) * s;
    const py = oy + (p.y - b.minY) * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawCountdown(ctx, race) {
  const left = race.countdownMs;
  const step = left > 2000 ? '3' : left > 1000 ? '2' : left > 0 ? '1' : 'GO!';
  const go = left <= 0;
  ctx.textAlign = 'center';
  ctx.font = `900 120px ${FONT}`;
  ctx.fillStyle = go ? '#4ade80' : '#f8fafc';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(step, VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.shadowBlur = 0;
  // Start lights.
  const lit = go ? 3 : left > 2000 ? 0 : left > 1000 ? 1 : 2;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i <= lit ? (go ? '#4ade80' : '#ef4444') : '#334155';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 56 + i * 56, VIEW_H / 2 + 40, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2,6,23,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('P to resume · R to restart · Esc for the menu', VIEW_W / 2, VIEW_H / 2 + 34);
}

function drawFlash(ctx, text, sub) {
  ctx.textAlign = 'center';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillStyle = '#fbbf24';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(text, VIEW_W / 2, 190);
  if (sub) {
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(sub, VIEW_W / 2, 228);
  }
  ctx.shadowBlur = 0;
}

// ---- title screen ----
export function drawTitle(ctx, race, input) {
  // A slow pan over the selected track, cars parked on the grid.
  const track = race.track;
  const zoom = 0.32;
  const cx = (track.bounds.minX + track.bounds.maxX) / 2;
  const cy = (track.bounds.minY + track.bounds.maxY) / 2;
  const t = performance.now() / 1000;
  const panX = Math.sin(t * 0.08) * 260;
  const panY = Math.cos(t * 0.06) * 160;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.setTransform(zoom, 0, 0, zoom, VIEW_W / 2 - (cx + panX) * zoom, VIEW_H / 2 - (cy + panY) * zoom - 40);
  race.renderer.drawTrack(ctx, track, zoom);
  for (const car of race.cars) race.renderer.drawCar(ctx, car, 0, false);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Darken, then the menu.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(2,6,23,0.55)');
  grad.addColorStop(0.55, 'rgba(2,6,23,0.25)');
  grad.addColorStop(1, 'rgba(2,6,23,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 76px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 118);
  ctx.shadowBlur = 0;
  ctx.font = `700 21px ${FONT}`;
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('3 laps · 5 cars · one finish line — brake late, drift early', VIEW_W / 2, 152);
  // Track cards.
  const cards = drawTrackCards(ctx, race, input);
  // Car cards.
  const cars = drawCarCards(ctx, race, input);
  // Start button.
  const bx = VIEW_W / 2 - 150, by = 636, bw = 300, bh = 56;
  const hover = input.mouseX >= bx && input.mouseX <= bx + bw && input.mouseY >= by && input.mouseY <= by + bh;
  ctx.fillStyle = hover ? '#f59e0b' : '#fbbf24';
  roundRect(ctx, bx, by, bw, bh, 14);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = `900 24px ${FONT}`;
  ctx.fillText('START RACE  ⏎', VIEW_W / 2, by + 37);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = 'rgba(248,250,252,0.75)';
  ctx.fillText('↑↓←→ or WASD to drive · Space to drift · P pause · M mute', VIEW_W / 2, 716 - 8);
  return { trackCards: cards, carCards: cars, startBtn: { x: bx, y: by, w: bw, h: bh } };
}

function drawTrackCards(ctx, race, input) {
  const out = [];
  const w = 250, h = 148, gap = 26;
  const total = 3 * w + 2 * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = 182;
  race.trackDefs.forEach((def, i) => {
    const x = x0 + i * (w + gap);
    const sel = race.trackIndex === i;
    const hover = input.mouseX >= x && input.mouseX <= x + w && input.mouseY >= y0 && input.mouseY <= y0 + h;
    ctx.fillStyle = sel ? 'rgba(251,191,36,0.92)' : hover ? 'rgba(30,41,59,0.95)' : 'rgba(2,6,23,0.78)';
    roundRect(ctx, x, y0, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#fbbf24' : 'rgba(148,163,184,0.4)';
    ctx.lineWidth = sel ? 3 : 1;
    roundRect(ctx, x, y0, w, h, 14);
    ctx.stroke();
    // Mini track shape.
    ctx.save();
    ctx.translate(x + w / 2, y0 + 56);
    const pts = def.points;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    const s = Math.min(200 / (maxX - minX), 62 / (maxY - minY));
    ctx.scale(s, s);
    ctx.translate(-(minX + maxX) / 2, -(minY + maxY) / 2);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 26;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, j) => { if (j === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[0][0] + 40, pts[0][1]);
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = sel ? '#111827' : '#f8fafc';
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(def.name, x + w / 2, y0 + 108);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = sel ? '#3f3f46' : '#94a3b8';
    ctx.fillText(def.blurb, x + w / 2, y0 + 130);
    out.push({ x, y: y0, w, h, index: i });
  });
  return out;
}

function drawCarCards(ctx, race, input) {
  const out = [];
  const w = 250, h = 108, gap = 26;
  const total = 3 * w + 2 * gap;
  const x0 = (VIEW_W - total) / 2;
  const y0 = 352;
  CARS.forEach((car, i) => {
    const x = x0 + i * (w + gap);
    const sel = race.carIndex === i;
    const hover = input.mouseX >= x && input.mouseX <= x + w && input.mouseY >= y0 && input.mouseY <= y0 + h;
    ctx.fillStyle = sel ? 'rgba(251,191,36,0.92)' : hover ? 'rgba(30,41,59,0.95)' : 'rgba(2,6,23,0.78)';
    roundRect(ctx, x, y0, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#fbbf24' : 'rgba(148,163,184,0.4)';
    ctx.lineWidth = sel ? 3 : 1;
    roundRect(ctx, x, y0, w, h, 14);
    ctx.stroke();
    // The car, drawn top-down, nose right.
    ctx.save();
    ctx.translate(x + w / 2, y0 + 34);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-34, -19, 14, 6);
    ctx.fillRect(-34, 13, 14, 6);
    ctx.fillRect(20, -19, 14, 6);
    ctx.fillRect(20, 13, 14, 6);
    ctx.fillStyle = car.dark;
    roundRect(ctx, -36, -15, 72, 30, 8);
    ctx.fill();
    ctx.fillStyle = car.color;
    roundRect(ctx, -34, -13, 68, 26, 7);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2, -9, 16, 18);
    ctx.fillStyle = car.dark;
    ctx.fillRect(-40, -17, 6, 34);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = sel ? '#111827' : '#f8fafc';
    ctx.font = `900 18px ${FONT}`;
    ctx.fillText(car.name, x + w / 2, y0 + 78);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = sel ? '#3f3f46' : '#94a3b8';
    ctx.fillText(`Top ${Math.round(car.topSpeed * 0.36)} km/h · ${car.blurb.split('—')[0]}`, x + w / 2, y0 + 97);
    out.push({ x, y: y0, w, h, index: i });
  });
  return out;
}

// ---- results screen ----
export function drawResults(ctx, race) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText(race.player.finishPlace === 1 ? 'YOU WIN!' : 'RACE OVER', VIEW_W / 2, 104);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`${race.track.def.name} · ${race.player.name} finished P${race.player.finishPlace} of ${race.cars.length}`, VIEW_W / 2, 140);
  // Table.
  const rows = race.results;
  const w = 640, x0 = (VIEW_W - w) / 2, y0 = 176, rh = 52;
  rows.forEach((r, i) => {
    const y = y0 + i * rh;
    ctx.fillStyle = r.car.isPlayer ? 'rgba(251,191,36,0.16)' : 'rgba(30,41,59,0.55)';
    roundRect(ctx, x0, y, w, rh - 8, 10);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillStyle = i === 0 ? '#fbbf24' : '#f8fafc';
    ctx.fillText(`P${i + 1}`, x0 + 18, y + 31);
    ctx.fillStyle = r.car.color;
    ctx.beginPath();
    ctx.arc(x0 + 108, y + 22, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(r.car.name + (r.car.isPlayer ? '  (you)' : ''), x0 + 130, y + 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(r.car.bestLapMs ? `best ${fmtTime(r.car.bestLapMs)}` : '', x0 + w - 130, y + 29);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(fmtTime(r.car.finishMs), x0 + w - 18, y + 29);
  });
  ctx.textAlign = 'center';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('R — race again on this track · Esc — change track or car', VIEW_W / 2, y0 + rows.length * rh + 26);
}

export { fmtTime };
