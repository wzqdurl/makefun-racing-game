// VELOCITY RUSH — game configuration.
// Every tunable number of the game lives here: the three cars, the three
// circuits, the race format and the feel constants the physics reads.
export const GAME_TITLE = 'VELOCITY RUSH';
export const LAPS_TO_WIN = 3;
export const RIVAL_COUNT = 4; // plus the player: a five-car field
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const CAMERA_ZOOM = 0.68;

// Cars: each one is a different trade-off, and a different silhouette on
// screen. topSpeed is world units per second (1 unit reads as 1 metre, so
// speed * 3.6 is the km/h the HUD shows).
export const CARS = [
  {
    id: 'comet',
    name: 'Comet S',
    blurb: 'Balanced — quick everywhere, forgiving in the corners',
    color: '#22d3ee',
    dark: '#0e7490',
    topSpeed: 880,
    accel: 720,
    brake: 1500,
    grip: 5.2,
    steer: 2.55,
    length: 54,
    width: 26,
  },
  {
    id: 'falcon',
    name: 'Falcon GT',
    blurb: 'Top speed — fastest on the straights, lazier in the hairpins',
    color: '#fb4d2e',
    dark: '#9a2313',
    topSpeed: 965,
    accel: 610,
    brake: 1350,
    grip: 4.6,
    steer: 2.3,
    length: 58,
    width: 24,
  },
  {
    id: 'vortex',
    name: 'Vortex R',
    blurb: 'Handling — sticks to the line, dances through the S-bends',
    color: '#a3e635',
    dark: '#4d7c0f',
    topSpeed: 815,
    accel: 790,
    brake: 1650,
    grip: 6.4,
    steer: 2.9,
    length: 50,
    width: 28,
  },
];

// Rival drivers: fixed names and colours so the field reads at a glance.
export const RIVALS = [
  { name: 'Nova', color: '#e879f9', dark: '#86198f' },
  { name: 'Blaze', color: '#fbbf24', dark: '#92400e' },
  { name: 'Orbit', color: '#818cf8', dark: '#3730a3' },
  { name: 'Pip', color: '#f8fafc', dark: '#64748b' },
];

// Circuits: closed control-point loops. A Catmull-Rom spline through them
// (see track.js) is the racing line; the shape is the track's identity.
export const TRACKS = [
  {
    id: 'sunset',
    name: 'Sunset Loop',
    blurb: 'Flowing lakeside circuit',
    grass: '#2e6b34',
    grassDark: '#26592c',
    asphalt: '#3a3f4a',
    curbA: '#e11d48',
    curbB: '#f8fafc',
    points: [
      [900, 900], [2000, 680], [3200, 640], [4200, 820], [4600, 1300],
      [4350, 1950], [4550, 2550], [3950, 3020], [2800, 3120], [1750, 2960],
      [900, 2680], [580, 1900],
    ],
  },
  {
    id: 'harbor',
    name: 'Harbor Hairpins',
    blurb: 'Tight street circuit',
    grass: '#3f6b2e',
    grassDark: '#335825',
    asphalt: '#40444f',
    curbA: '#f59e0b',
    curbB: '#111827',
    points: [
      [1000, 1200], [1800, 880], [2600, 1100], [3050, 780], [3600, 1000],
      [4250, 880], [4550, 1500], [4000, 1900], [4450, 2400], [3800, 2920],
      [3000, 2580], [2550, 3100], [1750, 2880], [1350, 2280], [880, 1980],
      [680, 1580],
    ],
  },
  {
    id: 'canyon',
    name: 'Canyon Rush',
    blurb: 'High-speed sweepers',
    grass: '#6b5a2e',
    grassDark: '#574824',
    asphalt: '#383c46',
    curbA: '#0ea5e9',
    curbB: '#f8fafc',
    points: [
      [800, 1000], [2400, 780], [4300, 880], [4700, 1600], [4300, 2400],
      [4500, 3000], [3000, 3160], [1500, 3000], [680, 2380], [880, 1680],
    ],
  },
];

export const TRACK_WIDTH = 240; // asphalt width, world units
export const RUNOFF = 70; // grass you can slide over before the wall bites
export const COUNTDOWN_MS = 3000; // 3-2-1 before GO
export const SEED_DEFAULT = 20261202;
