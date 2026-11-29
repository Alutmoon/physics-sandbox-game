// Crashyard — a small original 2D physics engine: verlet particles, distance
// constraints, circle collision, breakable beams/ropes, thrusters and bombs.
// Written for this game; no physics library is used.
import { Sand } from './sand.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const FLOOR_Y = 672;
export const GRAVITY = 980; // px / s^2 at gravity scale 1

let nextId = 1;

export class Particle {
  constructor(x, y, { r = 4, fixed = false, invMass = 1, kind = 'point', color = '#888' } = {}) {
    this.id = nextId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = r;
    this.fixed = fixed;
    this.invMass = fixed ? 0 : invMass;
    this.kind = kind; // point | ball | wheel | box | thruster | bomb | anchor
    this.color = color;
    this.dead = false;
    this.angle = 0; // visual spin for wheels/balls
    this.spin = 0;
  }
}

export class Constraint {
  constructor(a, b, { rest = null, stiffness = 1, breakStrain = Infinity, type = 'beam', color = '#c98f4e' } = {}) {
    this.id = nextId++;
    this.a = a;
    this.b = b;
    this.rest = rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = stiffness;
    this.breakStrain = breakStrain;
    this.type = type; // beam | rope | rod | pin
    this.color = color;
    this.dead = false;
    this.strain = 0;
  }
}

