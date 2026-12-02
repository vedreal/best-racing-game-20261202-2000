// Rendering: everything the player sees. A camera follows the player car
// over a hand-drawn world (grass, kerbs, grandstands, trees), the cars are
// drawn as distinct silhouettes, and the HUD keeps lap, position, speed
// and the minimap off the road itself.

import { COLORS, TRACK, VIEW_WIDTH, VIEW_HEIGHT, RACE, CARS } from './config.js';
import { formatTime } from './race.js';

// Deterministic decoration, so the track looks the same every run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeDecorations(track) {
  const rng = mulberry32(20261202);
  const trees = [];
  const stands = [];
  const patches = [];
  for (let i = 0; i < 90; i++) {
    const idx = Math.floor(rng() * track.samples);
    const side = rng() > 0.5 ? 1 : -1;
    const dist = TRACK.halfWidth + 40 + rng() * 260;
    const c = track.centre[idx];
    const n = track.normal[idx];
    trees.push({ x: c[0] + n[0] * side * dist, y: c[1] + n[1] * side * dist, r: 12 + rng() * 14 });
  }
  for (let i = 0; i < 26; i++) {
    const idx = Math.floor(rng() * track.samples);
    const side = rng() > 0.5 ? 1 : -1;
    const dist = TRACK.halfWidth + 90 + rng() * 300;
    const c = track.centre[idx];
    const n = track.normal[idx];
    patches.push({ x: c[0] + n[0] * side * dist, y: c[1] + n[1] * side * dist, r: 30 + rng() * 60 });
  }
  // Grandstands along the start straight and the hairpin.
  for (const u of [0.02, 0.06, 0.30, 0.62]) {
    const idx = Math.floor(u * track.samples);
    const c = track.centre[idx];
    const n = track.normal[idx];
    const t = track.tangent[idx];
    stands.push({
      x: c[0] + n[0] * (TRACK.halfWidth + 60),
      y: c[1] + n[1] * (TRACK.halfWidth + 60),
      angle: Math.atan2(t[1], t[0]),
    });
  }
  return { trees, stands, patches };
}

function traceCentreline(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.centre[0][0], track.centre[0][1]);
  for (let i = 1; i < track.samples; i++) ctx.lineTo(track.centre[i][0], track.centre[i][1]);
  ctx.closePath();
}

function drawCheckerBand(ctx, track) {
  // The start/finish line: a checkered band across the asphalt at sample 0.
  const c = track.centre[0];
  const n = track.normal[0];
  const t = track.tangent[0];
  const half = TRACK.halfWidth;
  const rows = 2;
  const cols = 8;
  const bandWidth = 16;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const along = -bandWidth / 2 + r * (bandWidth / rows);
      const across = -half + col * ((half * 2) / cols);
      const x = c[0] + t[0] * along + n[0] * across;
      const y = c[1] + t[1] * along + n[1] * across;
      ctx.fillStyle = (r + col) % 2 === 0 ? '#111111' : '#f5f2e8';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(t[1], t[0]));
      ctx.fillRect(0, 0, bandWidth / rows + 1, (half * 2) / cols + 1);
      ctx.restore();
    }
  }
}

