// Crashyard — demo builders and deterministic screenshot presets.
// Every preset builds a fixed scene from a seed, then steps the physics a
// fixed number of ticks, so the same URL renders the same frame every time.
import { Constraint } from './physics.js';

// A stack of crates joined by breakable mortar joints: it stands on its own
// until something smashes it, then the joints snap level by level.
export function buildStack(world, cx) {
  const levels = [];
  for (let level = 0; level < 4; level++) {
    // Levels sit exactly on each other (46 px spacing = box height): the
    // stack starts in contact, so nothing falls, rocks or sheds joints.
    const y = 649 - level * 46;
    const w = 150 - level * 22;
    const left = world.addBox(cx - w / 2, y, 46, 46, level % 2 ? '#4e9a51' : '#e07a5f');
    const right = world.addBox(cx + w / 2, y, 46, 46, level % 2 ? '#e07a5f' : '#4e9a51');
    world.addBeam(cx - w / 2 - 20, y - 26, cx + w / 2 + 20, y - 26, 'wood');
    // mortar: tie the two crates of this level together
    const joint = (a, b) => world.addConstraint(new Constraint(a, b, {
      stiffness: 1, breakStrain: 0.45, type: 'rod', color: '#d8c690',
    }));
    joint(left[1], right[0]);
    joint(left[2], right[3]);
    // mortar: tie this level to the one below
    if (level > 0) {
      const below = levels[level - 1];
      joint(below.left[0], left[3]);
      joint(below.left[1], left[2]);
      joint(below.right[0], right[3]);
      joint(below.right[1], right[2]);
    }
    levels.push({ left, right });
  }
  world.addBox(cx, 649 - 4 * 46, 40, 40, '#f4d35e');
  return levels;
}

// A wooden tower with a wrecking ball hanging from a crane rope.
// `shove` is the ball's initial sideways speed (px/step): gentle sway for a
// calm scene, a hard swing for a demolition shot.
export function buildTower(world, shove = 6) {
  buildStack(world, 660);
  // crane arm + wrecking ball on a long rope. The ball starts pulled back
  // just a little, so it swings into the tower's face at the bottom of a
  // small arc — a thump, not a launch over the top.
  world.addStaticBeam(400, 120, 700, 120, '#8d99ae');
  const ropePts = world.addRope(560, 120, 470, 455, 2.0);
  const end = ropePts[ropePts.length - 1];
  const ball = world.addBall(470, 455, 30, '#2b2d42');
  ball.invMass = 0.6; // heavy wrecking ball: it shoves crates aside on impact
  world.addConstraint(new Constraint(end, ball, { rest: 2, stiffness: 1, breakStrain: Infinity, type: 'rod', color: '#2b2d42' }));
  ball.px = ball.x - shove;
  return { ball };
}

// A rocket car: chassis beams, two wheels, a rear thruster, and a ramp.
export function buildCar(world) {
  const mark = world.particles.length;
  // ramp: a gentle launch wedge on the right (shallow enough to climb)
  world.addStaticBeam(820, 668, 1060, 580, '#8d99ae');
  world.addStaticBeam(1060, 580, 1060, 668, '#8d99ae');
  world.addStaticBeam(1060, 668, 1180, 668, '#8d99ae');
  // chassis
  const cx = 300;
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
  world.addBall(1120, 640, 14, '#e4572e');
  world.addBall(1150, 620, 14, '#4e9a51');
  // rolling start: the whole car already moves right
  for (let i = mark; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (!p.fixed) p.px = p.x - 6;
  }
  return { thr, w1, w2 };
}

// A rope bridge between two wooden towers, with balls rolling across it.
export function buildBridge(world) {
  buildStack(world, 300);
  buildStack(world, 980);
  // bridge deck: a strong rope from tower to tower with plank beads hung
  // from two corners each, so the planks stay level under load
  const ropePts = world.addRope(300, 430, 980, 430, 1.2);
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
  // a bomb under the middle span for the player to light (long fuse here,
  // so the shot catches it armed, not already blown)
  const bomb = world.addBomb(640, 640);
  bomb.fuse = 300;
  return {};
}

// Preset scenes for screenshots. Each returns the number of fixed steps to
// run before the frame is taken, so the render is identical every run.
export function loadShot(world, name) {
  world.clear();
  switch (name) {
    case '1-start': // tower standing, ball swaying, parts in motion
      buildTower(world, 6);
      world.addBall(180, 200, 16, '#e4572e');
      world.addBall(240, 120, 16, '#457b9d');
      world.addBox(150, 620, 46, 46, '#4e9a51');
      return 90;
    case '2-collapse': // wrecking ball swinging in, bomb blowing the base
      buildTower(world, 10);
      {
        const bomb = world.addBomb(600, 640);
        bomb.fuse = 120; // blows at ~2 s, the tower comes down after
      }
      return 150;
    case '3-flight': // rocket car airborne off the ramp, thruster burning
      buildCar(world);
      return 65;
    case '4-build': // rope bridge under load, bomb going off below
      buildBridge(world);
      return 120;
    default:
      buildTower(world, 6);
      return 60;
  }
}