export class World {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.boxes = []; // { pts: [p0..p3], color } — filled quads
    this.flames = []; // visual thruster/explosion particles, no physics
    this.sparks = [];
    this.shockwaves = [];
    this.dust = []; // impact dust puffs, no physics
    this.cannons = []; // { p, angle, timer } — fixed guns that fire balls
    this.gravityScale = 1;
    this.wind = 0; // px/s^2 horizontal
    this.broken = 0; // constraints snapped so far
    this.explosions = 0;
    this.time = 0;
    this.bombs = []; // { p, fuse }
    this.thrusters = []; // { p, angle, on }
    this.sand = new Sand();
    this.challenge = null; // WreckChallenge, wired by the game (goals.js)
    this.ring = null; // RingChallenge, wired by the game (goals.js)
    this._occ = new Uint8Array(80 * 45); // coarse occupancy grid, 16 px cells
  }

  // The demo scenes call this for every tower crate: it feeds the wreck
  // challenge, so the HUD can score how much of the tower is down.
  noteChallengeBox(pts) {
    if (this.challenge) this.challenge.register(pts);
  }

  clear() {
    this.particles = [];
    this.constraints = [];
    this.boxes = [];
    this.flames = [];
    this.sparks = [];
    this.shockwaves = [];
    this.dust = [];
    this.cannons = [];
    this.bombs = [];
    this.thrusters = [];
    this.sand.clear();
    this.broken = 0;
    this.explosions = 0;
    this.time = 0;
    if (this.challenge) this.challenge.reset();
    if (this.ring) this.ring.reset();
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  // --- builders -----------------------------------------------------------
  addBeam(x1, y1, x2, y2, material = 'wood') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 24) return null;
    const mats = {
      metal: { color: '#9aa7b5', breakStrain: 0.9, stiffness: 1, type: 'beam' },
      spring: { color: '#7b61a8', breakStrain: 2.2, stiffness: 0.25, type: 'spring' },
      wood: { color: '#c98f4e', breakStrain: 0.32, stiffness: 0.9, type: 'beam' },
    };
    const mat = mats[material] || mats.wood;
    const a = this.addParticle(new Particle(x1, y1, { r: 5, kind: 'point', color: mat.color }));
    const b = this.addParticle(new Particle(x2, y2, { r: 5, kind: 'point', color: mat.color }));
    this.addConstraint(new Constraint(a, b, { ...mat }));
    return { a, b };
  }

  addStaticBeam(x1, y1, x2, y2, color = '#8d99ae') {
    // A beam whose ends are pinned in place: ramps, platforms, crane arms.
    const a = this.addParticle(new Particle(x1, y1, { r: 5, fixed: true, kind: 'anchor', color }));
    const b = this.addParticle(new Particle(x2, y2, { r: 5, fixed: true, kind: 'anchor', color }));
    this.addConstraint(new Constraint(a, b, { stiffness: 1, breakStrain: Infinity, type: 'beam', color }));
    return { a, b };
  }

  addRope(x1, y1, x2, y2, breakStrain = 0.55) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const segs = Math.max(2, Math.round(len / 26));
    let prev = this.addParticle(new Particle(x1, y1, { r: 3, kind: 'point', color: '#d8c690' }));
    const pts = [prev];
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const p = this.addParticle(new Particle(
        x1 + (x2 - x1) * t, y1 + (y2 - y1) * t,
        { r: 3, kind: 'point', color: '#d8c690' },
      ));
      this.addConstraint(new Constraint(prev, p, {
        rest: len / segs, stiffness: 1, breakStrain, type: 'rope', color: '#d8c690',
      }));
      prev = p;
      pts.push(p);
    }
    return pts;
  }

  addBall(x, y, r = 16, color = '#e4572e') {
    return this.addParticle(new Particle(x, y, { r, kind: 'ball', color, invMass: 1 }));
  }

  // A balloon floats: lighter than air, it rises and bobs on a slow sway
  // driven by world time, so its path is deterministic for a preset scene.
  // `r` grows the envelope (24 in the v4 showcase and flight shots) so it
  // reads in the sky at a glance.
  addBalloon(x, y, color = '#e63946', r = 18) {
    const p = this.addParticle(new Particle(x, y, { r, kind: 'balloon', color, invMass: 0.5 }));
    return p;
  }

  addBox(x, y, w = 46, h = 46, color = '#4e9a51', breakStrain = 0.5) {
    const hw = w / 2;
    const hh = h / 2;
    const pts = [
      this.addParticle(new Particle(x - hw, y - hh, { r: 7, kind: 'point', color })),
      this.addParticle(new Particle(x + hw, y - hh, { r: 7, kind: 'point', color })),
      this.addParticle(new Particle(x + hw, y + hh, { r: 7, kind: 'point', color })),
      this.addParticle(new Particle(x - hw, y + hh, { r: 7, kind: 'point', color })),
    ];
    const edge = (a, b, rest) => this.addConstraint(new Constraint(a, b, {
      rest, stiffness: 1, breakStrain, type: 'rod', color,
    }));
    edge(pts[0], pts[1], w);
    edge(pts[1], pts[2], h);
    edge(pts[2], pts[3], w);
    edge(pts[3], pts[0], h);
    edge(pts[0], pts[2], Math.hypot(w, h));
    edge(pts[1], pts[3], Math.hypot(w, h));
    // A solid core: without it a fast ball slips between the corner
    // particles and passes through the hollow frame. The core blocks the
    // middle, so impacts shove the whole crate.
    const core = this.addParticle(new Particle(x, y, {
      r: Math.min(w, h) * 0.35, kind: 'core', color, invMass: 0.8,
    }));
    for (const p of pts) {
      this.addConstraint(new Constraint(core, p, {
        stiffness: 1, breakStrain, type: 'rod', color,
      }));
    }
    this.boxes.push({ pts, color });
    return pts;
  }

  addWheel(x, y, r = 22, drive = 0) {
    const p = this.addParticle(new Particle(x, y, { r, kind: 'wheel', color: '#2b2d42', invMass: 0.8 }));
    p.drive = drive; // px/s^2 forward push, for motorised wheels
    return p;
  }

  addThruster(x, y, angle = -Math.PI / 2) {
    const p = this.addParticle(new Particle(x, y, { r: 12, kind: 'thruster', color: '#f0a202', invMass: 0.7 }));
    const t = { p, angle, on: true };
    this.thrusters.push(t);
    return t;
  }

  // `fixed` wedges the bomb in place (a bomb tucked into a tower base):
  // it cannot be knocked away before its fuse — or a chain blast — fires it.
  addBomb(x, y, fixed = false) {
    const p = this.addParticle(new Particle(x, y, { r: 14, fixed, kind: 'bomb', color: '#22223b', invMass: 0.9 }));
    const b = { p, fuse: 90 }; // 1.5 s at 60 Hz
    this.bombs.push(b);
    return b;
  }

  // A fixed gun that fires a ball every 2.5 s along `angle` (radians, 0 is
  // right, negative is up). The first shot comes after ~1 s, so a demo
  // scene shows the gun loaded and the shell just leaving the barrel.
  addCannon(x, y, angle = -0.6) {
    const p = this.addParticle(new Particle(x, y, { r: 14, fixed: true, kind: 'cannon', color: '#2b2d42' }));
    p.angle = angle;
    this.cannons.push({ p, angle, timer: 70 });
    return p;
  }

  fireCannon(c) {
    const a = c.angle;
    const mx = c.p.x + Math.cos(a) * 38;
    const my = c.p.y + Math.sin(a) * 38;
    const sp = 5.2; // px per substep (~620 px/s): a real shell, not a lob
    const b = this.addBall(mx, my, 13, '#e4572e');
    b.px = mx - Math.cos(a) * sp;
    b.py = my - Math.sin(a) * sp;
    this.spawnSparks(mx, my, '#ffb703', 10);
  }

  addAnchor(x, y) {
    return this.addParticle(new Particle(x, y, { r: 5, fixed: true, kind: 'anchor', color: '#8d99ae' }));
  }

  pinTo(p, x, y) {
    const anchor = this.addAnchor(x, y);
    this.addConstraint(new Constraint(anchor, p, { stiffness: 1, breakStrain: Infinity, type: 'pin', color: '#8d99ae' }));
    return anchor;
  }

  // --- simulation ---------------------------------------------------------
  // Two substeps per frame: fast bodies (the wrecking ball) move half as
  // far per solve, so they push crates aside instead of tunnelling past
  // their corner particles.
  step(dt = 1 / 60) {
    const h = dt / 2;
    this._substep(h);
    this._substep(h);
    // sand settles once per frame, resting on the floor, on static beams
    // and on the verlet parts (via the coarse occupancy grid).
    this._buildOccupancy();
    this.sand.step(this._occ, 80, 16);
    if (this.challenge) this.challenge.update();
    if (this.ring) this.ring.update(this);
    // bombs tick once per frame
    for (const b of this.bombs) {
      if (b.p.dead) continue;
      b.fuse -= 1;
      if (b.fuse <= 0) this.explode(b.p.x, b.p.y);
    }
    // cannons fire on their own timer
    for (const c of this.cannons) {
      if (c.p.dead) continue;
      c.timer -= 1;
      if (c.timer <= 0) {
        c.timer = 150; // 2.5 s between shots
        this.fireCannon(c);
      }
    }
    // sweep dead
    if (this.constraints.some((c) => c.dead)) this.constraints = this.constraints.filter((c) => !c.dead);
    if (this.particles.some((p) => p.dead)) this.particles = this.particles.filter((p) => !p.dead);
    this.thrusters = this.thrusters.filter((t) => !t.p.dead);
    this.bombs = this.bombs.filter((b) => !b.p.dead);
    // visuals decay
    for (const f of this.flames) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.life -= dt;
    }
    this.flames = this.flames.filter((f) => f.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 500 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const w of this.shockwaves) w.life -= dt * 1.4;
    this.shockwaves = this.shockwaves.filter((w) => w.life > 0);
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy -= 26 * dt; // dust puffs drift up and thin out
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    this.time += dt;
  }

  // Mark the 16 px cells that hold a verlet part or a static beam, so the
  // sand automaton can rest grains on them. Rebuilt every step; cheap.
  _buildOccupancy() {
    const occ = this._occ;
    occ.fill(0);
    const mark = (x, y) => {
      const cx = Math.floor(x / 16);
      const cy = Math.floor(y / 16);
      if (cx >= 0 && cy >= 0 && cx < 80 && cy < 45) occ[cy * 80 + cx] = 1;
    };
    for (const p of this.particles) {
      if (p.dead) continue;
      mark(p.x, p.y);
      if (p.r > 10) {
        mark(p.x - p.r, p.y);
        mark(p.x + p.r, p.y);
        mark(p.x, p.y - p.r);
        mark(p.x, p.y + p.r);
      }
    }
    for (const c of this.constraints) {
      if (c.dead || c.type !== 'beam' || !c.a.fixed || !c.b.fixed) continue;
      const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
      const n = Math.max(1, Math.ceil(len / 8));
      for (let i = 0; i <= n; i++) {
        mark(c.a.x + ((c.b.x - c.a.x) * i) / n, c.a.y + ((c.b.y - c.a.y) * i) / n);
      }
    }
  }

  _substep(dt) {
    const g = GRAVITY * this.gravityScale;
    const damp = 0.998;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const vx = (p.x - p.px) * damp;
      const vy = (p.y - p.py) * damp;
      p.px = p.x;
      p.py = p.y;
      // balloons are lighter than air: they rise instead of falling, with
      // a slow deterministic sway from world time and their own id.
      if (p.kind === 'balloon') {
        const sway = Math.sin(this.time * 1.4 + p.id * 1.7) * 26;
        p.x += vx + sway * dt * dt;
        p.y += vy - 300 * dt * dt;
        continue;
      }
      p.x += vx + this.wind * dt * dt;
      p.y += vy + g * dt * dt;
    }
    // motorised wheels drive themselves forward
    for (const p of this.particles) {
      if (p.fixed || p.dead || !p.drive) continue;
      p.x += p.drive * dt * dt;
    }
    // thrusters push their particle
    for (const t of this.thrusters) {
      if (!t.on || t.p.dead) continue;
      const f = 1500 * dt * dt;
      t.p.x += Math.cos(t.angle) * f;
      t.p.y += Math.sin(t.angle) * f;
      // flame visuals
      const fx = t.p.x - Math.cos(t.angle) * 16;
      const fy = t.p.y - Math.sin(t.angle) * 16;
      this.flames.push({
        x: fx, y: fy,
        vx: -Math.cos(t.angle) * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        vy: -Math.sin(t.angle) * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        life: 0.35, max: 0.35, size: 5 + Math.random() * 5,
      });
    }
    // constraints, several relaxation passes
    for (let iter = 0; iter < 3; iter++) {
      for (const c of this.constraints) {
        if (c.dead) continue;
        const dx = c.b.x - c.a.x;
        const dy = c.b.y - c.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        c.strain = (dist - c.rest) / c.rest;
        if (c.strain > c.breakStrain) {
          c.dead = true;
          this.broken += 1;
          this.spawnSparks((c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, c.color, 6);
          continue;
        }
        const diff = (dist - c.rest) / dist;
        const w1 = c.a.invMass;
        const w2 = c.b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        // Move each end along the line, weighted by inverse mass.
        const cx = dx * diff * c.stiffness;
        const cy = dy * diff * c.stiffness;
        c.a.x += cx * (w1 / sum);
        c.a.y += cy * (w1 / sum);
        c.b.x -= cx * (w2 / sum);
        c.b.y -= cy * (w2 / sum);
      }
    }
    // collisions: floor, walls, circles
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      if (p.y + p.r > FLOOR_Y) {
        const vy = p.y - p.py;
        p.y = FLOOR_Y - p.r;
        p.py = p.y + vy * 0.35; // restitution
        // a hard landing kicks up dust: the impact reads on screen
        if (vy > 5.5 && p.r >= 12) this.spawnDust(p.x, FLOOR_Y - p.r, Math.min(10, Math.round(vy)));
        // wheels roll: almost no floor friction; everything else grips
        const grip = p.kind === 'wheel' ? 0.02 : 0.12;
        p.px += (p.x - p.px) * grip;
        p.spin = (p.x - p.px) * 0.02;
      }
      if (p.x - p.r < 0) { p.x = p.r; p.px = p.x + (p.x - p.px) * -0.3; }
      if (p.x + p.r > WORLD_W) { p.x = WORLD_W - p.r; p.px = p.x + (p.x - p.px) * -0.3; }
      if (p.y - p.r < 0) { p.y = p.r; p.py = p.y; }
      // balloons hover below the top edge instead of plastering to it
      if (p.kind === 'balloon' && p.y < 76) { p.y = 76; p.py = p.y; }
      p.angle += p.spin;
      p.spin *= 0.98;
    }
    // collisions: every pair of live particles pushes apart, so crates and
    // beams stack instead of passing through each other. Pairs joined by a
    // short constraint (a ball tied to its rope) are exempt: the constraint
    // owns their spacing.
    const pinned = new Set();
    for (const c of this.constraints) {
      if (!c.dead && c.rest < c.a.r + c.b.r) pinned.add(`${c.a.id}:${c.b.id}`);
    }
    const live = this.particles.filter((p) => !p.dead && !p.fixed);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        if (pinned.has(`${a.id}:${b.id}`) || pinned.has(`${b.id}:${a.id}`)) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist > 0.001 && dist < min) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (min - dist) / 2;
          const wsum = a.invMass + b.invMass || 1;
          const ax = nx * overlap * (a.invMass / wsum) * 2;
          const ay = ny * overlap * (a.invMass / wsum) * 2;
          const bx = nx * overlap * (b.invMass / wsum) * 2;
          const by = ny * overlap * (b.invMass / wsum) * 2;
          a.x -= ax;
          a.y -= ay;
          b.x += bx;
          b.y += by;
          // Half the push also moves the previous position: the contact
          // transfers momentum without injecting the spurious velocity a
          // pure positional push would add, so stacks settle instead of
          // rattling themselves apart.
          a.px -= ax * 0.5;
          a.py -= ay * 0.5;
          b.px += bx * 0.5;
          b.py += by * 0.5;
        }
      }
    }
    // solid segments: circles roll on pinned beams (ramps, platforms).
    for (const c of this.constraints) {
      if (c.dead || c.type !== 'beam' || !c.a.fixed || !c.b.fixed) continue;
      const ax = c.a.x;
      const ay = c.a.y;
      const bx = c.b.x;
      const by = c.b.y;
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy || 1;
      for (const p of live) {
        if (p.r < 8) continue; // only chunky parts ride the beams
        let t = ((p.x - ax) * dx + (p.y - ay) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + dx * t;
        const cy = ay + dy * t;
        const ddx = p.x - cx;
        const ddy = p.y - cy;
        const dist = Math.hypot(ddx, ddy);
        const min = p.r + 5;
        if (dist < min && dist > 0.001) {
          const nx = ddx / dist;
          const ny = ddy / dist;
          const push = min - dist;
          p.x = cx + nx * min;
          p.y = cy + ny * min;
          // half the push moves the previous position too (see pair contact)
          p.px += nx * push * 0.5;
          p.py += ny * push * 0.5;
        }
      }
    }
  }

  spawnSparks(x, y, color, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5, max: 0.5, color, size: 2 + Math.random() * 2 });
    }
  }

  spawnDust(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 24, y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 36, vy: -14 - Math.random() * 22,
        life: 0.9, max: 0.9, size: 5 + Math.random() * 7,
      });
    }
  }

  explode(x, y) {
    const R = 190;
    this.explosions += 1;
    this.shockwaves.push({ x, y, life: 1, max: 1, r: R });
    this.sand.blast(x, y, R * 0.85); // bombs carve a crater in the sand
    this.spawnDust(x, y - 10, 16);
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1) {
        const push = (1 - d / R) * 20;
        p.x += (dx / d) * push;
        p.y += (dy / d) * push;
      }
    }
    for (const c of this.constraints) {
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < R * 0.75) {
        c.dead = true;
        this.broken += 1;
      }
    }
    // the bomb particle itself is gone
    for (const b of this.bombs) {
      if (Math.hypot(b.p.x - x, b.p.y - y) < 4) b.p.dead = true;
    }
    // chain reaction: a blast lights the fuse of every bomb nearby, so a
    // row of bombs goes off one after another instead of all at once
    for (const b of this.bombs) {
      if (!b.p.dead && b.fuse > 1 && Math.hypot(b.p.x - x, b.p.y - y) < R * 0.8) b.fuse = 1;
    }
    this.spawnSparks(x, y, '#ffb703', 26);
    this.spawnSparks(x, y, '#fb8500', 18);
  }

  removeNear(x, y, radius = 26) {
    let removed = 0;
    this.sand.blast(x, y, radius);
    for (const p of this.particles) {
      if (p.fixed) continue;
      if (Math.hypot(p.x - x, p.y - y) < radius) {
        p.dead = true;
        removed += 1;
      }
    }
    for (const c of this.constraints) {
      if (c.a.dead || c.b.dead) c.dead = true;
    }
    this.constraints = this.constraints.filter((c) => !c.dead);
    this.particles = this.particles.filter((p) => !p.dead);
    this.thrusters = this.thrusters.filter((t) => !t.p.dead);
    this.bombs = this.bombs.filter((b) => !b.p.dead);
    return removed;
  }

  nearestParticle(x, y, maxDist = 34) {
    let best = null;
    let bd = maxDist;
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  get stats() {
    return {
      particles: this.particles.length,
      constraints: this.constraints.length,
      broken: this.broken,
      explosions: this.explosions,
      time: Math.round(this.time * 10) / 10,
    };
  }
}
