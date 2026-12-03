[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/wzqdurl/makefun-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/wzqdurl/makefun-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Velocity Rush

A top-down arcade racing game, built for [make.fun's best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000) ($100 in USDC, top 50 share it).

**3 laps. 5 cars. One finish line.** Pick one of three circuits and one of three cars — each car trades top speed against grip and handling — then fight from the back of the grid through four rivals. Brake early for the hairpins, drift the S-bends with the handbrake, and keep it on the asphalt: the grass drags, the wall scrapes speed off.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no files outside `game/`.

| Key | Does |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Handbrake — drift |
| P | Pause |
| R | Restart the race |
| M | Mute |
| Esc | Back to the menu |

The menu is clickable too: pick a track and a car with the mouse, then hit **Start Race**.

## What's in the race

- **Three circuits with a shape you remember** — Sunset Loop (flow + hairpin), Harbor Hairpins (tight street circuit), Canyon Rush (high-speed sweepers), each with its own curbs, grass and scenery.
- **Three cars that play differently** — Comet S (balanced), Falcon GT (fastest on the straights), Vortex R (sticks to the line).
- **A field that stays close** — four AI rivals chase the racing line, brake for the corners ahead, and rubber-band gently so nobody runs away.
- **Feel you can see** — skid marks, tyre smoke, wall sparks, speed streaks, a 3-2-1 start-light gantry, and a live lap counter, position, speed readout and minimap.
- **A finish line that means something** — 3 laps, checkpoints that stop corner-cutting, lap times, best lap, and a results table with confetti when you take the win.

## Files

```
main.ts            hands the entry in (copies game/ + screenshots/, writes dossier.json)
vendor/            make.fun's dossier library (vendored, as the kit ships it)
game/
  index.html       the page
  src/
    config.js      cars, tracks, race format, feel constants
    track.js       circuit spline, racing line, lap geometry
    physics.js     arcade car physics: grip, drift, grass, walls
    ai.js          rival drivers: racing line, corner speed, rubber band
    race.js        race state machine, laps, positions, results
    render.js      track, cars, particles, HUD, menus, results
    particles.js   skid marks, smoke, sparks, confetti
    audio.js       synthesized engine, skid and countdown sounds
    input.js       keyboard + mouse
    random.js      seeded RNG for reproducible demo shots
    shots.js       ?shot=start|play|drift|end staging for screenshots
    main.js        boot + game loop
screenshots/      renders of the game's own code
```

## License

MIT — see [LICENSE](LICENSE).
