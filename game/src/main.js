// VELOCITY RUSH — boot and game loop.
// One canvas, one requestAnimationFrame loop. Menu input lives here; the
// race itself lives in race.js, the drawing in render.js.
import { VIEW_W, VIEW_H } from './config.js';
import { Renderer, frameRace, drawTitle, drawResults } from './render.js';
import { Race } from './race.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new Sound();
const race = new Race(renderer, sound);
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotMode = applyShot(race, params);

// First gesture unlocks sound.
function gesture() { sound.ensure(); }
window.addEventListener('keydown', gesture);
canvas.addEventListener('mousedown', gesture);

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

let titleUi = null;

function handleTitle() {
  if (!titleUi) return;
  if (input.hit('Enter', 'Space')) {
    race.startRace();
    return;
  }
  if (input.hit('ArrowLeft', 'KeyA')) {
    race.trackIndex = (race.trackIndex + 2) % 3;
    race.setupRace();
  }
  if (input.hit('ArrowRight', 'KeyD')) {
    race.trackIndex = (race.trackIndex + 1) % 3;
    race.setupRace();
  }
  if (input.hit('ArrowUp', 'KeyW')) {
    race.carIndex = (race.carIndex + 2) % 3;
    race.setupRace();
  }
  if (input.hit('ArrowDown', 'KeyS')) {
    race.carIndex = (race.carIndex + 1) % 3;
    race.setupRace();
  }
  if (input.clicked) {
    for (const c of titleUi.trackCards) {
      if (inRect(input.mouseX, input.mouseY, c)) {
        race.trackIndex = c.index;
        race.setupRace();
        return;
      }
    }
    for (const c of titleUi.carCards) {
      if (inRect(input.mouseX, input.mouseY, c)) {
        race.carIndex = c.index;
        race.setupRace();
        return;
      }
    }
    if (inRect(input.mouseX, input.mouseY, titleUi.startBtn)) race.startRace();
  }
}

function handleKeys() {
  if (input.hit('KeyM')) sound.toggleMute();
  if (race.state === 'racing' && input.hit('KeyP')) {
    race.state = 'paused';
    sound.idle();
  } else if (race.state === 'paused' && input.hit('KeyP')) {
    race.state = 'racing';
  }
  if ((race.state === 'racing' || race.state === 'paused') && input.hit('KeyR')) {
    race.startRace();
  }
  if (race.state === 'finished' && input.hit('KeyR')) {
    race.startRace();
  }
  if (input.hit('Escape')) {
    if (race.state !== 'title') {
      race.setupRace();
      race.state = 'title';
      sound.idle();
    }
  }
}

let last = performance.now();
let statusTick = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  handleKeys();
  if (race.state === 'title') handleTitle();
  if (!race.frozen) race.update(dt, input);
  const ctx = renderer.ctx;
  if (race.state === 'title') {
    titleUi = drawTitle(ctx, race, input);
  } else if (race.state === 'finished') {
    frameRace(renderer, race);
    drawResults(ctx, race);
  } else {
    frameRace(renderer, race);
  }
  // Screen-reader status, updated a few times a second.
  statusTick += dt;
  if (statusTick > 0.5) {
    statusTick = 0;
    const p = race.player;
    statusEl.textContent = race.state === 'title'
      ? `${race.track.def.name}, ${race.cars[race.playerIndex]?.def?.name ?? ''}. Press Enter to race.`
      : `Lap ${Math.min(p.lap, race.laps)} of ${race.laps}, position ${race.placeOf(p)} of ${race.cars.length}, ${p.speedKmh} kilometres per hour.`;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// Debug hook: lets a playtest (or a curious player) read live race state.
// It changes nothing about the game.
window.__velocityRush = { race, sound };

requestAnimationFrame(frame);
