// Crashyard — game bootstrap: loop, HUD wiring, demo buttons, deterministic
// screenshot presets (?shot=1-showcase|2-collapse|3-flight|4-build&seed=1).
import { World, WORLD_W, WORLD_H } from './physics.js';
import { drawWorld } from './render.js';
import { Input, TOOLS } from './input.js';
import { Sfx } from './audio.js';
import { buildTower, buildCar, buildBridge, buildShowcase, loadShot } from './scenes.js';
import { WreckChallenge, RingChallenge } from './goals.js';
import { mulberry32 } from './rng.js';

const COLORS = ['#e4572e', '#457b9d', '#4e9a51', '#f4d35e', '#e07a5f', '#7b61a8'];

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.world = new World();
    this.world.challenge = new WreckChallenge();
    this.world.ring = new RingChallenge();
    this.sfx = new Sfx();
    this.input = new Input(this.canvas, this);
    this.paused = false;
    this.speed = 1;
    this.colorIdx = 0;
    this.shotMode = null;
    this.lastSnap = 0;
    this.lastExplosions = 0;
    this.lastBroken = 0;
    this.buildToolbar();
    this.buildHud();
    this.handleQuery();
    window.__game = this; // test handle: stats, tool switching, shot state
  }

  nextColor() {
    const c = COLORS[this.colorIdx % COLORS.length];
    this.colorIdx += 1;
    return c;
  }

  setTool(id) {
    this.input.tool = id;
    for (const b of document.querySelectorAll('#toolbar button')) {
      b.classList.toggle('active', b.dataset.tool === id);
    }
    const tool = TOOLS.find((t) => t.id === id);
    document.getElementById('hint').textContent = tool ? tool.hint : '';
  }

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.dataset.tool = t.id;
      b.innerHTML = `<span class="k">${t.key}</span> ${t.label}`;
      b.title = t.hint;
      b.addEventListener('click', () => {
        this.setTool(t.id);
        this.sfx.click();
      });
      bar.appendChild(b);
    }
    this.setTool('beam-wood');
  }

  buildHud() {
    const $ = (id) => document.getElementById(id);
    $('btn-pause').addEventListener('click', () => this.togglePause());
    $('btn-step').addEventListener('click', () => this.stepOnce());
    $('btn-clear').addEventListener('click', () => this.clearWorld());
    $('btn-tower').addEventListener('click', () => this.demoTower());
    $('btn-car').addEventListener('click', () => this.demoCar());
    $('btn-bridge').addEventListener('click', () => this.demoBridge());
    $('btn-showcase').addEventListener('click', () => this.demoShowcase());
    $('btn-sound').addEventListener('click', (e) => {
      this.sfx.enabled = !this.sfx.enabled;
      e.target.textContent = this.sfx.enabled ? 'Sound: on' : 'Sound: off';
    });
    $('gravity').addEventListener('input', (e) => {
      this.world.gravityScale = Number(e.target.value);
      $('gravity-val').textContent = `${this.world.gravityScale.toFixed(1)}x`;
    });
    $('wind').addEventListener('input', (e) => {
      this.world.wind = Number(e.target.value);
      $('wind-val').textContent = `${this.world.wind > 0 ? '+' : ''}${this.world.wind}`;
    });
    $('speed').addEventListener('change', (e) => {
      this.speed = Number(e.target.value);
    });
  }

  togglePause() {
    this.paused = !this.paused;
    document.getElementById('btn-pause').textContent = this.paused ? 'Resume' : 'Pause';
    document.getElementById('btn-pause').classList.toggle('active', this.paused);
  }

  stepOnce() {
    if (!this.paused) this.togglePause();
    this.world.step();
    this.updateHud();
  }

  clearWorld() {
    this.world.clear();
    this.updateHud();
  }

  demoTower() {
    this.world.clear();
    buildTower(this.world);
    this.paused = false;
    document.getElementById('btn-pause').textContent = 'Pause';
  }

  demoCar() {
    this.world.clear();
    buildCar(this.world);
    this.paused = false;
    document.getElementById('btn-pause').textContent = 'Pause';
  }

  demoBridge() {
    this.world.clear();
    buildBridge(this.world);
    this.paused = false;
    document.getElementById('btn-pause').textContent = 'Pause';
  }

  demoShowcase() {
    this.world.clear();
    buildShowcase(this.world);
    this.paused = false;
    document.getElementById('btn-pause').textContent = 'Pause';
  }

  handleQuery() {
    const q = new URLSearchParams(window.location.search);
    const shot = q.get('shot');
    const seed = Number(q.get('seed') || 1);
    void mulberry32(seed);
    if (shot) {
      // Deterministic staged frame: build, run fixed steps, freeze.
      // ?steps=N overrides the preset's step count (probing aid; the
      // shipped screenshots use each preset's own count).
      this.shotMode = shot;
      const stepsOverride = Number(q.get('steps') || 0);
      const presetSteps = loadShot(this.world, shot);
      const steps = stepsOverride > 0 ? stepsOverride : presetSteps;
      for (let i = 0; i < steps; i++) this.world.step();
      this.paused = true;
      document.getElementById('shot-label').style.display = 'none';
    } else {
      // Fresh yard: the whole showcase — tower, wrecking ball, rocket car,
      // balloons and sand dunes, already in motion.
      buildShowcase(this.world);
    }
    this.updateHud();
  }

  updateHud() {
    const s = this.world.stats;
    const ch = this.world.challenge;
    const rg = this.world.ring;
    document.getElementById('stat-parts').textContent = `parts ${s.particles}`;
    document.getElementById('stat-broken').textContent = `broken ${s.broken}`;
    document.getElementById('stat-booms').textContent = `booms ${s.explosions}`;
    document.getElementById('stat-rings').textContent = `rings ${rg ? rg.hits : 0}`;
    document.getElementById('stat-time').textContent = `${s.time.toFixed(1)}s`;
    document.getElementById('stat-down').textContent = ch && ch.total > 0
      ? `down ${ch.down}/${ch.total}`
      : 'down —';
  }

  frame(now) {
    // sounds on physics events
    if (this.world.broken > this.lastBroken) {
      this.sfx.snap();
      this.lastBroken = this.world.broken;
    }
    if (this.world.explosions > this.lastExplosions) {
      this.sfx.boom();
      this.lastExplosions = this.world.explosions;
    }
    if (!this.paused) {
      this._acc = (this._acc || 0) + this.speed;
      while (this._acc >= 1) {
        this.world.step();
        this._acc -= 1;
      }
    }
    drawWorld(this.ctx, this.world, this.input.preview);
    this.updateHud();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game();
game.start();
