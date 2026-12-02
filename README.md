# Sunset Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/vedreal/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/vedreal/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game for the make.fun Best Racing Game bounty. It plays offline in a desktop browser from static files, no network request, no library.

## The game

**Sunset Grand Prix** on the **Crimson Coast Circuit**: a hand-drawn closed loop with a long start straight, a hairpin, sweepers, an S-curve and a final kink. Three laps, four cars, first past the line wins.

- **Pick your car**: COMET, BOLT, NOVA or VEX. Same chassis, different paint, nose shape and tuning, so each one drives a little differently.
- **Real race feel**: countdown start, acceleration and braking, steering that tightens with speed, handbrake drifting with skid marks and smoke, off-track slowdown on the grass, and a soft barrier that stops corner-cutting.
- **A field that stays close**: three AI rivals follow the racing line, brake for corners, and rubber-band so the fight lasts all three laps.
- **Full race bookkeeping**: lap counter, live position, speedometer in km/h, last and best lap times, race clock, minimap with every car, final-lap call, and a results table with total times.
- **Sound, synthesised live**: engine hum that follows speed, skid noise, countdown beeps, lap chimes and a finish fanfare. No sound files. Mute with M.
- **Play-tested in desktop Chrome**; screenshots are real renders of the game.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Steer, accelerate, brake |
| Space | Handbrake (drift) |
| Enter | Start race / race again |
| R | Restart the race |
| P | Pause |
| M | Mute |
| Mouse | Pick a car, click START RACE |

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.mjs
# then open http://localhost:8080
```

Screenshot states for the maker (`?shot=title|grid|race|finish`) fast-forward the live simulation with an autopilot and render one frame.

## Layout

- `game/index.html` — the page, a full-screen canvas
- `game/src/main.js` — boot, game loop, menus
- `game/src/config.js` — tuning constants and the four cars
- `game/src/track.js` — the circuit spline, centreline and lap maths
- `game/src/car.js` — car physics and the AI drivers
- `game/src/race.js` — race states, laps, timing, positions, results
- `game/src/render.js` — camera, track, cars, particles, HUD, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine, skid and cues
- `game/src/shots.js` — deterministic screenshot states
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## License

MIT. See [LICENSE](LICENSE).
