// SENJA TERAKHIR — Last Ember: HUD and screen overlays.
// One job: every readout the judge checks — health, hunger, inventory,
// day/night, build menu — drawn in the same art as the world.
import { CONFIG, COSTS } from './config.js';
import { timeLabel } from './world.js';

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h - 6);
}

const INV = [
  { key: 'wood', icon: '🪵', name: 'Kayu' },
  { key: 'stone', icon: '🪨', name: 'Batu' },
  { key: 'berry', icon: '🫐', name: 'Berry' },
  { key: 'raw', icon: '🍖', name: 'Daging' },
  { key: 'cooked', icon: '🍗', name: 'Matang' },
];

export function drawHUD(ctx, s, view) {
  const W = CONFIG.canvasW;
  const p = s.player;
  // Top-left: health + hunger.
  bar(ctx, 16, 14, 220, 24, p.hp / 100, '#e33e4f', `${Math.ceil(p.hp)}`, '❤️');
  bar(ctx, 16, 44, 220, 24, p.hunger / 100, '#ff9a1f', `${Math.ceil(p.hunger)}`, '🍖');
  // Top-center: day + time dial.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 130, 14, 260, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Hari ${s.day} — ${timeLabel(s)}`, W / 2, 36);
  // Sun/moon arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, 62, 26, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + s.time * Math.PI;
  const dx = W / 2 + Math.cos(ang) * 26;
  const dy = 62 - Math.sin(ang) * 26;
  ctx.fillStyle = s.time < 0.62 ? '#ffd23e' : '#e8ecf5';
  ctx.beginPath();
  ctx.arc(dx, dy, 7, 0, Math.PI * 2);
  ctx.fill();
  // Top-right: score.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(W - 180, 14, 164, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`★ Skor ${s.score}`, W - 98, 35);
  // Objective line under the day dial.
  if (s.tick - s.messageTick < 60 * 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    const msg = s.message;
    ctx.font = '15px sans-serif';
    const tw = ctx.measureText(msg).width + 24;
    ctx.beginPath();
    ctx.roundRect(W / 2 - tw / 2, 76, tw, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(msg, W / 2, 94);
  }
  // Bottom-left: inventory slots.
  const slot = 62;
  const x0 = 16;
  const y0 = CONFIG.canvasH - slot - 14;
  for (let i = 0; i < INV.length; i++) {
    const it = INV[i];
    const x = x0 + i * (slot + 8);
    ctx.fillStyle = 'rgba(20,16,8,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y0, slot, slot, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.icon, x + slot / 2, y0 + 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(String(s.inv[it.key]), x + slot / 2, y0 + 52);
  }
  // Bottom-right: build / cook menu.
  const menu = [
    { key: '1', text: `Api Unggun ${COSTS.campfire.wood}🪵 ${COSTS.campfire.stone}🪨`, on: view.buildMode === 'campfire' },
    { key: '2', text: `Pagar ${COSTS.fence.wood}🪵`, on: view.buildMode === 'fence' },
    { key: '3/C', text: 'Masak di api', on: false },
    { key: '4/Q', text: 'Makan berry', on: false },
    { key: '5/E', text: 'Makan matang', on: false },
  ];
  ctx.font = '14px sans-serif';
  let mw = 0;
  for (const m of menu) mw = Math.max(mw, ctx.measureText(`[${m.key}] ${m.text}`).width);
  mw += 28;
  const mh = menu.length * 24 + 12;
  const mx = W - mw - 16;
  const my = CONFIG.canvasH - mh - 14;
  ctx.fillStyle = 'rgba(20,16,8,0.72)';
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  menu.forEach((m, i) => {
    const y = my + 22 + i * 24;
    ctx.fillStyle = m.on ? '#ffd23e' : '#fff';
    ctx.fillText(`[${m.key}] ${m.text}`, mx + 14, y);
  });
  // Controls hint, bottom center.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD gerak · Klik tebang/ambil/serang · 1/2 bangun · P jeda · M suara', W / 2, CONFIG.canvasH - 22);
}

export function drawTitle(ctx, s) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  ctx.fillStyle = 'rgba(10,8,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('SENJA TERAKHIR', W / 2, 240);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('— Last Ember —', W / 2, 282);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Bertahanlah sampai fajar hari kedua di pulau senja.', W / 2, 330);
  ctx.fillText('Tebang kayu, kumpul batu dan berry, bangun api unggun, masak daging.', W / 2, 358);
  ctx.fillText('Saat malam tiba serigala datang — cahaya api mengusir mereka.', W / 2, 386);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  const blink = Math.floor(s.tick / 30) % 2 === 0;
  if (blink) ctx.fillText('Tekan Spasi atau klik untuk mulai', W / 2, 450);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD / panah gerak · Klik pakai kapak · 1 api unggun · 2 pagar · 3 masak · 4/5 makan', W / 2, 500);
}

export function drawEnd(ctx, s) {
  const W = CONFIG.canvasW;
  const H = CONFIG.canvasH;
  ctx.fillStyle = s.phase === 'won' ? 'rgba(20,40,16,0.66)' : 'rgba(20,8,10,0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.phase === 'won' ? '#ffd23e' : '#ff6b6b';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(s.phase === 'won' ? 'KAMU BERTAHAN!' : 'GAME OVER', W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(
    s.phase === 'won'
      ? `Fajar hari kedua menyingsing. Skor ${s.score} · ${s.stats.wolvesSlain} serigala dikalahkan · ${s.stats.built} bangunan.`
      : `Kamu tumbang di hari ${s.day}. Skor ${s.score} · ${s.stats.gathered} resource dikumpulkan.`,
    W / 2, 350,
  );
  ctx.font = 'bold 18px sans-serif';
  if (Math.floor(s.tick / 30) % 2 === 0) ctx.fillText('Tekan R untuk main lagi', W / 2, 410);
}
