// Race: the state machine (title → countdown → racing → finished), lap and
// position logic, the AI field, particles and sound wired to the physics.
import {
  CARS, RIVALS, TRACKS, LAPS_TO_WIN, RIVAL_COUNT, COUNTDOWN_MS, SEED_DEFAULT,
} from './config.js';
import { Track } from './track.js';
import { makeCar, placeOnGrid, stepCar, collideCars } from './physics.js';
import { makeAi, aiControl } from './ai.js';
import { Particles } from './particles.js';
import { makeRng } from './random.js';

export class Race {
  constructor(renderer, sound) {
    this.renderer = renderer;
    this.sound = sound;
    this.trackDefs = TRACKS;
    this.trackIndex = 0;
    this.carIndex = 0;
    this.laps = LAPS_TO_WIN;
    this.state = 'title'; // title | countdown | racing | paused | finished
    this.particles = new Particles();
    this.raceMs = 0;
    this.countdownMs = COUNTDOWN_MS;
    this.flashText = '';
    this.flashSub = '';
    this.flashMs = 0;
    this.results = [];
    this.timeSec = 0;
    this.startLightsAt = 0;
    this.setupRace();
  }

  get track() { return this._track; }
  get player() { return this.cars[this.playerIndex]; }

  setupRace() {
    const def = TRACKS[this.trackIndex];
    this._track = new Track(def);
    this.renderer.buildDecor(this._track);
    const rng = makeRng(SEED_DEFAULT + this.trackIndex * 101 + this.carIndex * 7);
    this.rng = rng;
    this.cars = [];
    this.ais = [];
    // Player starts last on the grid: fighting through the field is the fun.
    const carDefs = [CARS[this.carIndex]];
    const rivalDefs = [];
    const pool = [...CARS];
    pool.splice(this.carIndex, 1);
    for (let i = 0; i < RIVAL_COUNT; i++) rivalDefs.push(pool[i % pool.length]);
    const grid = [];
    for (let i = 0; i < RIVAL_COUNT; i++) {
      const c = makeCar(rivalDefs[i], RIVALS[i].color, RIVALS[i].dark, RIVALS[i].name, false);
      grid.push(c);
      this.ais.push(makeAi(rng));
    }
    const playerCar = makeCar(carDefs[0], carDefs[0].color, carDefs[0].dark, 'You', true);
    grid.push(playerCar);
    this.playerIndex = RIVAL_COUNT;
    // Shuffle the front four's grid order; the player is always P5.
    for (let i = grid.length - 2; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [grid[i], grid[j]] = [grid[j], grid[i]];
      [this.ais[i], this.ais[j]] = [this.ais[j], this.ais[i]];
    }
    // Rebuild ais aligned to grid order (player has no AI).
    const aisByCar = new Map();
    grid.forEach((c, i) => { if (!c.isPlayer) aisByCar.set(c, this.ais[i] ?? makeAi(rng)); });
    this.cars = grid;
    this.aiByCar = aisByCar;
    this.cars.forEach((car, i) => placeOnGrid(car, this._track.gridSlot(i)));
    this.raceMs = 0;
    this.timeSec = 0;
    this.results = [];
    this.flashText = '';
    this.flashMs = 0;
    this.particles = new Particles();
    const p = this.player;
    this.renderer.camX = p.x;
    this.renderer.camY = p.y;
  }

  startRace() {
    this.setupRace();
    this.state = 'countdown';
    this.countdownMs = COUNTDOWN_MS;
    this.countdownBeeped = -1;
    this.sound.ensure();
  }

  placeOf(car) {
    const ranked = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return ranked.indexOf(car) + 1;
  }

  flash(text, sub, ms = 1800) {
    this.flashText = text;
    this.flashSub = sub || '';
    this.flashMs = ms;
  }

