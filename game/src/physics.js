// Arcade car physics: a velocity vector that the heading chases, so the
// car slides, grips and drifts instead of snapping to rails. Off the
// asphalt the grass drags; past the runoff the wall scrapes speed away.
import { RUNOFF } from './config.js';
import { wrapAngle } from './track.js';

export function makeCar(def, color, dark, name, isPlayer) {
  return {
    def, color, dark, name, isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    nearestIndex: 0,
    lap: 1, lapDist: 0, checkpoints: 0, // checkpoints passed this lap
    raceMs: 0, lapStartMs: 0, lastLapMs: 0, bestLapMs: 0,
    finished: false, finishMs: 0, finishPlace: 0,
    offTrack: false, scraping: false, drifting: false,
    speedKmh: 0, progress: 0, // progress: lap * big + distance, for ranking
  };
}

export function placeOnGrid(car, slot) {
  car.x = slot.x;
  car.y = slot.y;
  car.angle = slot.angle;
  car.vx = 0;
  car.vy = 0;
  car.nearestIndex = slot.index;
  car.lap = 1;
  car.lapDist = 0;
  car.checkpoints = 0;
  car.raceMs = 0;
  car.lapStartMs = 0;
  car.lastLapMs = 0;
  car.bestLapMs = 0;
  car.finished = false;
  car.finishMs = 0;
  car.finishPlace = 0;
  car.progress = 0;
}

// One physics step. `ctrl` is { throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool }. Returns feel flags the race uses for particles/sound.
export function stepCar(car, ctrl, track, dt) {
  const def = car.def;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let vF = car.vx * fx + car.vy * fy; // forward speed
  let vL = car.vx * rx + car.vy * ry; // lateral speed

  // Steering: sharper when slow, calmer when flat out; handbrake adds yaw.
  const speedAbs = Math.abs(vF);
  const steerAuthority = def.steer * (1 / (1 + speedAbs / 900));
  const steerSign = vF >= 0 ? 1 : -1;
  car.angle += ctrl.steer * steerAuthority * steerSign * dt * (ctrl.handbrake ? 1.35 : 1);

  // Recompute axes after the turn.
  const fx2 = Math.cos(car.angle);
  const fy2 = Math.sin(car.angle);
  const rx2 = -fy2;
  const ry2 = fx2;
  vF = car.vx * fx2 + car.vy * fy2;
  vL = car.vx * rx2 + car.vy * ry2;

  // Engine, brake, reverse.
  if (ctrl.throttle > 0 && vF < def.topSpeed) {
    vF += def.accel * ctrl.throttle * dt * (1 - Math.max(0, vF) / (def.topSpeed * 1.15));
  }
  if (ctrl.brake > 0) {
    if (vF > 30) vF -= def.brake * ctrl.brake * dt;
    else vF -= def.accel * 0.55 * ctrl.brake * dt; // reverse
    if (vF < -220) vF = -220;
  }
  // Drag and rolling resistance.
  vF -= vF * 0.22 * dt + Math.sign(vF) * 26 * dt;
  if (Math.abs(vF) < 4 && ctrl.throttle === 0 && ctrl.brake === 0) vF = 0;

  // Grip pulls lateral velocity back toward the heading; the handbrake
  // loosens it, which is what a drift is.
  const grip = ctrl.handbrake ? 1.1 : def.grip;
  vL -= vL * Math.min(1, grip * dt);
  if (ctrl.handbrake) vF -= vF * 0.35 * dt;

  car.vx = fx2 * vF + rx2 * vL;
  car.vy = fy2 * vF + ry2 * vL;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where am I on the circuit?
  const near = track.nearest(car.x, car.y, car.nearestIndex);
  car.nearestIndex = near.index;
  const half = track.halfWidth;
  const absLat = Math.abs(near.lateral);
  car.offTrack = absLat > half;
  car.scraping = false;
  if (car.offTrack) {
    // Grass: heavy drag, capped speed.
    const cap = def.topSpeed * 0.42;
    const sp = Math.hypot(car.vx, car.vy);
    if (sp > cap) {
      car.vx *= cap / sp;
      car.vy *= cap / sp;
    }
    car.vx *= 1 - 0.9 * dt;
    car.vy *= 1 - 0.9 * dt;
  }
  if (absLat > half + RUNOFF) {
    // The wall: shove the car back onto the runoff and scrape speed off.
    const s = track.sampleAt(near.index);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const over = absLat - (half + RUNOFF);
    const side = Math.sign(near.lateral) || 1;
    car.x -= nx * side * over;
    car.y -= ny * side * over;
    const scrape = 1 - Math.min(0.5, 2.2 * dt);
    car.vx *= scrape;
    car.vy *= scrape;
    car.scraping = true;
    car.nearestIndex = near.index;
  }

  car.drifting = ctrl.handbrake && speedAbs > 260 && Math.abs(vL) > 90;
  car.speedKmh = Math.round(Math.abs(vF) * 0.36);
  car.lapDist = track.sampleAt(near.index).dist;
  car.progress = (car.lap - 1) * (track.length + 1000) + car.lapDist;
  return { drift: car.drifting, scrape: car.scraping, offTrack: car.offTrack };
}

// Soft circle push-apart between two cars so the field can lean on each
// other without passing through. Returns true when they touched.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 46;
  if (d >= min || d === 0) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const damp = 0.86;
  a.vx *= damp; a.vy *= damp;
  b.vx *= damp; b.vy *= damp;
  return true;
}

export { wrapAngle };