function drawTrack(ctx, track, decorations) {
  const b = track.bounds;
  // Grass: two-tone mow stripes, then sand patches.
  ctx.fillStyle = COLORS.grassLight;
  ctx.fillRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
  ctx.fillStyle = COLORS.grassDark;
  const stripe = 130;
  for (let y = Math.floor(b.minY / stripe) * stripe; y < b.maxY; y += stripe * 2) {
    ctx.fillRect(b.minX, y, b.maxX - b.minX, stripe);
  }
  for (const p of decorations.patches) {
    ctx.fillStyle = COLORS.sand;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Kerbs: a red-white dashed edge, drawn as short strokes along both sides.
  const edge = TRACK.halfWidth + TRACK.kerbWidth / 2;
  ctx.lineCap = 'butt';
  for (const side of [-1, 1]) {
    for (let i = 0; i < track.samples; i += 6) {
      const a = track.centre[i];
      const n = track.normal[i];
      const b2 = track.centre[(i + 3) % track.samples];
      ctx.strokeStyle = (Math.floor(i / 6) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
      ctx.lineWidth = TRACK.kerbWidth;
      ctx.beginPath();
      ctx.moveTo(a[0] + n[0] * side * edge, a[1] + n[1] * side * edge);
      ctx.lineTo(b2[0] + n[0] * side * edge, b2[1] + n[1] * side * edge);
      ctx.stroke();
    }
  }
  // Asphalt, then the centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx, track);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  traceCentreline(ctx, track);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = TRACK.halfWidth * 2 - 10;
  ctx.stroke();
  ctx.setLineDash([26, 34]);
  traceCentreline(ctx, track);
  ctx.strokeStyle = COLORS.lineWhite;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  drawCheckerBand(ctx, track);

  // Grandstands: striped blocks with a crowd of dots.
  for (const s of decorations.stands) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#24304a';
    ctx.fillRect(-90, -26, 180, 52);
    ctx.fillStyle = '#e8392e';
    ctx.fillRect(-90, -26, 180, 10);
    const rng = mulberry32(Math.floor(s.x) + Math.floor(s.y));
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = ['#ffd23e', '#f5f2e8', '#7be382', '#7c5cff'][Math.floor(rng() * 4)];
      ctx.fillRect(-82 + rng() * 164, -12 + rng() * 30, 4, 4);
    }
    ctx.restore();
  }
  // Trees: dark canopy with a light top.
  for (const tree of decorations.trees) {
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c8f3d';
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCarShape(ctx, car) {
  const spec = car.spec;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#151515';
  const wheelPositions = [[-14, -13], [12, -13], [-14, 13], [12, 13]];
  for (const [wx, wy] of wheelPositions) ctx.fillRect(wx - 6, wy - 3.5, 12, 7);
  // Body: nose shape differs per car, so silhouettes read apart.
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  if (spec.nose === 'sharp') {
    ctx.moveTo(26, 0); ctx.lineTo(16, -11); ctx.lineTo(-18, -11);
    ctx.lineTo(-22, -7); ctx.lineTo(-22, 7); ctx.lineTo(-18, 11); ctx.lineTo(16, 11);
  } else if (spec.nose === 'round') {
    ctx.moveTo(22, 0); ctx.quadraticCurveTo(20, -12, 6, -12);
    ctx.lineTo(-16, -12); ctx.quadraticCurveTo(-22, -12, -22, -6);
    ctx.lineTo(-22, 6); ctx.quadraticCurveTo(-22, 12, -16, 12);
    ctx.lineTo(6, 12); ctx.quadraticCurveTo(20, 12, 22, 0);
  } else {
    ctx.moveTo(24, -4); ctx.lineTo(24, 4); ctx.lineTo(14, 12);
    ctx.lineTo(-20, 12); ctx.lineTo(-20, -12); ctx.lineTo(14, -12);
  }
  ctx.closePath();
  ctx.fill();
  // Nose stripe and cockpit.
  ctx.fillStyle = spec.accent;
  ctx.fillRect(8, -2, 12, 4);
  ctx.fillStyle = spec.dark;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = spec.dark;
  ctx.fillRect(-24, -13, 5, 26);
  ctx.restore();
}

function drawSkidMarks(ctx, cars) {
  ctx.strokeStyle = 'rgba(20,20,20,0.45)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const car of cars) {
    const trail = car.skidTrail;
    if (trail.length < 2) continue;
    // Break the path whenever two marks are far apart: marks laid in
    // separate drifts must never be joined by a straight line across
    // the grass.
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) {
      const dx = trail[i].x - trail[i - 1].x;
      const dy = trail[i].y - trail[i - 1].y;
      if (dx * dx + dy * dy > 50 * 50) ctx.moveTo(trail[i].x, trail[i].y);
      else ctx.lineTo(trail[i].x, trail[i].y);
    }
    ctx.stroke();
  }
}

// --- Particles -------------------------------------------------------------

export function makeParticles() {
  return [];
}

export function spawnDust(particles, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 60,
      vy: (Math.random() - 0.5) * 60,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      r: 4 + Math.random() * 7,
      color,
    });
  }
  if (particles.length > 300) particles.splice(0, particles.length - 300);
}

