# physics-sandbox-game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alutmoon/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Alutmoon/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Crashyard — an original 2D physics sandbox game that plays offline in a desktop browser from its own static files. Build structures from wood beams, steel beams, ropes, springs, crates, wheels, balls, balloons, thrusters, cannons and bombs, pour falling sand that piles into dunes — then watch gravity, wind and your own wrecking ball take them apart. Knock every tower crate down to beat the wreck challenge, and fly a ball through the ring to score.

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

- **1–0 / E** — pick a tool: Wood Beam, Metal Beam, Rope, Spring, Ball,
  Crate, Wheel, Balloon, Thruster, Bomb, Cannon, Sand, Grab, Pin, Erase
- **Drag** — place beams, ropes and springs, pour sand; **click** — spawn parts
- **Space** — pause · **S** — step one frame · **C** — clear
- **N** — showcase yard · **D** — tower + wrecking ball demo ·
  **V** — rocket car + ramp · **B** — rope bridge demo
- Gravity, wind and speed sliders on the right panel

## Engine

Original verlet physics written for this game (`game/src/physics.js`):
particles, distance constraints, breakable beams and ropes, elastic
springs, buoyant balloons, circle collision, thrusters, fixed cannons
that fire balls on a timer, and radial bomb blasts that chain nearby
bombs, kick up dust and shatter joints. Falling sand is a cellular
automaton (`game/src/sand.js`) that pours, piles and slides, resting on
the floor, on beams and on parts; the wreck challenge (`game/src/goals.js`)
scores how many tower crates you knock down, and the ring challenge
scores every ball or wheel that flies through the gold ring. No library,
no network requests, no assets — every pixel is drawn in code, sounds
are synthesized with WebAudio.

## Screenshots

Four staged renders of the game's own code (`shots.json` lists the
`?shot=` preset behind each one):

1. `1-showcase.jpg` — the whole yard at once: tower standing with the
   wrecking ball at its face, cannon shelling it, rocket car nose-up on
   the ramp threading the ring, balloons, sand dunes
2. `2-collapse.jpg` — the 8-level tower shattered by chained bombs at its
   base, crates scattered, "TOWER DOWN!" banner up (down 17/17, booms 2)
3. `3-flight.jpg` — the rocket car airborne off the ramp, threading the
   ring (rings 1), flame trail behind it
4. `4-build.jpg` — the rope bridge under load, five balls crossing its
   deck, cannon shelling across it, ring over the mid-span

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
