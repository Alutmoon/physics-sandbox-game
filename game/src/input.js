// Crashyard — mouse + keyboard input: tool selection, drag-to-place beams,
// ropes and springs, click-to-spawn parts, sand pouring, grab, pin, erase.
export const TOOLS = [
  { id: 'beam-wood', label: 'Wood Beam', key: '1', hint: 'drag to place a wooden beam' },
  { id: 'beam-metal', label: 'Metal Beam', key: '2', hint: 'drag to place a steel beam' },
  { id: 'rope', label: 'Rope', key: '3', hint: 'drag to string a rope' },
  { id: 'spring', label: 'Spring', key: 'H', hint: 'drag to place an elastic spring' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'click to drop a bouncy ball' },
  { id: 'box', label: 'Crate', key: '5', hint: 'click to drop a crate' },
  { id: 'wheel', label: 'Wheel', key: '6', hint: 'click to drop a wheel' },
  { id: 'balloon', label: 'Balloon', key: 'G', hint: 'click to release a balloon — it floats up' },
  { id: 'thruster', label: 'Thruster', key: '7', hint: 'click to place a rocket thruster' },
  { id: 'bomb', label: 'Bomb', key: '8', hint: 'click to plant a bomb (1.5s fuse)' },
  { id: 'cannon', label: 'Cannon', key: 'F', hint: 'click to place a cannon — it fires balls at the tower' },
  { id: 'sand', label: 'Sand', key: 'A', hint: 'drag to pour falling sand — it piles up' },
  { id: 'grab', label: 'Grab', key: '9', hint: 'drag parts around' },
  { id: 'pin', label: 'Pin', key: '0', hint: 'click a part to pin it in place' },
  { id: 'erase', label: 'Erase', key: 'E', hint: 'click or drag to delete parts' },
];

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.tool = 'beam-wood';
    this.dragging = false;
    this.startX = 0;
    this.startY = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.grabbed = null;
    this.preview = null;
    this.erasing = false;
    this.pouring = false;

    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', (e) => this.onUp(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  onDown(e) {
    const { x, y } = this.toWorld(e);
    this.dragging = true;
    this.startX = x;
    this.startY = y;
    const world = this.game.world;
    switch (this.tool) {
      case 'beam-wood':
      case 'beam-metal':
      case 'rope':
      case 'spring':
        this.preview = { active: true, x1: x, y1: y, x2: x, y2: y };
        break;
      case 'ball':
        world.addBall(x, y, 16, this.game.nextColor());
        this.game.sfx.place();
        break;
      case 'box':
        world.addBox(x, y, 46, 46, this.game.nextColor());
        this.game.sfx.place();
        break;
      case 'wheel':
        world.addWheel(x, y, 22);
        this.game.sfx.place();
        break;
      case 'balloon':
        world.addBalloon(x, y, this.game.nextColor());
        this.game.sfx.place();
        break;
      case 'thruster':
        world.addThruster(x, y, -Math.PI / 2);
        this.game.sfx.place();
        break;
      case 'bomb':
        world.addBomb(x, y);
        this.game.sfx.place();
        break;
      case 'cannon':
        world.addCannon(x, y, -0.9);
        this.game.sfx.place();
        break;
      case 'sand':
        this.pouring = true;
        world.sand.pour(x, y, 16);
        break;
      case 'grab':
        this.grabbed = world.nearestParticle(x, y, 40);
        break;
      case 'pin': {
        const p = world.nearestParticle(x, y, 46);
        if (p) {
          world.pinTo(p, x, y);
          this.game.sfx.place();
        }
        break;
      }
      case 'erase':
        this.erasing = true;
        world.removeNear(x, y, 30);
        break;
      default:
        break;
    }
  }

  onMove(e) {
    const { x, y } = this.toWorld(e);
    this.mouseX = x;
    this.mouseY = y;
    if (!this.dragging) return;
    if (this.preview) {
      this.preview.x2 = x;
      this.preview.y2 = y;
      return;
    }
    if (this.tool === 'sand' && this.pouring) {
      this.game.world.sand.pour(x, y, 16);
      return;
    }
    if (this.tool === 'erase' && this.erasing) {
      this.game.world.removeNear(x, y, 30);
      return;
    }
    if (this.tool === 'grab' && this.grabbed) {
      // drag the grabbed particle toward the pointer (strong pull)
      const p = this.grabbed;
      p.x += (x - p.x) * 0.5;
      p.y += (y - p.y) * 0.5;
      p.px = p.x;
      p.py = p.y;
    }
  }

  onUp(e) {
    if (!this.dragging) return;
    this.dragging = false;
    const { x, y } = this.toWorld(e);
    const world = this.game.world;
    if (this.preview) {
      const { x1, y1 } = this.preview;
      if (this.tool === 'beam-wood') world.addBeam(x1, y1, x, y, 'wood');
      else if (this.tool === 'beam-metal') world.addBeam(x1, y1, x, y, 'metal');
      else if (this.tool === 'rope') world.addRope(x1, y1, x, y);
      else if (this.tool === 'spring') world.addBeam(x1, y1, x, y, 'spring');
      this.game.sfx.place();
      this.preview = null;
    }
    this.grabbed = null;
    this.erasing = false;
    this.pouring = false;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const tool = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
    if (tool) {
      this.game.setTool(tool.id);
      return;
    }
    switch (e.key) {
      case ' ':
        e.preventDefault();
        this.game.togglePause();
        break;
      case 's':
      case 'S':
        this.game.stepOnce();
        break;
      case 'c':
      case 'C':
        this.game.clearWorld();
        break;
      case 'd':
      case 'D':
        this.game.demoTower();
        break;
      case 'v':
      case 'V':
        this.game.demoCar();
        break;
      case 'b':
      case 'B':
        this.game.demoBridge();
        break;
      case 'n':
      case 'N':
        this.game.demoShowcase();
        break;
      default:
        break;
    }
  }
}