function drawParticles(ctx, particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Camera ----------------------------------------------------------------

export function cameraFor(player, speedRatio) {
  const zoom = 1.02 - speedRatio * 0.16;
  return { x: player.x, y: player.y, zoom };
}

// --- HUD -------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,242,232,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMinimap(ctx, track, cars, playerIndex) {
  const size = 190;
  const x0 = 18;
  const y0 = VIEW_HEIGHT - size - 18;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16);
  const b = track.bounds;
  const scale = Math.min(size / (b.maxX - b.minX), size / (b.maxY - b.minY));
  const ox = x0 + (size - (b.maxX - b.minX) * scale) / 2 - b.minX * scale;
  const oy = y0 + (size - (b.maxY - b.minY) * scale) / 2 - b.minY * scale;
  const mapX = (x) => ox + x * scale;
  const mapY = (y) => oy + y * scale;
  ctx.strokeStyle = '#8b93a3';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(mapX(track.centre[0][0]), mapY(track.centre[0][1]));
  for (let i = 1; i < track.samples; i++) ctx.lineTo(mapX(track.centre[i][0]), mapY(track.centre[i][1]));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start line tick.
  const s = track.centre[0];
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillRect(mapX(s[0]) - 3, mapY(s[1]) - 3, 6, 6);
  for (const car of cars) {
    ctx.fillStyle = car.index === playerIndex ? '#ffffff' : car.spec.color;
    ctx.beginPath();
    ctx.arc(mapX(car.x), mapY(car.y), car.index === playerIndex ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRIMSON COAST', x0, y0 + size + 2);
}

export function drawHud(ctx, race, cars, player) {
  const speedKmh = Math.round((player.speed / 560) * RACE.topSpeedKmh);
  // Top left: lap and times.
  panel(ctx, 16, 16, 250, 108);
  ctx.fillStyle = COLORS.hudText;
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px system-ui, sans-serif';
  const lapText = player.finished ? `LAP ${RACE.laps}/${RACE.laps}` : `LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`;
  ctx.fillText(lapText, 32, 54);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245,242,232,0.85)';
  ctx.fillText(`LAST  ${formatTime(player.lastLapMs)}`, 32, 82);
  ctx.fillText(`BEST  ${formatTime(player.bestLapMs)}`, 32, 104);
  // Top centre: position, big enough to read at a glance.
  panel(ctx, VIEW_WIDTH / 2 - 90, 16, 180, 84);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`P${player.position}`, VIEW_WIDTH / 2, 62);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`OF ${cars.length}`, VIEW_WIDTH / 2, 86);
  // Top right: speed.
  panel(ctx, VIEW_WIDTH - 236, 16, 220, 108);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(String(speedKmh), VIEW_WIDTH - 66, 70);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillText('km/h', VIEW_WIDTH - 32, 70);
  const ratio = Math.min(1, player.speed / 560);
  ctx.fillStyle = 'rgba(245,242,232,0.25)';
  ctx.fillRect(VIEW_WIDTH - 220, 96, 188, 8);
  ctx.fillStyle = ratio > 0.85 ? COLORS.hudGood : COLORS.hudAccent;
  ctx.fillRect(VIEW_WIDTH - 220, 96, 188 * ratio, 8);
  ctx.textAlign = 'left';
  // Bottom centre: race clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceMs), VIEW_WIDTH / 2, VIEW_HEIGHT - 24);
  // Centre message (GO!, FINAL LAP, FINISH!) while racing; the results
  // screen carries its own text once the race is finished.
  if (race.state === 'racing' && race.messageMs > 0 && race.message) {
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = race.message === 'GO!' ? COLORS.hudGood : COLORS.hudAccent;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 8;
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2 - 120;
    ctx.strokeText(race.message, cx, cy);
    ctx.fillText(race.message, cx, cy);
  }
  drawMinimap(ctx, race.track, cars, race.playerIndex);
}

export function drawCountdown(ctx, race) {
  const step = race.countdownStep;
  const label = step > 0 ? String(step) : 'GO!';
  ctx.textAlign = 'center';
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.fillStyle = step > 0 ? COLORS.hudAccent : COLORS.hudGood;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 12;
  const cx = VIEW_WIDTH / 2;
  const cy = VIEW_HEIGHT / 2 - 40;
  ctx.strokeText(label, cx, cy);
  ctx.fillText(label, cx, cy);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('GET READY', cx, cy + 56);
}

