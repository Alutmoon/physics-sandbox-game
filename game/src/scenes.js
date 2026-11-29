// Crashyard — demo builders and deterministic screenshot presets.
// Every preset builds a fixed scene from a seed, then steps the physics a
// fixed number of ticks, so the same URL renders the same frame every time.
import { Constraint } from './physics.js';

// A stack of crates joined by breakable mortar joints: it stands on its own
// until something smashes it, then the joints snap level by level. Every
// crate registers with the wreck challenge, so the HUD scores the demolition.
export function buildStack(world, cx, levels = 6, size = 54) {
  const all = [];
  const prev = [];
  for (let level = 0; level < levels; level++) {
    // Levels sit exactly on each other (size px spacing = box height): the
    // stack starts in contact, so nothing falls, rocks or sheds joints.
    // The taper is capped so the top pair stays 60 px apart (gap 0): a
    // wider taper overlaps the top crates and a narrower one overlaps the
    // level corners, and either sheds joints at load and lets the ball tip
    // the tower. 6 levels get v3's proven 26 px taper; 8 levels get 18.6.
    const taper = Math.min(26, 130 / Math.max(1, levels - 1));
    const y = 649 - level * size;
    const w = 190 - level * taper;
    const left = world.addBox(cx - w / 2, y, size, size, level % 2 ? '#4e9a51' : '#e07a5f');
    const right = world.addBox(cx + w / 2, y, size, size, level % 2 ? '#e07a5f' : '#4e9a51');
    world.noteChallengeBox(left);
    world.noteChallengeBox(right);
    all.push(left, right);
    world.addBeam(cx - w / 2 - 24, y - size / 2, cx + w / 2 + 24, y - size / 2, 'wood');
    // mortar: tie the two crates of this level together
    const joint = (a, b) => world.addConstraint(new Constraint(a, b, {
      stiffness: 1, breakStrain: 0.45, type: 'rod', color: '#d8c690',
    }));
    joint(left[1], right[0]);
    joint(left[2], right[3]);
    // mortar: tie this level to the one below
    if (level > 0) {
      const below = prev[level - 1];
      joint(below.left[0], left[3]);
      joint(below.left[1], left[2]);
      joint(below.right[0], right[3]);
      joint(below.right[1], right[2]);
    }
    prev.push({ left, right });
  }
  // The top box sits exactly on the top level (no drop at load: a gap of
  // a few px made it land hard and snap its own edges in the first steps).
  const top = world.addBox(cx, 649 - levels * size + size / 2 - 22, 44, 44, '#f4d35e');
  world.noteChallengeBox(top);
  all.push(top);
  return all;
}

