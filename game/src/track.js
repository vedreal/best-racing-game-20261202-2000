// Crimson Coast Circuit: the track itself. A closed Catmull-Rom spline
// through the control points is sampled into a dense centreline; every
// other system (cars, AI, laps, minimap, rendering) works off that
// centreline, so the track is one source of truth.

import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline: points, unit tangents, unit normals and
// the curvature at each sample (used by the AI to brake for corners).
export function buildTrack() {
  const pts = TRACK.controlPoints;
  const n = pts.length;
  const samples = TRACK.samples;
  const centre = [];
  for (let i = 0; i < samples; i++) {
    const seg = (i / samples) * n;
    const s = Math.floor(seg) % n;
    const t = seg - Math.floor(seg);
    centre.push(catmullRom(pts[(s - 1 + n) % n], pts[s], pts[(s + 1) % n], pts[(s + 2) % n], t));
  }
  const tangent = [];
  const normal = [];
  const curvature = [];
  let length = 0;
  for (let i = 0; i < samples; i++) {
    const a = centre[i];
    const b = centre[(i + 1) % samples];
    const c = centre[(i - 1 + samples) % samples];
    const dx = b[0] - c[0];
    const dy = b[1] - c[1];
    const len = Math.hypot(dx, dy) || 1;
    tangent.push([dx / len, dy / len]);
    normal.push([-dy / len, dx / len]);
    const ahead = centre[(i + 12) % samples];
    const behind = centre[(i - 12 + samples) % samples];
    const d1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const d2 = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
    let turn = d2 - d1;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    curvature.push(Math.abs(turn));
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  // World bounds, for the grass, decorations and the camera clamp.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of centre) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return {
    centre, tangent, normal, curvature, length,
    samples,
    bounds: { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 },
  };
}

// Nearest centreline sample to a world point. A coarse pass over every
// 8th sample, then a fine pass around the winner, keeps this cheap enough
// to run for every car every frame.
export function nearestSample(track, x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < track.samples; i += 8) {
    const dx = track.centre[i][0] - x;
    const dy = track.centre[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  for (let k = -10; k <= 10; k++) {
    const i = (best + k + track.samples) % track.samples;
    const dx = track.centre[i][0] - x;
    const dy = track.centre[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const c = track.centre[best];
  const nx = track.normal[best][0];
  const ny = track.normal[best][1];
  const lateral = (x - c[0]) * nx + (y - c[1]) * ny;
  return { index: best, distance: Math.sqrt(bestDist), lateral, along: best / track.samples };
}

// Signed progress of a car: total distance travelled along the track,
// counting laps. Used for positions and for lap detection.
export function trackProgress(track, sampleIndex, lap) {
  return lap * track.length + (sampleIndex / track.samples) * track.length;
}

// Point on the centreline a fraction u (0..1) around the lap, plus its
// tangent, for grid slots, AI lookahead and the minimap.
export function pointAt(track, u) {
  const f = ((u % 1) + 1) % 1;
  const idx = Math.floor(f * track.samples) % track.samples;
  return { point: track.centre[idx], tangent: track.tangent[idx], normal: track.normal[idx] };
}