// --- Screens ---------------------------------------------------------------

function bigButton(ctx, x, y, w, h, label, hovered) {
  ctx.fillStyle = hovered ? '#ffd23e' : '#e8392e';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = hovered ? '#1b1b1b' : '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 10);
  return { x, y, w, h };
}

export function drawTitle(ctx, input, selectedCar, trackName) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SUNSET', VIEW_WIDTH / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GRAND PRIX', VIEW_WIDTH / 2, 232);
  ctx.fillStyle = '#e8392e';
  ctx.fillRect(VIEW_WIDTH / 2 - 180, 258, 360, 5);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(`${trackName}  ·  3 LAPS  ·  4 CARS  ·  FIRST PAST THE LINE WINS`, VIEW_WIDTH / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245,242,232,0.8)';
  ctx.fillText('Arrows / WASD to drive  ·  SPACE handbrake  ·  R restart  ·  P pause  ·  M mute', VIEW_WIDTH / 2, 336);

  // Car picker.
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText('PICK YOUR CAR', VIEW_WIDTH / 2, 392);
  const cardW = 150;
  const cardH = 96;
  const gap = 18;
  const totalW = 4 * cardW + 3 * gap;
  const x0 = (VIEW_WIDTH - totalW) / 2;
  const cards = [];
  for (let i = 0; i < CARS.length; i++) {
    const x = x0 + i * (cardW + gap);
    const y = 412;
    const selected = i === selectedCar;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.25)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.hudAccent : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Little top-down car drawn from the same shape code.
    const fakeCar = { spec: CARS[i], x: x + cardW / 2, y: y + 34, heading: 0 };
    drawCarShape(ctx, fakeCar);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(CARS[i].name, x + cardW / 2, y + 78);
    cards.push({ x, y, w: cardW, h: cardH, index: i });
  }
  const btn = bigButton(ctx, VIEW_WIDTH / 2 - 150, 548, 300, 64, 'START RACE', false);
  return { startButton: btn, cards };
}

export function drawResults(ctx, race, input) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const player = race.cars[race.playerIndex];
  ctx.textAlign = 'center';
  ctx.fillStyle = player.position === 1 ? COLORS.hudGood : COLORS.hudAccent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(player.position === 1 ? 'YOU WIN!' : `P${player.position}  FINISH`, VIEW_WIDTH / 2, 120);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Total time ${formatTime(player.totalMs)}   ·   Best lap ${formatTime(player.bestLapMs)}`, VIEW_WIDTH / 2, 162);
  // Standings table.
  const tableW = 560;
  const rowH = 52;
  const x0 = (VIEW_WIDTH - tableW) / 2;
  const y0 = 200;
  ctx.textAlign = 'left';
  race.results.forEach((car, i) => {
    const y = y0 + i * rowH;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(x0, y, tableW, rowH - 6, 8);
    ctx.fill();
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(x0 + 28, y + 23, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${car.name}${car.index === race.playerIndex ? '  (YOU)' : ''}`, x0 + 52, y + 31);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(car.totalMs), x0 + tableW - 20, y + 31);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245,242,232,0.8)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press R or click below to race again', VIEW_WIDTH / 2, y0 + 4 * rowH + 30);
  const btn = bigButton(ctx, VIEW_WIDTH / 2 - 150, y0 + 4 * rowH + 52, 300, 60, 'RACE AGAIN', false);
  return { againButton: btn };
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10, 14, 24, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245,242,232,0.85)';
  ctx.fillText('Press P to resume  ·  R to restart', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 44);
}

// --- Frame -----------------------------------------------------------------

export function drawFrame(ctx, race, cars, player, decorations, particles, dt, paused) {
  const speedRatio = Math.min(1, player.speed / 560);
  const cam = cameraFor(player, speedRatio);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = COLORS.sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, race.track, decorations);
  drawSkidMarks(ctx, cars);
  drawParticles(ctx, particles, dt);
  // Player marker: a small chevron above the player's car.
  ctx.save();
  ctx.translate(player.x, player.y - 34);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 8); ctx.lineTo(-8, -4); ctx.lineTo(8, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (const car of cars) drawCarShape(ctx, car);
  ctx.restore();
}
