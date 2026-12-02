// Race: the state machine and the timing book. States: title, countdown,
// racing, finished. Laps count only after the car has passed the halfway
// checkpoint, so cutting the start line backwards never banks a lap.

import { RACE } from './config.js';
import { trackProgress } from './track.js';

export function makeRace(track) {
  return {
    track,
    state: 'title', // title | countdown | racing | finished
    stateMs: 0,
    raceMs: 0,
    countdownStep: 3,
    cars: [],
    playerIndex: 0,
    message: '',
    messageMs: 0,
    finalLapAnnounced: false,
    results: [],
  };
}

export function startRace(race, cars) {
  race.cars = cars;
  race.state = 'countdown';
  race.stateMs = 0;
  race.raceMs = 0;
  race.countdownStep = 3;
  race.finalLapAnnounced = false;
  race.results = [];
  for (const car of cars) {
    car.lap = 1;
    car.passedHalf = false;
    car.lastLapMs = null;
    car.bestLapMs = null;
    car.totalMs = 0;
    car.finished = false;
    car.finishMs = null;
    car.lapStartTime = 0;
  }
}

export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function showMessage(race, text, ms) {
  race.message = text;
  race.messageMs = ms;
}

// Advance the race clock and the lap bookkeeping for every car.
export function stepRace(race, dt) {
  const dtMs = dt * 1000;
  race.stateMs += dtMs;
  if (race.state === 'countdown') {
    const step = RACE.countdownSeconds - Math.floor(race.stateMs / 1000);
    race.countdownStep = Math.max(0, step);
    if (race.stateMs >= RACE.countdownSeconds * 1000) {
      race.state = 'racing';
      race.stateMs = 0;
      showMessage(race, 'GO!', 900);
    }
    return;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return;
  race.raceMs += dtMs;
  if (race.messageMs > 0) race.messageMs -= dtMs;

  for (const car of race.cars) {
    if (car.finished) continue;
    // Progress wraps at the start line; a lap only counts once the car
    // has crossed halfway going forward (prevU -> u through 0.5), and
    // only while it is still racing. Cars start at u ~ 0.99, so the
    // first crossing of the line is the start, never a lap.
    const u = car.sample / race.track.samples;
    const prevU = car.prevU;
    if (prevU < 0.5 && u >= 0.5) car.passedHalf = true;
    if (prevU > 0.9 && u < 0.1 && car.passedHalf && race.state === 'racing') {
      car.passedHalf = false;
      const lapMs = race.raceMs - car.lapStartTime;
      car.lastLapMs = lapMs;
      if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lap += 1;
      car.lapStartTime = race.raceMs;
      if (car.lap > RACE.laps) {
        car.finished = true;
        car.finishMs = race.raceMs;
        car.totalMs = race.raceMs;
        race.results.push(car);
        if (car.index === race.playerIndex) showMessage(race, 'FINISH!', 2500);
      } else if (car.index === race.playerIndex) {
        if (car.lap === RACE.laps) {
          showMessage(race, 'FINAL LAP', 2000);
          race.finalLapAnnounced = true;
        } else {
          showMessage(race, `LAP ${car.lap}`, 1200);
        }
      }
    }
    car.progress = trackProgress(race.track, car.sample, Math.min(car.lap, RACE.laps) - 1);
    if (car.finished) car.progress += race.track.length * 100;
    car.prevU = u;
  }

  // Positions by progress, finished cars first in finish order.
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => { car.position = i + 1; });

  // The race ends when every car has finished, or 20 seconds after the
  // player finishes (the field is then placed by progress).
  if (race.state === 'racing') {
    const player = race.cars[race.playerIndex];
    const allDone = race.cars.every((c) => c.finished);
    const playerDoneLongAgo = player.finished && race.raceMs - player.finishMs > 20000;
    if (allDone || playerDoneLongAgo) {
      for (const car of race.cars) {
        if (!car.finished) {
          car.finished = true;
          car.finishMs = race.raceMs;
          car.totalMs = race.raceMs;
          race.results.push(car);
        }
      }
      race.results.sort((a, b) => a.finishMs - b.finishMs);
      race.state = 'finished';
      race.stateMs = 0;
    }
  }
}

export function playerCar(race) {
  return race.cars[race.playerIndex];
}
