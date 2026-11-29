// Crashyard — falling-sand powder: a grid of grains that pour, pile and
// slide, resting on the floor, on static beams and on verlet parts. A
// cellular automaton (one cell per step), rendered through a tiny offscreen
// canvas so thousands of grains cost one draw call. Deterministic: a fixed
// seed drives every left/right choice, so a preset scene renders the same
// frame on every run.
import { mulberry32 } from './rng.js';

export const SAND_CELL = 4;
export const SAND_COLS = 320; // 1280 / 4
export const SAND_ROWS = 180; // 720 / 4
const FLOOR_ROW = 168; // 672 / 4 — the world's floor line
const MAX_SAND = 14000;

// Three tan shades, packed as little-endian RGBA for an ImageData buffer.
const SHADES = [0xff63aae0, 0xff4e9ad1, 0xff3e8bc0];

export class Sand {
  constructor() {
    this.grid = new Uint8Array(SAND_COLS * SAND_ROWS);
    this.count = 0;
    this.rng = mulberry32(0xc0ffee);
    this.image = new ImageData(SAND_COLS, SAND_ROWS);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.off = document.createElement('canvas');
    this.off.width = SAND_COLS;
    this.off.height = SAND_ROWS;
    this.octx = this.off.getContext('2d');
  }

  clear() {
    this.grid.fill(0);
    this.count = 0;
    this.rng = mulberry32(0xc0ffee);
  }

  at(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= SAND_COLS || cy >= SAND_ROWS) return 0;
    return this.grid[cy * SAND_COLS + cx];
  }

  // Pour a disc of grains centred on world (x, y). Only fills empty cells.
  pour(x, y, radius = 14) {
    const ccx = Math.floor(x / SAND_CELL);
    const ccy = Math.floor(y / SAND_CELL);
    const r = Math.ceil(radius / SAND_CELL);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        if (this.count >= MAX_SAND) return;
        const cx = ccx + dx;
        const cy = ccy + dy;
        if (cx < 0 || cy < 0 || cx >= SAND_COLS || cy >= FLOOR_ROW) continue;
        const i = cy * SAND_COLS + cx;
        if (this.grid[i] === 0) {
          this.grid[i] = 1 + Math.floor(this.rng() * 3);
          this.count += 1;
        }
      }
    }
  }

  // Blast a hole in the pile (bombs, eraser): clears grains in a radius.
  blast(x, y, radius) {
    const ccx = Math.floor(x / SAND_CELL);
    const ccy = Math.floor(y / SAND_CELL);
    const r = Math.ceil(radius / SAND_CELL);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const cx = ccx + dx;
        const cy = ccy + dy;
        if (cx < 0 || cy < 0 || cx >= SAND_COLS || cy >= SAND_ROWS) continue;
        const i = cy * SAND_COLS + cx;
        if (this.grid[i] !== 0) {
          this.grid[i] = 0;
          this.count -= 1;
        }
      }
    }
  }

  // One automaton step. `occupied` is a coarse grid (cell 16 px) marking
  // where verlet parts and static beams are, so grains rest on them.
  step(occupied, occCols, occCell) {
    const { grid } = this;
    const W = SAND_COLS;
    const H = SAND_ROWS;
    const flip = this.rng() < 0.5 ? 1 : -1;
    for (let y = H - 2; y >= 0; y--) {
      const row = y * W;
      const below = row + W;
      for (let x = 0; x < W; x++) {
        const i = row + x;
        const g = grid[i];
        if (g === 0) continue;
        if (y + 1 >= FLOOR_ROW) continue; // resting on the floor
        if (grid[below + x] === 0 && !this._solid(occupied, occCols, occCell, x, y + 1)) {
          grid[below + x] = g;
          grid[i] = 0;
          continue;
        }
        // slide down-left or down-right, direction flips each step
        const dir = flip;
        const nx = x + dir;
        if (nx >= 0 && nx < W && grid[below + nx] === 0 && grid[row + nx] === 0
          && !this._solid(occupied, occCols, occCell, nx, y + 1)) {
          grid[below + nx] = g;
          grid[i] = 0;
          continue;
        }
        const nx2 = x - dir;
        if (nx2 >= 0 && nx2 < W && grid[below + nx2] === 0 && grid[row + nx2] === 0
          && !this._solid(occupied, occCols, occCell, nx2, y + 1)) {
          grid[below + nx2] = g;
          grid[i] = 0;
        }
      }
    }
  }

  _solid(occupied, occCols, occCell, cx, cy) {
    if (cy >= FLOOR_ROW) return true;
    const ox = Math.floor((cx * SAND_CELL + 2) / occCell);
    const oy = Math.floor((cy * SAND_CELL + 2) / occCell);
    if (ox < 0 || oy < 0 || ox >= occCols || oy * occCols + ox >= occupied.length) return false;
    return occupied[oy * occCols + ox] === 1;
  }

  // Blit the grid into the offscreen canvas, then stamp it onto the game
  // canvas at world scale. Called every frame; cheap (one putImageData).
  draw(ctx) {
    if (this.count === 0) return;
    const { grid, pixels } = this;
    for (let i = 0; i < grid.length; i++) {
      const g = grid[i];
      pixels[i] = g === 0 ? 0 : SHADES[g - 1];
    }
    this.octx.putImageData(this.image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0, SAND_COLS * SAND_CELL, SAND_ROWS * SAND_CELL);
    ctx.imageSmoothingEnabled = true;
  }
}
