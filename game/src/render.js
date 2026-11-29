// Crashyard — canvas rendering. Draws the sky, clouds and sun, the sand,
// the world, the toolbar preview line, particles, constraints, flames,
// sparks and shockwaves.
import { WORLD_W, WORLD_H, FLOOR_Y } from './physics.js';

// Clouds drift slowly with world time (frozen in a paused screenshot
// preset, so the frame is deterministic).
const CLOUDS = [
  { x: 180, y: 110, s: 1.0, v: 6 },
  { x: 560, y: 70, s: 0.7, v: 9 },
  { x: 900, y: 130, s: 1.2, v: 5 },
  { x: 1150, y: 60, s: 0.6, v: 11 },
];

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 32 * s, y + 6 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorld(ctx, world, preview) {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#1d3557');
  sky.addColorStop(0.62, '#457b9d');
  sky.addColorStop(1, '#a8dadc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // drifting clouds + sun
  for (const c of CLOUDS) {
    const cx = ((c.x + world.time * c.v) % (WORLD_W + 240)) - 120;
    drawCloud(ctx, cx, c.y, c.s);
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(1120, 110, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 110, 64, 0, Math.PI * 2);
  ctx.fill();

  // distant hills
  ctx.fillStyle = '#2a4d69';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(220, 470, 460, 545);
  ctx.quadraticCurveTo(760, 620, 1080, 520);
  ctx.quadraticCurveTo(1200, 490, 1280, 530);
  ctx.lineTo(1280, FLOOR_Y);
  ctx.lineTo(0, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  // ground
  ctx.fillStyle = '#5a3d2b';
  ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);
  ctx.fillStyle = '#6f9e4f';
  ctx.fillRect(0, FLOOR_Y, WORLD_W, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  for (let x = 0; x < WORLD_W; x += 46) ctx.fillRect(x, FLOOR_Y + 18, 22, 4);

  // the ring challenge target, hanging in the sky
  if (world.ring) {
    const r = world.ring.ring;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r - 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RING', r.x, r.y - r.r - 8);
    ctx.textAlign = 'left';
  }

  // falling sand, piled on the ground and on the structures
  world.sand.draw(ctx);

  // boxes as filled quads (drawn under the beams, over the background).
  // A box whose corners have been blown far apart is destroyed: skip its
  // fill, or its quad would stretch across the screen.
  for (const box of world.boxes) {
    const [p0, p1, p2, p3] = box.pts;
    if (p0.dead || p1.dead || p2.dead || p3.dead) continue;
    const spread = Math.max(
      Math.hypot(p1.x - p0.x, p1.y - p0.y),
      Math.hypot(p2.x - p1.x, p2.y - p1.y),
      Math.hypot(p3.x - p2.x, p3.y - p2.y),
      Math.hypot(p0.x - p3.x, p0.y - p3.y),
    );
    if (spread > 90) continue;
    ctx.fillStyle = box.color;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // constraints (ropes, beams, springs) under the particles
  for (const c of world.constraints) {
    if (c.dead) continue;
    ctx.strokeStyle = c.color;
    ctx.lineCap = 'round';
    if (c.type === 'rope') {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
    } else if (c.type === 'pin') {
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (c.type === 'spring') {
      // elastic coil: a zigzag between the two ends
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const coils = 7;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? 1 : -1) * 7;
        ctx.lineTo(c.a.x + dx * t + nx * off, c.a.y + dy * t + ny * off);
      }
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
    } else {
      ctx.lineWidth = c.type === 'rod' ? 5 : 8;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
      // beam grain
      if (c.type === 'beam') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.a.x, c.a.y);
        ctx.lineTo(c.b.x, c.b.y);
        ctx.stroke();
      }
    }
  }

  // particles (cores are invisible: they give crates a solid middle)
  for (const p of world.particles) {
    if (p.dead) continue;
    if (p.kind === 'core') continue;
    if (p.kind === 'anchor') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      continue;
    }
    if (p.kind === 'balloon') {
      // envelope + string: it reads at a glance, even shrunk
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.4, p.r * 0.3, p.r * 0.45, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + p.r * 1.1);
      ctx.quadraticCurveTo(p.x + 8, p.y + p.r * 1.7, p.x - 2, p.y + p.r * 2.1);
      ctx.stroke();
      continue;
    }
    if (p.kind === 'cannon') {
      // fixed gun: round base, then a barrel aimed along its angle
      ctx.fillStyle = '#2b2d42';
      ctx.beginPath();
      ctx.arc(p.x, p.y + 4, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(p.x, p.y + 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#2b2d42';
      ctx.fillRect(0, -9, 38, 18);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(36, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (p.kind === 'ball' || p.kind === 'wheel' || p.kind === 'bomb' || p.kind === 'thruster') {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'wheel') {
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f1faee';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.r - 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-p.r + 3, 0);
        ctx.lineTo(p.r - 3, 0);
        ctx.moveTo(0, -p.r + 3);
        ctx.lineTo(0, p.r - 3);
        ctx.stroke();
        ctx.fillStyle = '#e63946';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'bomb') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffb703';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r - 3, 0, Math.PI * 2);
        ctx.stroke();
        // fuse spark
        ctx.fillStyle = '#ffea00';
        ctx.beginPath();
        ctx.arc(-p.r * 0.4, -p.r - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'thruster') {
        ctx.rotate(p.angle + Math.PI / 2);
        ctx.fillStyle = '#f0a202';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11, 10);
        ctx.lineTo(-11, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#22223b';
        ctx.beginPath();
        ctx.arc(0, 2, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }
    // plain joint dots
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // dust puffs from hard landings and blasts
  for (const d of world.dust) {
    const a = Math.max(0, d.life / d.max);
    ctx.fillStyle = `rgba(190, 170, 140, ${a * 0.5})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size * (1.6 - a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  // flames
  for (const f of world.flames) {
    const a = Math.max(0, f.life / f.max);
    ctx.fillStyle = `rgba(255, ${Math.floor(140 + 80 * a)}, 0, ${a})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size * a + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // sparks
  for (const s of world.sparks) {
    const a = Math.max(0, s.life / s.max);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = a;
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    ctx.globalAlpha = 1;
  }
  // shockwaves
  for (const w of world.shockwaves) {
    const a = Math.max(0, w.life / w.max);
    ctx.strokeStyle = `rgba(255, 183, 3, ${a})`;
    ctx.lineWidth = 6 * a + 1;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r * (1 - a * 0.7), 0, Math.PI * 2);
    ctx.stroke();
  }

  // wreck-challenge result banner: the demolition's visible payoff, shown
  // the moment every tower crate is down (and in the collapse screenshot)
  if (world.challenge && world.challenge.completed) {
    ctx.save();
    ctx.font = '900 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText('★ TOWER DOWN! ★', WORLD_W / 2, 130);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('★ TOWER DOWN! ★', WORLD_W / 2, 130);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // drag preview for beam / rope / spring
  if (preview && preview.active) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(preview.x1, preview.y1);
    ctx.lineTo(preview.x2, preview.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    const len = Math.round(Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1));
    ctx.fillText(`${len}px — release to place`, preview.x2 + 12, preview.y2 - 10);
  }
}
