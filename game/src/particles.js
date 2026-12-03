// Particles: skid marks that stay on the asphalt, tyre smoke, wall sparks,
// speed lines and finish confetti. All drawn by the renderer; this file
// only owns the lists and their lifetimes.
export class Particles {
  constructor() {
    this.skids = []; // {x1,y1,x2,y2,a} — fade slowly, capped
    this.puffs = []; // {x,y,vx,vy,life,max,size,color}
    this.sparks = []; // {x,y,vx,vy,life}
    this.confetti = []; // {x,y,vx,vy,life,color,size,rot,vr}
  }

  addSkid(x1, y1, x2, y2) {
    this.skids.push({ x1, y1, x2, y2, a: 0.5 });
    if (this.skids.length > 700) this.skids.splice(0, this.skids.length - 700);
  }

  smoke(x, y, vx, vy) {
    if (this.puffs.length > 220) return;
    this.puffs.push({
      x, y,
      vx: vx * 0.3 + (Math.random() - 0.5) * 40,
      vy: vy * 0.3 + (Math.random() - 0.5) * 40,
      life: 0, max: 0.7 + Math.random() * 0.5,
      size: 7 + Math.random() * 9,
    });
  }

  spark(x, y, nx, ny) {
    for (let i = 0; i < 5; i++) {
      if (this.sparks.length > 160) return;
      this.sparks.push({
        x, y,
        vx: nx * (120 + Math.random() * 260) + (Math.random() - 0.5) * 160,
        vy: ny * (120 + Math.random() * 260) + (Math.random() - 0.5) * 160,
        life: 0, max: 0.25 + Math.random() * 0.3,
      });
    }
  }

  burst(x, y) {
    const colors = ['#f43f5e', '#f59e0b', '#22d3ee', '#a3e635', '#e879f9', '#f8fafc'];
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: x + (Math.random() - 0.5) * 260,
        y: y - Math.random() * 120,
        vx: (Math.random() - 0.5) * 260,
        vy: 40 + Math.random() * 160,
        life: 0, max: 1.6 + Math.random() * 1.2,
        color: colors[i % colors.length],
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
      });
    }
  }

  update(dt) {
    for (const s of this.skids) s.a -= dt * 0.02;
    this.skids = this.skids.filter((s) => s.a > 0.05);
    for (const p of this.puffs) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += dt * 26;
    }
    this.puffs = this.puffs.filter((p) => p.life < p.max);
    for (const s of this.sparks) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 3 * dt;
      s.vy *= 1 - 3 * dt;
    }
    this.sparks = this.sparks.filter((s) => s.life < s.max);
    for (const c of this.confetti) {
      c.life += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 320 * dt;
      c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life < c.max);
  }
}
