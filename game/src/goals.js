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
