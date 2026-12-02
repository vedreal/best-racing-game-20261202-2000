// Screenshot states: deterministic setups the maker uses to photograph
// the game (?shot=title|grid|race|finish). Each one is the real game in a
// real state, driven by the same step functions as live play: the race and
// finish shots fast-forward the live simulation with the autopilot driving
// the player's car, then render one frame.

export const SHOT_NAMES = ['title', 'grid', 'race', 'finish'];

// Returns { fastForwardSeconds, untilFinish } for the main loop to run.
export function setupShot(game, shot) {
  if (shot === 'title') {
    game.resetToTitle();
    return { fastForwardSeconds: 0, untilFinish: false };
  }
  if (shot === 'grid') {
    game.beginRace();
    game.race.stateMs = 400; // countdown showing "3" with the grid behind it
    return { fastForwardSeconds: 0, untilFinish: false };
  }
  if (shot === 'race') {
    game.beginRace();
    game.autopilot = true;
    // The autopilot drives the player's car a touch quicker than the
    // slowest rival, so the shot shows a mid-field fight, not last place.
    game.cars[0].skill = 0.97;
    // Skip the countdown and run ~26 seconds of racing: lap 2, mid-field,
    // the player at speed in a corner with skid marks behind it.
    game.race.state = 'racing';
    game.race.stateMs = 0;
    return { fastForwardSeconds: 26, untilFinish: false };
  }
  // finish: run the whole race with the autopilot until the results show.
  game.beginRace();
  game.autopilot = true;
  game.cars[0].skill = 0.97;
  game.race.state = 'racing';
  game.race.stateMs = 0;
  return { fastForwardSeconds: 0, untilFinish: true };
}
