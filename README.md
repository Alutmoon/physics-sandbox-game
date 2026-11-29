# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alutmoon/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alutmoon/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Crashyard — an original 2D physics sandbox game that plays offline in a desktop browser from its own static files. Build structures from wood beams, steel beams, ropes, crates, wheels, balls, thrusters and bombs — then watch gravity, wind and your own wrecking ball take them apart.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html` directly.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards

# Crashyard — Physics Sandbox

An original 2D physics sandbox game that plays offline in a desktop browser
from its own static files. Build structures from wood beams, steel beams,
ropes, crates, wheels, balls, thrusters and bombs — then watch gravity, wind
and your own wrecking ball take them apart.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). Keyboard and mouse:

- **1–0 / E** — pick a tool: Wood Beam, Metal Beam, Rope, Ball, Crate,
  Wheel, Thruster, Bomb, Grab, Pin, Erase
- **Drag** — place beams and ropes; **click** — spawn parts
- **Space** — pause · **S** — step one frame · **C** — clear
- **D** — tower + wrecking ball demo · **V** — rocket car + ramp ·
  **B** — rope bridge demo
- Gravity, wind and speed sliders on the right panel

## Engine

Original verlet physics written for this game (`game/src/physics.js`):
particles, distance constraints, breakable beams and ropes, circle
collision, thrusters and radial bomb blasts. No library, no network
requests, no assets — every pixel is drawn in code, sounds are synthesized
with WebAudio.

## Screenshots

Four staged renders of the game's own code (`shots.json` lists the
`?shot=` preset behind each one):

1. `1-start.jpg` — the yard in motion: tower, rocket car, scattered parts
2. `2-collapse.jpg` — the wrecking ball smashing the tower
3. `3-flight.jpg` — the rocket car airborne off the ramp
4. `4-build.jpg` — the rope bridge under load, bomb waiting below

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
