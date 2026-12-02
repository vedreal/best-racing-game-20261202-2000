// Sunset Grand Prix: shared tuning constants for the whole game.
// One place holds every number a designer would tweak: track size, car
// handling, race length, camera and HUD colours.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const TRACK = {
  // Control points of the Crimson Coast Circuit centreline (world space).
  // A long start straight, a hairpin, sweepers, an S-curve and a final
  // kink back onto the straight: a shape you can recognise at a glance.
  controlPoints: [
    [0, -620], [420, -600], [760, -470], [880, -180], [760, 120],
    [820, 420], [560, 640], [180, 700], [-180, 620], [-520, 700],
    [-860, 560], [-980, 240], [-860, -60], [-980, -360], [-620, -620],
  ],
  samples: 720,
  halfWidth: 92,
  kerbWidth: 14,
};

export const RACE = {
  laps: 3,
  racers: 4,
  countdownSeconds: 3,
  // km/h shown on the speedometer when a car runs at top speed.
  topSpeedKmh: 248,
};

export const CAR_PHYSICS = {
  accel: 430,          // px/s^2 on tarmac
  brake: 760,          // px/s^2
  reverseAccel: 300,
  topSpeed: 560,       // px/s on tarmac
  offTrackTopSpeed: 260,
  offTrackAccel: 200,
  grip: 3.4,           // how fast velocity aligns with heading (1/s)
  offTrackGrip: 1.6,
  driftGrip: 1.1,      // grip while the handbrake is held
  steerRate: 2.6,      // rad/s at low speed
  steerAtSpeed: 1.25,  // rad/s at top speed
  drag: 0.22,          // quadratic-ish drag factor
};

// The four cars on the grid. Same chassis, different paint, nose shape and
// tuning, so each one reads apart by silhouette and by how it drives.
export const CARS = [
  { name: 'COMET',  color: '#e8392e', dark: '#8f1408', accent: '#ffd23e', topSpeed: 560, accel: 440, grip: 3.6, nose: 'sharp' },
  { name: 'BOLT',   color: '#0fb5a6', dark: '#065e55', accent: '#e8fff9', topSpeed: 552, accel: 455, grip: 3.5, nose: 'round' },
  { name: 'NOVA',   color: '#f5a623', dark: '#8a5200', accent: '#2b1c00', topSpeed: 568, accel: 425, grip: 3.3, nose: 'wide' },
  { name: 'VEX',    color: '#7c5cff', dark: '#33207a', accent: '#ffe9a8', topSpeed: 545, accel: 470, grip: 3.7, nose: 'sharp' },
];

export const COLORS = {
  grassLight: '#5da24a',
  grassDark: '#548f42',
  sand: '#d9c27a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#d8402f',
  kerbWhite: '#f2ede2',
  lineWhite: '#f5f2e8',
  lineYellow: '#ffd23e',
  hudPanel: 'rgba(12, 16, 24, 0.72)',
  hudText: '#f5f2e8',
  hudAccent: '#ffd23e',
  hudGood: '#7be382',
  hudBad: '#ff6b5e',
  sky: '#1b2b4a',
};

export const AUDIO = {
  engineBaseHz: 62,
  engineTopHz: 240,
};
