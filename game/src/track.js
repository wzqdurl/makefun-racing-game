// Track geometry: a closed Catmull-Rom spline through the circuit's control
// points, sampled into a polyline the physics, the AI and the renderer share.
// Every sample knows its position, heading, curvature and distance along
// the lap, so "where am I on track" is one cheap lookup.
import { TRACK_WIDTH } from './config.js';

const SAMPLE_STEP = 9; // world units between samples

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export class Track {
  constructor(def) {
    this.def = def;
    this.halfWidth = TRACK_WIDTH / 2;
    this.samples = [];
    const pts = def.points;
    const n = pts.length;
    // Walk each spline segment, dropping a sample every SAMPLE_STEP units.
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      let prev = p1;
      for (let t = 0; t < 1; t += 0.02) {
        const p = catmullRom(p0, p1, p2, p3, t);
        const dx = p[0] - prev[0];
        const dy = p[1] - prev[1];
        if (Math.hypot(dx, dy) >= SAMPLE_STEP) {
          this.samples.push({ x: p[0], y: p[1] });
          prev = p;
        }
      }
    }
    const m = this.samples.length;
    // Heading, curvature and distance-along-lap for every sample.
    let dist = 0;
    for (let i = 0; i < m; i++) {
      const s = this.samples[i];
      const a = this.samples[(i - 1 + m) % m];
      const b = this.samples[(i + 1) % m];
      s.angle = Math.atan2(b.y - a.y, b.x - a.x);
      const dAngle = wrapAngle(Math.atan2(b.y - s.y, b.x - s.x) - Math.atan2(s.y - a.y, s.x - a.x));
      s.curvature = dAngle / SAMPLE_STEP; // radians per unit: 0 is straight
      s.dist = dist;
      dist += Math.hypot(b.x - s.x, b.y - s.y) / 2 + Math.hypot(s.x - a.x, s.y - a.y) / 2;
    }
    this.length = dist;
    // Checkpoints at quarter laps: a lap only counts once all are passed.
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * m));
    // World bounds, for the camera and the minimap.
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of this.samples) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
    }
    this.bounds = { minX: minX - 500, minY: minY - 500, maxX: maxX + 500, maxY: maxY + 500 };
  }

  get count() { return this.samples.length; }

  sampleAt(i) {
    const m = this.samples.length;
    return this.samples[((i % m) + m) % m];
  }

  // Nearest sample to (x, y), searching a window around a previous index
  // (the car only moves a little per frame). Returns { index, dist, lateral }
  // where lateral is signed distance from the centreline (+ is left of travel).
  nearest(x, y, hint) {
    const m = this.samples.length;
    const W = 90;
    let best = hint;
    let bestD2 = Infinity;
    for (let k = -W; k <= W; k++) {
      const i = ((hint + k) % m + m) % m;
      const s = this.samples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    const s = this.samples[best];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const lateral = (x - s.x) * nx + (y - s.y) * ny;
    return { index: best, dist: Math.sqrt(bestD2), lateral };
  }

  // Signed curvature a few samples ahead of index, smoothed: what the AI
  // and the racing line use to decide how fast a corner is.
  curvatureAhead(index, ahead) {
    const m = this.samples.length;
    let sum = 0;
    for (let k = 0; k < 5; k++) {
      sum += Math.abs(this.samples[((index + ahead + k * 4) % m + m) % m].curvature);
    }
    return sum / 5;
  }

  // Grid slot for car `slot` (0 is pole): two cars per row behind the line.
  gridSlot(slot) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const idx = this.count - 8 - row * 7;
    const s = this.sampleAt(idx);
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    return {
      x: s.x + nx * side * 55,
      y: s.y + ny * side * 55,
      angle: s.angle,
      index: idx,
    };
  }
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
