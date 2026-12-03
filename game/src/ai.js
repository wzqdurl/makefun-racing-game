// AI driver: chase a point up the racing line, brake for the corner ahead,
// and rubber-band gently so the field stays close for a whole race.
import { wrapAngle } from './track.js';

export function makeAi(rng) {
  return {
    lane: (rng() - 0.5) * 110, // lateral offset from the centreline, per car
    aggression: 0.94 + rng() * 0.1, // small skill spread across the field
    wobble: rng() * Math.PI * 2,
    targetSpeed: 0,
  };
}

// Returns a control object shaped like the player's: { throttle, brake,
// steer, handbrake }. `gapToPlayer` is signed distance along the lap
// (positive when the AI is ahead of the player): the rubber band.
export function aiControl(car, ai, track, dt, gapToPlayer, timeSec) {
  const def = car.def;
  const m = track.count;
  const speed = Math.hypot(car.vx, car.vy);
  const look = 14 + Math.floor(speed * 0.02); // near enough to react in time
  const ahead = track.sampleAt(car.nearestIndex + look);
  const aheadFar = track.sampleAt(car.nearestIndex + look + 55);
  // Aim at the racing line, with this car's own lane and a little wobble
  // so rivals don't drive in a perfect train.
  const wob = Math.sin(timeSec * 0.7 + ai.wobble) * 14;
  const nx = -Math.sin(ahead.angle);
  const ny = Math.cos(ahead.angle);
  const tx = ahead.x + nx * (ai.lane + wob);
  const ty = ahead.y + ny * (ai.lane + wob);
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, wrapAngle(desired - car.angle) * 1.9));

  // Corner speed: the tighter the bend ahead, the slower the target.
  const curve = track.curvatureAhead(car.nearestIndex, look);
  const curveFar = track.curvatureAhead(car.nearestIndex, look + 55);
  const worst = Math.max(curve, curveFar * 0.9);
  let target = def.topSpeed * ai.aggression;
  if (worst > 0.0004) target = Math.min(target, Math.sqrt(420 / worst));
  // Rubber band: up to +/-7% so nobody runs away or gets left behind.
  const band = Math.max(-0.07, Math.min(0.07, -gapToPlayer / 9000));
  target *= 1 + band;
  ai.targetSpeed = target;

  const throttle = speed < target ? 1 : 0;
  const brake = speed > target * 1.02 ? 1 : 0;
  return { throttle, brake, steer, handbrake: false };
}
