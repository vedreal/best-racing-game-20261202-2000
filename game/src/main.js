// Sunset Grand Prix: a complete top-down racing game. Crimson Coast
// Circuit, 3 laps, 4 cars, countdown start, lap times, positions, a
// minimap, AI rivals that stay close, drifting, and a results table.
// Plays offline in a desktop browser from these static files.

import { VIEW_WIDTH, VIEW_HEIGHT, CARS, RACE } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, placeOnGrid, stepCar, aiDrive, assignAiOffsets } from './car.js';
import { makeRace, startRace, stepRace, playerCar } from './race.js';
import { makeInput, readDrive, takeClick, takePress, clearClicks, clearPresses, keyDown } from './input.js';
import { makeAudio, unlockAudio, updateEngineSound, playCountdownBeep, playLapChime, playFinishFanfare } from './audio.js';
import {
  makeDecorations, makeParticles, spawnDust,
  drawFrame, drawHud, drawCountdown, drawTitle, drawResults, drawPaused,
} from './render.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const track = buildTrack();
const decorations = makeDecorations(track);
const race = makeRace(track);
const input = makeInput(canvas);
const audio = makeAudio();
const particles = makeParticles();

const game = {
  track, race, input, audio, particles,
  selectedCar: 0,
  cars: [],
  paused: false,
  autopilot: false,
  ui: null, // buttons drawn last frame, for click handling
  lastCountdownStep: 3,
  lastPlayerLap: 1,
  playerFinished: false,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCars() {
  const order = [game.selectedCar, ...CARS.map((_, i) => i).filter((i) => i !== game.selectedCar)];
  const cars = order.map((specIndex, i) => makeCar(CARS[specIndex], i));
  const rng = mulberry32(20261202);
  cars.forEach((car, i) => placeOnGrid(car, track, i));
  assignAiOffsets(cars, rng);
  return cars;
}

game.beginRace = function beginRace() {
  game.cars = buildCars();
  game.paused = false;
  game.lastCountdownStep = 3;
  game.lastPlayerLap = 1;
  game.playerFinished = false;
  startRace(race, game.cars);
};

game.resetToTitle = function resetToTitle() {
  game.cars = buildCars();
  race.cars = game.cars;
  game.paused = false;
  race.state = 'title';
  race.stateMs = 0;
  race.raceMs = 0;
};

// --- Simulation ------------------------------------------------------------

function drivePlayer(dt) {
  if (game.autopilot) {
    const player = playerCar(race);
    return aiDrive(player, track, dt, race.raceMs, player.progress);
  }
  return readDrive(input);
}

function stepGame(dt) {
  if (race.state === 'title') return;
  // Countdown beeps, lap chimes and the finish fanfare.
  if (race.countdownStep !== game.lastCountdownStep && race.state === 'countdown') {
    game.lastCountdownStep = race.countdownStep;
    playCountdownBeep(audio, race.countdownStep === 0);
  }
  const player = playerCar(race);
  const playerDrive = race.state === 'racing' ? drivePlayer(dt) : { throttle: 0, brake: 0, steer: 0, handbrake: false };
  for (const car of game.cars) {
    const drive = car.index === 0 ? playerDrive : aiDrive(car, track, dt, race.raceMs, player.progress);
    stepCar(car, track, dt, drive);
    if (car.offTrack && car.speed > 120 && Math.random() < 0.5) {
      spawnDust(particles, car.x, car.y, '#c9b489', 1);
    }
    if (car.drifting && Math.random() < 0.7) {
      spawnDust(particles, car.x, car.y, '#e8e8e8', 1);
    }
  }
  const prevLap = player.lap;
  const prevFinished = player.finished;
  stepRace(race, dt);
  if (race.state === 'racing' && player.lap > prevLap && !player.finished) playLapChime(audio);
  if (player.finished && !prevFinished) playFinishFanfare(audio);
  if (race.state === 'racing' && race.countdownStep === 0 && game.lastCountdownStep !== 0) {
    playCountdownBeep(audio, true);
    game.lastCountdownStep = 0;
  }
  updateEngineSound(audio, Math.min(1, player.speed / 560), player.drifting, player.offTrack, input.muted);
}

// --- Menus -----------------------------------------------------------------

function handleMenus() {
  if (race.state === 'title' && game.ui) {
    for (const card of game.ui.cards || []) {
      if (takeClick(input, card.x, card.y, card.w, card.h)) {
        game.selectedCar = card.index;
        game.cars = buildCars();
      }
    }
    if (takeClick(input, game.ui.startButton.x, game.ui.startButton.y, game.ui.startButton.w, game.ui.startButton.h)) {
      unlockAudio(audio);
      game.beginRace();
    }
    if (takePress(input, 'Enter')) {
      unlockAudio(audio);
      game.beginRace();
    }
    if (takePress(input, 'ArrowLeft')) {
      game.selectedCar = (game.selectedCar + CARS.length - 1) % CARS.length;
      game.cars = buildCars();
    }
    if (takePress(input, 'ArrowRight')) {
      game.selectedCar = (game.selectedCar + 1) % CARS.length;
      game.cars = buildCars();
    }
  }
  if (race.state === 'finished' && game.ui && game.ui.againButton) {
    if (takeClick(input, game.ui.againButton.x, game.ui.againButton.y, game.ui.againButton.w, game.ui.againButton.h)) {
      game.beginRace();
    }
    if (takePress(input, 'Enter')) {
      game.beginRace();
    }
  }
  if (takePress(input, 'r', 'R')) {
    if (race.state === 'racing' || race.state === 'finished' || race.state === 'countdown' || game.paused) {
      game.beginRace();
    }
  }
  if (takePress(input, 'p', 'P')) {
    if (race.state === 'racing' || race.state === 'countdown') {
      game.paused = !game.paused;
    }
  }
  if (keyDown(input, ' ')) unlockAudio(audio);
  clearClicks(input);
  clearPresses(input);
}

// --- Frame -----------------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleMenus();
  if (!game.paused) stepGame(dt);
  const player = game.cars.length > 0 ? playerCar(race) : game.cars[0];
  drawFrame(ctx, race, game.cars, player || { x: 0, y: 0, speed: 0 }, decorations, particles, dt, game.paused);
  game.ui = null;
  if (race.state === 'countdown' || race.state === 'racing') {
    drawHud(ctx, race, game.cars, player);
    if (race.state === 'countdown') drawCountdown(ctx, race);
  }
  if (race.state === 'finished') {
    drawHud(ctx, race, game.cars, player);
    game.ui = drawResults(ctx, race, input);
  }
  if (race.state === 'title') {
    game.ui = drawTitle(ctx, input, game.selectedCar, 'CRIMSON COAST CIRCUIT');
  }
  if (game.paused) drawPaused(ctx);
  if (!game.shotDone) requestAnimationFrame(frame);
}

// --- Boot ------------------------------------------------------------------

game.resetToTitle();
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const plan = setupShot(game, shot);
  // Fast-forward the live simulation in fixed steps, then render one
  // frame and stop: the screenshot is a real render of the running game.
  const step = 1 / 60;
  let simSeconds = 0;
  const maxSim = plan.untilFinish ? 300 : plan.fastForwardSeconds;
  while (simSeconds < maxSim) {
    if (plan.untilFinish && race.state === 'finished') break;
    stepGame(step);
    simSeconds += step;
  }
  game.shotDone = true;
  frame(performance.now());
  window.__shotReady = true;
  document.title = `Sunset Grand Prix — shot ${shot}`;
} else {
  requestAnimationFrame(frame);
}