// A wooden tower with a wrecking ball hanging from a crane rope.
// `shove` is the ball's initial sideways speed (px/step): gentle sway for a
// calm scene, a hard swing for a demolition shot.
export function buildTower(world, shove = 6, cx = 640, levels = 6, size = 54) {
  buildStack(world, cx, levels, size);
  // crane arm + wrecking ball on a long rope. The ball starts pulled back
  // just a little, so it swings into the tower's face at the bottom of a
  // small arc — a thump, not a launch over the top.
  world.addStaticBeam(cx - 240, 110, cx + 60, 110, '#8d99ae');
  const ropePts = world.addRope(cx - 80, 110, cx - 170, 455, 2.0);
  const end = ropePts[ropePts.length - 1];
  const ball = world.addBall(cx - 170, 455, 30, '#2b2d42');
  ball.invMass = 0.6; // heavy wrecking ball: it shoves crates aside on impact
  world.addConstraint(new Constraint(end, ball, { rest: 2, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#2b2d42' }));
  ball.px = ball.x - shove;
  return { ball };
}

// A rocket car: chassis beams, two wheels, a rear thruster, and a ramp.
// `scale` grows the whole vehicle (1.35 in the showcase and flight shots)
// so it reads as a vehicle at a glance, not a speck on the ramp.
export function buildCar(world, carX = 300, rampX = 820, scale = 1) {
  const mark = world.particles.length;
  const s = scale;
  // ramp: a launch wedge on the right, steep enough (28 deg) that the car
  // leaves the crest rising, not flat — so the flight shot catches it
  // airborne mid-frame instead of diving for the floor by the wall.
  // No wall at the crest: the car launches off the end and flies.
  world.addStaticBeam(rampX, 668, rampX + 240, 540, '#8d99ae');
  world.addStaticBeam(rampX + 240, 668, rampX + 360, 668, '#8d99ae');
  // chassis
  const cx = carX;
  const cy = 600;
  const fl = world.addBeam(cx - 55 * s, cy, cx + 55 * s, cy, 'metal');
  world.addBeam(cx - 30 * s, cy, cx - 10 * s, cy - 34 * s, 'metal');
  world.addBeam(cx + 30 * s, cy, cx - 10 * s, cy - 34 * s, 'metal');
  // motorised wheels, tied to the chassis ends
  const w1 = world.addWheel(cx - 42 * s, cy + 26 * s, 22 * s, 1200);
  const w2 = world.addWheel(cx + 42 * s, cy + 26 * s, 22 * s, 1200);
  world.addConstraint(new Constraint(fl.a, w1, { rest: 34 * s, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#9aa7b5' }));
  world.addConstraint(new Constraint(fl.b, w2, { rest: 34 * s, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#9aa7b5' }));
  // rear thruster pointing right, and a roof box for cargo, tied down so
  // it stays on through the launch
  const thr = world.addThruster(cx - 62 * s, cy - 4, 0);
  world.addConstraint(new Constraint(fl.a, thr.p, { rest: 14 * s, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#f0a202' }));
  const cargo = world.addBox(cx + 6 * s, cy - 52 * s, 34 * s, 30 * s, '#f4d35e');
  world.addConstraint(new Constraint(cargo[3], fl.a, { stiffness: 1, breakStrain: 1.0, type: 'rod', color: '#f4d35e' }));
  world.addConstraint(new Constraint(cargo[2], fl.b, { stiffness: 1, breakStrain: 1.0, type: 'rod', color: '#f4d35e' }));
  // a few balls to scatter on the ramp landing zone
  world.addBall(rampX + 300, 640, 14, '#e4572e');
  world.addBall(rampX + 330, 620, 14, '#4e9a51');
  // rolling start: the whole car already moves right
  for (let i = mark; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (!p.fixed) p.px = p.x - 6;
  }
  return { thr, w1, w2 };
}

// A rope bridge between two wooden towers, with balls rolling across it.
// The rope ends are pinned to the tower tops, so the deck hangs from them
// instead of dragging the towers down.
export function buildBridge(world) {
  buildStack(world, 300, 4, 46);
  buildStack(world, 980, 4, 46);
  // bridge deck: a strong rope from tower top to tower top with plank beads
  // hung from two corners each, so the planks stay level under load
  const ropePts = world.addRope(300, 465, 980, 465, 1.2);
  world.pinTo(ropePts[0], 300, 465);
  world.pinTo(ropePts[ropePts.length - 1], 980, 465);
  for (let i = 2; i < ropePts.length - 1; i += 2) {
    const p = ropePts[i];
    const plank = world.addBox(p.x, p.y + 18, 36, 12, '#c98f4e', 2.0);
    world.addConstraint(new Constraint(p, plank[0], { rest: 18, stiffness: 1, breakStrain: 1.5, type: 'rod', color: '#c98f4e' }));
    world.addConstraint(new Constraint(p, plank[1], { rest: 18, stiffness: 1, breakStrain: 1.5, type: 'rod', color: '#c98f4e' }));
  }
  // balls resting on the bridge deck, mid-crossing (dropped gently).
  // Big enough (r 18) to read as balls on the deck at a glance.
  world.addBall(430, 400, 18, '#e4572e');
  world.addBall(520, 398, 18, '#457b9d');
  world.addBall(610, 400, 18, '#f4d35e');
  world.addBall(700, 398, 18, '#7b61a8');
  world.addBall(790, 400, 18, '#e07a5f');
  // a sand dune under the middle span, and a bomb to light (long fuse
  // here, so the shot catches it armed, not already blown)
  world.sand.pour(640, 640, 64);
  world.sand.pour(300, 660, 40);
  world.sand.pour(980, 660, 40);
  const bomb = world.addBomb(640, 640);
  bomb.fuse = 300;
  return {};
}

// The showcase yard: everything at once — the big tower and its wrecking
// ball, a cannon shelling the tower, the rocket car on its ramp, the ring
// hanging over the car's flight path, balloons rising through the sky and
// sand dunes on the ground. This is the cover shot and the fresh-load scene.
// v4: parts are bigger and the yard is tighter — the tower is 7 levels of
// 60 px crates at centre-left, the car is 1.35x, the ring sits on the car's
// arc, and the dunes are smaller, so the frame reads at a glance instead
// of showing half-empty sky.
export function buildShowcase(world) {
  // v3's tower geometry (6 levels, 54 px, cx 420): it stands on its own
  // with the ball swinging (broken 3, down 0/13 at 80 steps). The 60 px
  // tower shed joints at load and tipped by step 80, so the cover showed
  // a fallen tower instead of a yard in motion.
  buildTower(world, 7, 420, 6, 54);
  // The car starts clear of the tower: at carX 520 its rear thruster and
  // back wheel sat inside the tower's base gaps and shoved the whole tower
  // over as it drove right. 640 leaves 18 px between the car's leftmost
  // part and the tower's right face (515).
  buildCar(world, 640, 880, 1.35);
  // cannon on the left bank, aimed up at the tower's mid-levels: its first
  // shell is in the air by the time the cover frame is taken
  world.addCannon(140, 620, -0.9);
  // a crate pyramid in the landing zone for the car to scatter
  world.addBox(1130, 640, 46, 46, '#e07a5f');
  world.addBox(1180, 640, 46, 46, '#4e9a51');
  world.addBox(1155, 594, 46, 46, '#f4d35e');
  // ring parked on the rocket car's flight arc, so the goal reads in the cover
  world.ring.setSpots([{ x: 1010, y: 470, r: 65 }]);
  // balloons at staggered heights, so the sky fills at different levels
  world.addBalloon(200, 560, '#e63946', 24);
  world.addBalloon(760, 380, '#457b9d', 24);
  world.addBalloon(1150, 280, '#f4d35e', 24);
  // sand dunes under the tower and the landing zone (kept low and flat:
  // v3's big dunes read as dead triangles)
  world.sand.pour(420, 650, 50);
  world.sand.pour(1150, 655, 35);
  world.sand.pour(120, 660, 28);
  // loose balls to scatter when the tower comes down
  // (kept off the cannon's side: a ball bouncing off the fixed gun used to
  // roll into the tower's base and tip the whole stack before the shot)
  world.addBall(1150, 200, 16, '#e4572e');
  world.addBall(1210, 120, 16, '#457b9d');
  world.addBox(150, 620, 46, 46, '#4e9a51');
  return {};
}

// Preset scenes for screenshots. Each returns the number of fixed steps to
// run before the frame is taken, so the render is identical every run.
export function loadShot(world, name) {
  world.clear();
  switch (name) {
    case '1-showcase': // the whole yard at once: tower, ball, car, balloons, sand
      // 45 steps, probed: tower standing (down 0/13), ball at the tower
      // face, car nose-up on the ramp threading the ring (rings 1). At 80
      // steps the car has already flown into the right wall.
      buildShowcase(world);
      return 45;
    case '2-collapse': // 8-level tower, wrecking ball swinging in, chained bombs at the base
      buildTower(world, 12, 640, 8, 60);
      world.sand.pour(950, 655, 60);
      world.sand.pour(180, 660, 45);
      world.addBalloon(240, 500, '#e63946', 24);
      world.addBalloon(1040, 380, '#457b9d', 24);
      {
        // base bomb blows at ~2.3 s; its blast chains the second bomb, so
        // the frame catches the tower mid-collapse in dust and shockwave.
        // v4: the frame is taken later (210 steps, probed down 17/17 with
        // the banner up), after the blast has shattered the base and the
        // crates have scattered — v3's 170-step frame caught the tower
        // still toppling as one rigid slab.
        const bomb = world.addBomb(600, 640);
        bomb.fuse = 140;
        const chain = world.addBomb(745, 632, true);
        chain.fuse = 999; // fixed in the base, lit by the first blast
      }
      return 210; // probed: down 17/17, banner up, crates still scattered
    case '3-flight': // rocket car airborne off the ramp, threading the ring
      buildCar(world, 280, 700, 1.35);
      world.addBalloon(200, 420, '#f4d35e', 24);
      world.addBalloon(1150, 300, '#e63946', 24);
      world.sand.pour(1150, 655, 55);
      // ring parked on the car's launch arc (probed: at step 65 the wheels
      // are at (877,534)/(990,488), thruster behind, rings 1 — the car
      // threads the ring mid-flight; at 75 it has already flown past it
      // toward the right wall)
      world.ring.setSpots([{ x: 1000, y: 460, r: 70 }]);
      return 65;
    case '4-build': // rope bridge under load, cannon shelling across it
      buildBridge(world);
      world.addBalloon(640, 300, '#7b61a8', 24);
      world.addCannon(150, 620, -0.5);
      // ring over the bridge's mid-span, a target above the crossing balls
      world.ring.setSpots([{ x: 640, y: 380, r: 55 }]);
      return 170;
    default:
      buildShowcase(world);
      return 90;
  }
}
