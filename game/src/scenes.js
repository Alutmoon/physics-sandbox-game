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
    const y = 649 - level * size;
    const w = 190 - level * 26;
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
  const top = world.addBox(cx, 649 - levels * size, 44, 44, '#f4d35e');
  world.noteChallengeBox(top);
  all.push(top);
  return all;
}

// A wooden tower with a wrecking ball hanging from a crane rope.
// `shove` is the ball's initial sideways speed (px/step): gentle sway for a
// calm scene, a hard swing for a demolition shot.
export function buildTower(world, shove = 6, cx = 640, levels = 6) {
  buildStack(world, cx, levels);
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
export function buildCar(world, carX = 300, rampX = 820) {
  const mark = world.particles.length;
  // ramp: a gentle launch wedge on the right (shallow enough to climb).
  // No wall at the crest: the car launches off the end and flies.
  world.addStaticBeam(rampX, 668, rampX + 240, 580, '#8d99ae');
  world.addStaticBeam(rampX + 240, 668, rampX + 360, 668, '#8d99ae');
  // chassis
  const cx = carX;
  const cy = 600;
  const fl = world.addBeam(cx - 55, cy, cx + 55, cy, 'metal');
  world.addBeam(cx - 30, cy, cx - 10, cy - 34, 'metal');
  world.addBeam(cx + 30, cy, cx - 10, cy - 34, 'metal');
  // motorised wheels, tied to the chassis ends
  const w1 = world.addWheel(cx - 42, cy + 26, 22, 1200);
  const w2 = world.addWheel(cx + 42, cy + 26, 22, 1200);
  world.addConstraint(new Constraint(fl.a, w1, { rest: 34, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#9aa7b5' }));
  world.addConstraint(new Constraint(fl.b, w2, { rest: 34, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#9aa7b5' }));
  // rear thruster pointing right, and a roof box for cargo, tied down so
  // it stays on through the launch
  const thr = world.addThruster(cx - 62, cy - 4, 0);
  world.addConstraint(new Constraint(fl.a, thr.p, { rest: 14, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#f0a202' }));
  const cargo = world.addBox(cx + 6, cy - 52, 34, 30, '#f4d35e');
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
    const plank = world.addBox(p.x, p.y + 18, 30, 10, '#c98f4e', 2.0);
    world.addConstraint(new Constraint(p, plank[0], { rest: 18, stiffness: 1, breakStrain: 1.5, type: 'rod', color: '#c98f4e' }));
    world.addConstraint(new Constraint(p, plank[1], { rest: 18, stiffness: 1, breakStrain: 1.5, type: 'rod', color: '#c98f4e' }));
  }
  // balls resting on the bridge deck, mid-crossing (dropped gently)
  world.addBall(430, 405, 12, '#e4572e');
  world.addBall(520, 402, 12, '#457b9d');
  world.addBall(610, 404, 12, '#f4d35e');
  world.addBall(700, 402, 12, '#7b61a8');
  world.addBall(790, 404, 12, '#e07a5f');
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
export function buildShowcase(world) {
  buildTower(world, 7, 420);
  buildCar(world, 700, 940);
  // cannon on the left bank, aimed up at the tower's mid-levels: its first
  // shell is in the air by the time the cover frame is taken
  world.addCannon(140, 620, -0.9);
  // a crate pyramid in the landing zone for the car to scatter
  world.addBox(1130, 640, 46, 46, '#e07a5f');
  world.addBox(1180, 640, 46, 46, '#4e9a51');
  world.addBox(1155, 594, 46, 46, '#f4d35e');
  // balloons at staggered heights, so the sky fills at different levels
  world.addBalloon(180, 600, '#e63946');
  world.addBalloon(700, 450, '#457b9d');
  world.addBalloon(1080, 300, '#f4d35e');
  world.addBalloon(880, 560, '#4e9a51');
  // sand dunes under the tower and the landing zone
  world.sand.pour(420, 650, 78);
  world.sand.pour(1150, 655, 55);
  world.sand.pour(120, 660, 42);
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
      buildShowcase(world);
      return 80;
    case '2-collapse': // 8-level tower, wrecking ball swinging in, chained bombs at the base
      buildTower(world, 12, 640, 8);
      world.sand.pour(950, 655, 60);
      world.sand.pour(180, 660, 45);
      world.addBalloon(240, 500, '#e63946');
      world.addBalloon(1040, 380, '#457b9d');
      {
        // base bomb blows at ~2.3 s; its blast chains the second bomb, so
        // the frame catches the tower mid-collapse in dust and shockwave
        const bomb = world.addBomb(600, 640);
        bomb.fuse = 140;
        const chain = world.addBomb(745, 632, true);
        chain.fuse = 999; // fixed in the base, lit by the first blast
      }
      return 170;
    case '3-flight': // rocket car airborne off the ramp, threading the ring
      buildCar(world);
      world.addBalloon(200, 420, '#f4d35e');
      world.addBalloon(1150, 300, '#e63946');
      world.sand.pour(1150, 655, 55);
      // ring parked on the car's launch arc (probed: wheels pass 1081,508
      // and 1185,545 at step 80, thruster at 1058,533)
      world.ring.setSpots([{ x: 1120, y: 525, r: 65 }]);
      return 80;
    case '4-build': // rope bridge under load, cannon shelling across it
      buildBridge(world);
      world.addBalloon(640, 300, '#7b61a8');
      world.addCannon(150, 620, -0.5);
      return 150;
    default:
      buildShowcase(world);
      return 90;
  }
}
