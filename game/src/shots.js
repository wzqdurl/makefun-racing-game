// Screenshot staging: ?shot=start|play|drift|end (&seed=N, &track=N, &car=N)
// jumps the game into a deterministic, frozen moment for its screenshots.
// The race is fast-forwarded with fixed steps and an AI driving the player's
// car, then frozen, so the same URL always renders the same frame.
import { aiControl, makeAi } from './ai.js';
import { makeRng } from './random.js';

const STEP = 1 / 60;

function idleInput() {
  return { drive: () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false }) };
}

function autoInput(race, ai, driftFor = 0, driftSteer = 1) {
  let t = 0;
  return {
    drive: () => {
      t += STEP;
      const player = race.player;
      const ctrl = aiControl(player, ai, race.track, STEP, 0, race.timeSec);
      if (driftFor > 0 && t > driftFor) {
        ctrl.handbrake = true;
        ctrl.steer = driftSteer;
        ctrl.throttle = 1;
      }
      return ctrl;
    },
  };
}

function run(race, seconds, input) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) race.update(STEP, input);
}

export function applyShot(race, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 1);
  race.trackIndex = Math.max(0, Math.min(2, Number(params.get('track') || 0)));
  race.carIndex = Math.max(0, Math.min(2, Number(params.get('car') || 0)));
  const rng = makeRng(seed * 131 + 17);
  const playerAi = makeAi(rng);

  race.startRace();
  if (shot === 'start') {
    // Countdown done, cars launching off the line.
    run(race, 3.3, idleInput());
    run(race, 0.7, autoInput(race, playerAi));
  } else if (shot === 'play') {
    // Mid-race: lap 2, field spread, speed up.
    run(race, 3.3, idleInput());
    run(race, 34, autoInput(race, playerAi));
  } else if (shot === 'drift') {
    // Through the hairpin sideways: smoke, skid marks, rivals on the tail.
    run(race, 3.3, idleInput());
    run(race, 13, autoInput(race, playerAi));
    run(race, 0.45, autoInput(race, playerAi, 0.01, 0.6));
  } else if (shot === 'end') {
    // A whole race, to the results table.
    run(race, 3.3, idleInput());
    const input = autoInput(race, playerAi);
    for (let s = 0; s < 420 && race.state !== 'finished'; s++) run(race, 1, input);
    if (race.state !== 'finished') race.finishRace();
  } else {
    return false;
  }
  race.frozen = true;
  return true;
}
