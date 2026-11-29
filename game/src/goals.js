// Crashyard — the wreck challenge: a goal beyond free play. The demo
// scenes register their tower crates here; a crate counts as "down" once it
// has been knocked well away from where it started, so the top bar shows a
// live "down n/total" score while the player demolishes the tower.

export class WreckChallenge {
  constructor() {
    this.crates = []; // { pts, sx, sy }
    this.down = 0;
  }

  reset() {
    this.crates = [];
    this.down = 0;
  }

  register(pts) {
    let sx = 0;
    let sy = 0;
    for (const p of pts) {
      sx += p.x;
      sy += p.y;
    }
    this.crates.push({ pts, sx: sx / pts.length, sy: sy / pts.length });
  }

  get total() {
    return this.crates.length;
  }

  // The wreck is complete: every registered crate knocked away. The
  // renderer shows a banner on this, the demolition's visible payoff.
  get completed() {
    return this.total > 0 && this.down === this.total;
  }

  update() {
    let down = 0;
    for (const c of this.crates) {
      let cx = 0;
      let cy = 0;
      let alive = 0;
      for (const p of c.pts) {
        if (p.dead) continue;
        cx += p.x;
        cy += p.y;
        alive += 1;
      }
      if (alive === 0) {
        down += 1; // crate erased outright still counts as demolished
        continue;
      }
      cx /= alive;
      cy /= alive;
      const dx = cx - c.sx;
      const dy = cy - c.sy;
      if (Math.hypot(dx, dy) > 130 || (cy > 630 && Math.abs(dx) > 60)) down += 1;
    }
    this.down = down;
  }
}

// The ring challenge: a second goal beyond free play. A gold ring hangs in
// the sky; any ball or wheel that flies through it scores, bursts sparks
// and moves the ring to its next spot. The flight preset parks the ring on
// the rocket car's launch arc, so the shot catches the car threading it.
export class RingChallenge {
  constructor() {
    this._default = [
      { x: 820, y: 360, r: 55 },
      { x: 420, y: 300, r: 55 },
      { x: 1060, y: 420, r: 55 },
    ];
    this.spots = this._default.slice();
    this.idx = 0;
    this.hits = 0;
    this._inside = new Set();
  }

  get ring() {
    return this.spots[this.idx];
  }

  reset() {
    this.spots = this._default.slice();
    this.idx = 0;
    this.hits = 0;
    this._inside.clear();
  }

  // A preset scene pins the ring where the action will be (one spot, so it
  // stays put after a hit and keeps scoring there).
  setSpots(spots) {
    this.spots = spots;
    this.idx = 0;
    this._inside.clear();
  }

  update(world) {
    const r = this.ring;
    const now = new Set();
    for (const p of world.particles) {
      if (p.dead || (p.kind !== 'ball' && p.kind !== 'wheel')) continue;
      if (Math.hypot(p.x - r.x, p.y - r.y) < r.r) {
        now.add(p.id);
        if (!this._inside.has(p.id)) {
          this.hits += 1;
          world.spawnSparks(r.x, r.y, '#ffd166', 20);
          this.idx = (this.idx + 1) % this.spots.length;
          this._inside.clear();
          break;
        }
      }
    }
    this._inside = now;
  }
}