  // Crossed the start line with every checkpoint banked: a lap counts.
  noteCrossing(car, prevIndex, dtMs) {
    const m = this._track.count;
    const wrapped = prevIndex > m * 0.8 && car.nearestIndex < m * 0.2;
    if (!wrapped) return;
    if (car.checkpoints < this._track.checkpoints.length) return; // cut a corner? no lap.
    car.checkpoints = 0;
    const lapMs = car.raceMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (!car.bestLapMs || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lapStartMs = car.raceMs;
    car.lap += 1;
    if (car.isPlayer) {
      if (car.lap === this.laps) this.flash('FINAL LAP!', 'One more time around');
      else if (car.lap <= this.laps) this.flash(`LAP ${car.lap}`, '');
    }
    if (car.lap > this.laps && !car.finished) {
      car.finished = true;
      car.finishMs = car.raceMs;
      car.finishPlace = this.cars.filter((c) => c.finished).length;
      if (car.isPlayer) {
        this.flash('FINISH!', `P${car.finishPlace} — ${this.fmt(car.finishMs)}`);
        this.particles.burst(car.x, car.y - 40);
        this.sound.fanfare();
      }
    }
  }

  fmt(ms) {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const t = Math.floor(ms % 1000);
    return `${m}:${String(s).padStart(2, '0')}.${String(t).padStart(3, '0')}`;
  }

  update(dt, input) {
    const dtMs = dt * 1000;
    if (this.flashMs > 0) {
      this.flashMs -= dtMs;
      if (this.flashMs <= 0) { this.flashText = ''; this.flashSub = ''; }
    }
    if (this.state === 'title') return;
    if (this.state === 'paused') return;
    if (this.state === 'finished') {
      this.particles.update(dt);
      return;
    }
    if (this.state === 'countdown') {
      const prev = this.countdownMs;
      this.countdownMs -= dtMs;
      const step = Math.ceil(this.countdownMs / 1000);
      if (step !== this.countdownBeeped && this.countdownMs > 0) {
        this.countdownBeeped = step;
        this.sound.countBeep(false);
      }
      if (this.countdownMs <= 0 && prev > 0) this.sound.countBeep(true);
      if (this.countdownMs <= -250) {
        this.state = 'racing';
        this.flash('GO!', '', 900);
      }
      return;
    }
    // racing
    this.timeSec += dt;
    this.raceMs += dtMs;
    const player = this.player;
    for (const car of this.cars) {
      const prevIndex = car.nearestIndex;
      car.raceMs += dtMs;
      let ctrl;
      if (car.isPlayer) {
        ctrl = input.drive();
      } else {
        const ai = this.aiByCar.get(car);
        const gap = car.progress - player.progress;
        ctrl = aiControl(car, ai, this._track, dt, gap, this.timeSec);
      }
      const feel = stepCar(car, ctrl, this._track, dt);
      // Checkpoints: bank each quarter as the car passes it. The index only
      // moves forward along the lap, so a plain crossing test is enough.
      for (let q = 0; q < this._track.checkpoints.length; q++) {
        if (car.checkpoints === q) {
          const cp = this._track.checkpoints[q];
          if (prevIndex < cp && car.nearestIndex >= cp) car.checkpoints = q + 1;
        }
      }
      this.noteCrossing(car, prevIndex, dtMs);
      // Feel: skid marks, smoke, sparks.
      if (feel.drift || (car.isPlayer && Math.abs(car.vx) + Math.abs(car.vy) > 500 && input.drive().handbrake)) {
        this.spawnSkids(car);
      }
      if (feel.drift) {
        const bx = car.x - Math.cos(car.angle) * car.def.length * 0.4;
        const by = car.y - Math.sin(car.angle) * car.def.length * 0.4;
        this.particles.smoke(bx, by, car.vx, car.vy);
      }
      if (feel.scrape) {
        this.renderer.shake = Math.max(this.renderer.shake, 7);
        const s = this._track.sampleAt(car.nearestIndex);
        const side = Math.sign(car.x - s.x) || 1;
        this.particles.spark(car.x, car.y, -Math.sin(s.angle) * side, Math.cos(s.angle) * side);
      }
    }
    // Car-to-car contact.
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) collideCars(this.cars[i], this.cars[j]);
    }
    this.particles.update(dt);
    this.sound.engine(Math.min(1, Math.abs(player.speedKmh) / 340), player.drifting);
    // Everyone home? Show the table.
    if (this.cars.every((c) => c.finished)) this.finishRace();
    else if (player.finished && this.raceMs - player.finishMs > 9000) this.finishRace();
  }

  spawnSkids(car) {
    const def = car.def;
    const bx = car.x - Math.cos(car.angle) * def.length * 0.32;
    const by = car.y - Math.sin(car.angle) * def.length * 0.32;
    const px = -Math.sin(car.angle);
    const py = Math.cos(car.angle);
    if (!car._lastSkid) {
      car._lastSkid = { x: bx, y: by };
      return;
    }
    const moved = Math.hypot(bx - car._lastSkid.x, by - car._lastSkid.y);
    if (moved > 14) {
      for (const side of [-1, 1]) {
        this.particles.addSkid(
          car._lastSkid.x + px * side * (def.width / 2 - 3),
          car._lastSkid.y + py * side * (def.width / 2 - 3),
          bx + px * side * (def.width / 2 - 3),
          by + py * side * (def.width / 2 - 3),
        );
      }
      car._lastSkid = { x: bx, y: by };
    }
  }

  finishRace() {
    const ranked = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    // Stragglers get their time at the flag.
    ranked.forEach((car, i) => {
      if (!car.finished) {
        car.finished = true;
        car.finishMs = car.raceMs;
      }
      car.finishPlace = i + 1;
    });
    this.results = ranked.map((car) => ({ car }));
    this.state = 'finished';
    this.sound.idle();
  }
}
