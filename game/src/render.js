// SENJA TERAKHIR — Last Ember: world rendering on canvas 2D.
// One job: turn simulation state into the picture the judge sees.
// All art is drawn procedurally (no image files, no network).
import { CONFIG } from './config.js';
import { hash2, clamp } from './random.js';
import { isNight } from './world.js';

function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  return [Math.round(lerp(c1[0], c2[0], t)), Math.round(lerp(c1[1], c2[1], t)), Math.round(lerp(c1[2], c2[2], t))];
}
function css(c, a) { return a === undefined ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// Sky palettes keyed by time of day: [top, bottom].
const SKIES = [
  { t: 0.0, top: [126, 200, 227], bot: [253, 233, 200] }, // morning
  { t: 0.45, top: [255, 154, 92], bot: [255, 214, 150] }, // dusk gold
  { t: 0.62, top: [58, 48, 110], bot: [190, 96, 110] }, // dusk purple
  { t: 0.75, top: [11, 16, 48], bot: [27, 42, 82] }, // night
  { t: 0.95, top: [255, 179, 193], bot: [255, 227, 179] }, // dawn
  { t: 1.0, top: [126, 200, 227], bot: [253, 233, 200] },
];
function skyAt(time) {
  for (let i = 0; i < SKIES.length - 1; i++) {
    const a = SKIES[i];
    const b = SKIES[i + 1];
    if (time >= a.t && time <= b.t) {
      const f = (time - a.t) / Math.max(0.0001, b.t - a.t);
      return { top: mixColor(a.top, b.top, f), bot: mixColor(a.bot, b.bot, f) };
    }
  }
  return { top: SKIES[0].top, bot: SKIES[0].bot };
}
function nightFactor(time) {
  if (time < 0.55) return 0;
  if (time < 0.7) return (time - 0.55) / 0.15;
  if (time < 0.92) return 1;
  if (time < 1) return 1 - (time - 0.92) / 0.08;
  return 0;
}

function drawTree(ctx, x, y, tick, seed) {
  const sway = Math.sin(tick / 47 + seed) * 2;
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4, y - 6, 8, 22);
  ctx.fillStyle = '#2f7a33';
  ctx.beginPath();
  ctx.moveTo(x - 24 + sway, y - 4);
  ctx.lineTo(x + sway, y - 52);
  ctx.lineTo(x + 24 + sway, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f9a44';
  ctx.beginPath();
  ctx.moveTo(x - 18 + sway, y - 22);
  ctx.lineTo(x + sway, y - 62);
  ctx.lineTo(x + 18 + sway, y - 22);
  ctx.closePath();
  ctx.fill();
}
function drawRock(ctx, x, y) {
  ctx.fillStyle = '#8d8d99';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 8);
  ctx.lineTo(x - 14, y - 14);
  ctx.lineTo(x + 8, y - 18);
  ctx.lineTo(x + 22, y + 2);
  ctx.lineTo(x + 10, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b5';
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 14);
  ctx.lineTo(x + 8, y - 18);
  ctx.lineTo(x + 4, y - 4);
  ctx.lineTo(x - 10, y - 2);
  ctx.closePath();
  ctx.fill();
}
function drawBush(ctx, x, y, tick, seed) {
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.arc(x - 10, y, 13, 0, Math.PI * 2);
  ctx.arc(x + 10, y, 13, 0, Math.PI * 2);
  ctx.arc(x, y - 10, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e33e4f';
  const wob = Math.sin(tick / 31 + seed) * 1.5;
  for (const [dx, dy] of [[-8, -6], [7, -9], [0, 2]]) {
    ctx.beginPath();
    ctx.arc(x + dx + wob, y + dy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
function drawCampfire(ctx, x, y, tick) {
  ctx.fillStyle = '#8d8d99';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 6); ctx.lineTo(x + 14, y + 6);
  ctx.moveTo(x + 14, y - 6); ctx.lineTo(x - 14, y + 6);
  ctx.stroke();
  const fl = 1 + Math.sin(tick / 6) * 0.15 + Math.sin(tick / 3.7) * 0.1;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(x - 12, y);
  ctx.quadraticCurveTo(x - 8, y - 34 * fl, x, y - 44 * fl);
  ctx.quadraticCurveTo(x + 8, y - 34 * fl, x + 12, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.quadraticCurveTo(x - 4, y - 20 * fl, x, y - 26 * fl);
  ctx.quadraticCurveTo(x + 4, y - 20 * fl, x + 6, y);
  ctx.closePath();
  ctx.fill();
}
function drawFence(ctx, x, y) {
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(x - 26, y - 14, 52, 7);
  ctx.fillRect(x - 26, y + 2, 52, 7);
  ctx.fillStyle = '#6b4a2b';
  for (const dx of [-24, 0, 24]) ctx.fillRect(x + dx - 3, y - 20, 6, 34);
}
function drawRabbit(ctx, x, y, tick) {
  const hop = Math.abs(Math.sin(tick / 14)) * -4;
  ctx.fillStyle = '#e8ddc9';
  ctx.beginPath();
  ctx.ellipse(x, y + hop, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 10, y - 6 + hop, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ddc9';
  ctx.beginPath();
  ctx.ellipse(x + 8, y - 18 + hop, 3, 9, -0.2, 0, Math.PI * 2);
  ctx.ellipse(x + 13, y - 18 + hop, 3, 9, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(x + 13, y - 7 + hop, 1.6, 0, Math.PI * 2);
  ctx.fill();
}
function drawWolf(ctx, x, y, tick, face) {
  const bob = Math.sin(tick / 8) * 2;
  ctx.fillStyle = '#3a3f4d';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = x + Math.cos(face) * 20;
  const hy = y + Math.sin(face) * 10 + bob;
  ctx.beginPath();
  ctx.arc(hx, hy - 4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 12); ctx.lineTo(hx - 3, hy - 20); ctx.lineTo(hx, hy - 12);
  ctx.moveTo(hx + 2, hy - 12); ctx.lineTo(hx + 6, hy - 20); ctx.lineTo(hx + 9, hy - 11);
  ctx.fill();
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(face) * 4 - 2, hy - 6, 2, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(face) * 4 + 3, hy - 5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3f4d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 2 + bob);
  ctx.quadraticCurveTo(x - 34, y - 10 + bob, x - 30, y - 18 + bob);
  ctx.stroke();
}
function drawPlayer(ctx, x, y, s, tick) {
  const p = s.player;
  const hurt = p.hurtT > 0 && (tick % 6 < 3);
  ctx.save();
  if (hurt) ctx.globalAlpha = 0.6;
  // Torch glow is drawn in the light pass; body here.
  ctx.fillStyle = '#274e7d';
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 14);
  ctx.quadraticCurveTo(x - 17, y - 12, x, y - 20);
  ctx.quadraticCurveTo(x + 17, y - 12, x + 15, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c98a';
  ctx.beginPath();
  ctx.arc(x, y - 22, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#274e7d';
  ctx.beginPath();
  ctx.arc(x, y - 26, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  // Axe swing arc.
  if (p.swingT > 0) {
    const a0 = p.face - 1.1;
    const a1 = p.face + 1.1;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y - 6, 30, a0, a1);
    ctx.stroke();
    const ax = x + Math.cos(p.face) * 30;
    const ay = y - 6 + Math.sin(p.face) * 30;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(p.face) * 12, y - 6 + Math.sin(p.face) * 12);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(ax, ay, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Torch in the off hand.
  const tx = x - Math.cos(p.face) * 16;
  const ty = y - 2 - Math.sin(p.face) * 4;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 2);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  const fl = 1 + Math.sin(tick / 5) * 0.2;
  ctx.fillStyle = '#ff9a1f';
  ctx.beginPath();
  ctx.arc(tx, ty - 6, 6 * fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(tx, ty - 6, 3 * fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWorld(ctx, s, view) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  const { camX, camY } = view;
  const sky = skyAt(s.time);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(sky.top));
  grad.addColorStop(1, css(sky.bot));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun / moon.
  const sunA = Math.PI * (1 - s.time);
  const sunX = W * 0.5 + Math.cos(sunA) * W * 0.42;
  const sunY = H * 0.62 - Math.sin(sunA) * H * 0.5;
  if (s.time < 0.62) {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,210,62,0.25)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9cfdd';
    ctx.beginPath();
    ctx.arc(sunX - 7, sunY - 5, 6, 0, Math.PI * 2);
    ctx.arc(sunX + 6, sunY + 7, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars at night.
  const nf = nightFactor(s.time);
  if (nf > 0.2) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * nf})`;
    for (let i = 0; i < 70; i++) {
      const sx = hash2(i, 7) * W;
      const sy = hash2(i, 13) * H * 0.5;
      const tw = 0.5 + 0.5 * Math.sin(s.tick / 20 + i);
      ctx.globalAlpha = tw * nf;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // ---- world space ----
  ctx.save();
  ctx.translate(-camX, -camY);
  // Water around the island.
  ctx.fillStyle = '#2f6f9f';
  ctx.fillRect(camX - 40, camY - 40, W + 80, H + 80);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const wy = camY + ((i * 173 + s.tick * 0.4) % (H + 120)) - 60;
    ctx.beginPath();
    ctx.moveTo(camX - 20, wy);
    ctx.quadraticCurveTo(camX + W / 2, wy + 8, camX + W + 20, wy);
    ctx.stroke();
  }
  // Island ground.
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(40, 40, CONFIG.worldW - 80, CONFIG.worldH - 80);
  ctx.fillStyle = '#e8d29a';
  ctx.fillRect(40, 40, CONFIG.worldW - 80, 26);
  ctx.fillRect(40, CONFIG.worldH - 66, CONFIG.worldW - 80, 26);
  ctx.fillRect(40, 40, 26, CONFIG.worldH - 80);
  ctx.fillRect(CONFIG.worldW - 66, 40, 26, CONFIG.worldH - 80);
  // Grass patches and flowers (deterministic by grid hash).
  const gs = 90;
  for (let gx = 0; gx < CONFIG.worldW / gs; gx++) {
    for (let gy = 0; gy < CONFIG.worldH / gs; gy++) {
      const h = hash2(gx, gy);
      if (h < 0.3) {
        ctx.fillStyle = h < 0.15 ? '#6fb457' : '#548f3f';
        ctx.beginPath();
        ctx.ellipse(gx * gs + 45, gy * gs + 45, 34 + h * 30, 20 + h * 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.93) {
        ctx.fillStyle = ['#ff8fb3', '#ffd23e', '#ffffff'][Math.floor(h * 10) % 3];
        ctx.beginPath();
        ctx.arc(gx * gs + 30 + h * 30, gy * gs + 40, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Drifting leaves / embers (visual only, hash of tick).
  ctx.fillStyle = 'rgba(255,200,90,0.7)';
  for (let i = 0; i < 14; i++) {
    const lx = camX + ((hash2(i, 3) * W + s.tick * (0.3 + hash2(i, 5))) % W);
    const ly = camY + ((hash2(i, 11) * H + s.tick * 0.2) % H);
    ctx.fillRect(lx, ly, 3, 2);
  }
  // Entities sorted by y so nearer things overlap correctly.
  const drawables = [];
  for (const n of s.nodes) {
    if (n.hp > 0) drawables.push({ y: n.y, fn: () => {
      if (n.kind === 'tree') drawTree(ctx, n.x, n.y, s.tick, n.id);
      else if (n.kind === 'rock') drawRock(ctx, n.x, n.y);
      else drawBush(ctx, n.x, n.y, s.tick, n.id);
    } });
  }
  for (const st of s.structures) {
    drawables.push({ y: st.y, fn: () => {
      if (st.kind === 'campfire') drawCampfire(ctx, st.x, st.y, s.tick);
      else drawFence(ctx, st.x, st.y);
    } });
  }
  for (const a of s.animals) {
    drawables.push({ y: a.y, fn: () => {
      if (a.kind === 'rabbit') drawRabbit(ctx, a.x, a.y, s.tick);
      else drawWolf(ctx, a.x, a.y, s.tick, Math.atan2(s.player.y - a.y, s.player.x - a.x));
    } });
  }
  drawables.push({ y: s.player.y, fn: () => drawPlayer(ctx, s.player.x, s.player.y, s, s.tick) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Build ghost preview.
  if (view.buildMode && view.mouseWx !== undefined) {
    const ok = true;
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = ok ? '#ffd23e' : '#ff4444';
    ctx.lineWidth = 3;
    if (view.buildMode === 'campfire') {
      ctx.beginPath();
      ctx.arc(view.mouseWx, view.mouseWy, 26, 0, Math.PI * 2);
      ctx.stroke();
      drawCampfire(ctx, view.mouseWx, view.mouseWy, s.tick);
    } else {
      drawFence(ctx, view.mouseWx, view.mouseWy);
      ctx.beginPath();
      ctx.rect(view.mouseWx - 28, view.mouseWy - 22, 56, 40);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Floating event texts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  for (const e of s.events) {
    const age = s.tick - e.tick;
    const alpha = clamp(1 - age / 90, 0, 1);
    const y = e.y - age * 0.5;
    ctx.fillStyle = e.kind === 'bad' ? `rgba(255,70,70,${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.strokeStyle = `rgba(0,0,0,${alpha * 0.7})`;
    ctx.lineWidth = 3;
    ctx.strokeText(e.text, e.x, y);
    ctx.fillText(e.text, e.x, y);
  }
  ctx.restore();
  // ---- night darkness + lights (screen space) ----
  if (nf > 0.05) {
    ctx.fillStyle = `rgba(6,8,28,${0.55 * nf})`;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [];
    lights.push({ x: s.player.x - camX, y: s.player.y - camY - 6, r: CONFIG.torchLight + 40, a: 0.5 });
    for (const st of s.structures) {
      if (st.kind === 'campfire') lights.push({ x: st.x - camX, y: st.y - camY - 10, r: CONFIG.campfireLight + 60, a: 0.65 });
    }
    for (const L of lights) {
      const g = ctx.createRadialGradient(L.x, L.y, 8, L.x, L.y, L.r);
      g.addColorStop(0, `rgba(255,170,60,${L.a * nf})`);
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // ---- threat arrows: wolves outside the viewport ----
  if (isNight(s)) {
    for (const a of s.animals) {
      if (a.kind !== 'wolf') continue;
      const sx = a.x - camX;
      const sy = a.y - camY;
      if (sx > -20 && sx < W + 20 && sy > -20 && sy < H + 20) continue;
      const cx = clamp(sx, 30, W - 30);
      const cy = clamp(sy, 30, H - 30);
      const ang = Math.atan2(sy - cy, sx - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff4444';
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
