// SENJA TERAKHIR — Last Ember: the pure survival simulation.
// No DOM, no canvas, no audio here: the same seed plus the same inputs
// always produce the same state, which the local test proves by running
// an autopilot twice and comparing the JSON byte for byte.
import { CONFIG, COSTS } from './config.js';
import { mulberry32, clamp, dist } from './random.js';

export function isNight(s) {
  return s.time >= 0.62 && s.time < 0.95;
}
export function isDusk(s) {
  return s.time >= 0.45 && s.time < 0.62;
}
export function timeLabel(s) {
  if (s.time < 0.45) return 'Pagi';
  if (s.time < 0.62) return 'Senja';
  if (s.time < 0.95) return 'Malam';
  return 'Fajar';
}

export function createState(seed) {
  const rng = mulberry32(seed);
  const s = {
    seed,
    tick: 0,
    time: CONFIG.startTime,
    day: 1,
    phase: 'title', // title | play | over | won
    score: 0,
    player: {
      x: CONFIG.worldW / 2, y: CONFIG.worldH / 2 + 80,
      hp: 100, hunger: 82, face: -Math.PI / 2,
      swingCd: 0, swingT: 0, hurtT: 0,
      buildMode: null,
    },
    inv: { wood: 0, stone: 0, berry: 0, raw: 0, cooked: 0 },
    nodes: [],
    animals: [],
    structures: [],
    events: [], // {x,y,text,tick,kind} floating text, deterministic
    stats: { gathered: 0, wolvesSlain: 0, built: 0, cooked: 0, eaten: 0 },
    message: 'Kumpulkan kayu dan batu sebelum malam tiba.',
    messageTick: 0,
    nightWave: 0,
    lastHit: null,
  };
  s.rng = rng;
  let id = 1;
  const farFromSpawn = (x, y) => dist(x, y, s.player.x, s.player.y) > 220;
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < 800) {
      const x = 120 + rng() * (CONFIG.worldW - 240);
      const y = 120 + rng() * (CONFIG.worldH - 240);
      if (!farFromSpawn(x, y)) continue;
      if (s.nodes.some((n) => dist(n.x, n.y, x, y) < minGap)) continue;
      s.nodes.push({ id: id++, kind, x, y, hp: kind === 'bush' ? 1 : 3, maxHp: kind === 'bush' ? 1 : 3, respawnTick: 0 });
      placed++;
    }
  };
  scatter('tree', 26, 110);
  scatter('rock', 12, 130);
  scatter('bush', 10, 120);
  for (let i = 0; i < 5; i++) {
    const x = 200 + rng() * (CONFIG.worldW - 400);
    const y = 200 + rng() * (CONFIG.worldH - 400);
    s.animals.push({ id: id++, kind: 'rabbit', x, y, hp: CONFIG.rabbitHits, tx: x, ty: y, wanderT: 0, biteCd: 0 });
  }
  return s;
}

export function findNearestNode(s, kinds) {
  let best = null;
  let bd = Infinity;
  for (const n of s.nodes) {
    if (n.hp <= 0 || (kinds && !kinds.includes(n.kind))) continue;
    const d = dist(n.x, n.y, s.player.x, s.player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best ? { node: best, d: bd } : null;
}

export function findNearestAnimal(s, kind) {
  let best = null;
  let bd = Infinity;
  for (const a of s.animals) {
    if (a.kind !== kind) continue;
    const d = dist(a.x, a.y, s.player.x, s.player.y);
    if (d < bd) { bd = d; best = a; }
  }
  return best ? { animal: best, d: bd } : null;
}

export function canAfford(s, kind) {
  const c = COSTS[kind];
  return s.inv.wood >= c.wood && s.inv.stone >= c.stone;
}

function addEvent(s, x, y, text, kind) {
  s.events.push({ x, y, text, tick: s.tick, kind: kind || 'info' });
  if (s.events.length > 12) s.events.shift();
}

function say(s, text) {
  s.message = text;
  s.messageTick = s.tick;
}

function nearestCampfire(s, x, y) {
  let best = null;
  let bd = Infinity;
  for (const st of s.structures) {
    if (st.kind !== 'campfire') continue;
    const d = dist(st.x, st.y, x, y);
    if (d < bd) { bd = d; best = st; }
  }
  return best ? { fire: best, d: bd } : null;
}

function spawnWolf(s) {
  const rng = s.rng;
  const edge = Math.floor(rng() * 4);
  let x;
  let y;
  if (edge === 0) { x = 80; y = 120 + rng() * (CONFIG.worldH - 240); }
  else if (edge === 1) { x = CONFIG.worldW - 80; y = 120 + rng() * (CONFIG.worldH - 240); }
  else if (edge === 2) { x = 120 + rng() * (CONFIG.worldW - 240); y = 80; }
  else { x = 120 + rng() * (CONFIG.worldW - 240); y = CONFIG.worldH - 80; }
  const id = 1000 + s.tick + Math.floor(rng() * 997);
  s.animals.push({ id, kind: 'wolf', x, y, hp: CONFIG.wolfHits, tx: x, ty: y, wanderT: 0, biteCd: 0 });
}

function pushOutCircles(s, e, radius, others) {
  for (const o of others) {
    const d = dist(e.x, e.y, o.x, o.y);
    const min = radius + (o.r || 26);
    if (d > 0.01 && d < min) {
      const push = (min - d) / d;
      e.x += (e.x - o.x) * push;
      e.y += (e.y - o.y) * push;
    }
  }
}

function swingAt(s, wx, wy) {
  const p = s.player;
  p.swingCd = CONFIG.swingCooldownTicks;
  p.swingT = 12;
  p.face = Math.atan2(wy - p.y, wx - p.x);
  // Prefer a target near the click; fall back to the nearest to the player.
  let target = null;
  let targetKind = null;
  const cands = [];
  for (const n of s.nodes) {
    if (n.hp > 0) cands.push({ e: n, kind: n.kind, dClick: dist(n.x, n.y, wx, wy), dPlay: dist(n.x, n.y, p.x, p.y) });
  }
  for (const a of s.animals) cands.push({ e: a, kind: a.kind, dClick: dist(a.x, a.y, wx, wy), dPlay: dist(a.x, a.y, p.x, p.y) });
  cands.sort((a, b) => (a.dClick - b.dClick));
  const nearClick = cands.find((c) => c.dClick < 130 && c.dPlay < CONFIG.interactRange);
  const nearPlayer = cands.find((c) => c.dPlay < CONFIG.interactRange);
  const pick = nearClick || nearPlayer;
  if (!pick) return;
  target = pick.e;
  targetKind = pick.kind;
  s.lastHit = { x: target.x, y: target.y, kind: targetKind, tick: s.tick };
  if (targetKind === 'tree' || targetKind === 'rock' || targetKind === 'bush') {
    target.hp -= 1;
    if (targetKind === 'tree') {
      s.inv.wood += 1;
      s.stats.gathered += 1;
      s.score += CONFIG.scorePerGather;
      addEvent(s, target.x, target.y - 30, '+1 kayu', 'good');
      if (target.hp <= 0) {
        s.inv.wood += 2;
        s.stats.gathered += 2;
        s.score += CONFIG.scorePerGather * 2;
        target.respawnTick = s.tick + 90 * 60;
        addEvent(s, target.x, target.y - 52, 'Pohon tumbang +2', 'good');
      }
    } else if (targetKind === 'rock') {
      s.inv.stone += 1;
      s.stats.gathered += 1;
      s.score += CONFIG.scorePerGather;
      addEvent(s, target.x, target.y - 30, '+1 batu', 'good');
      if (target.hp <= 0) {
        s.inv.stone += 1;
        target.respawnTick = s.tick + 90 * 60;
        addEvent(s, target.x, target.y - 52, 'Batu pecah +1', 'good');
      }
    } else {
      s.inv.berry += CONFIG.berryPerBush;
      s.stats.gathered += CONFIG.berryPerBush;
      s.score += CONFIG.scorePerGather * 2;
      target.hp = 0;
      target.respawnTick = s.tick + CONFIG.bushRegrowSec * 60;
      addEvent(s, target.x, target.y - 30, `+${CONFIG.berryPerBush} berry`, 'good');
    }
  } else if (targetKind === 'rabbit') {
    target.hp -= 1;
    target.tx = target.x + (target.x - p.x);
    target.ty = target.y + (target.y - p.y);
    addEvent(s, target.x, target.y - 26, 'Kena!', 'hit');
    if (target.hp <= 0) {
      s.inv.raw += CONFIG.meatPerRabbit;
      s.score += CONFIG.scorePerGather * 2;
      addEvent(s, target.x, target.y - 48, `+${CONFIG.meatPerRabbit} daging`, 'good');
      s.animals = s.animals.filter((a) => a !== target);
    }
  } else if (targetKind === 'wolf') {
    target.hp -= 1;
    const d = Math.max(1, dist(target.x, target.y, p.x, p.y));
    target.x += ((target.x - p.x) / d) * 26;
    target.y += ((target.y - p.y) / d) * 26;
    addEvent(s, target.x, target.y - 26, 'Kena!', 'hit');
    if (target.hp <= 0) {
      s.inv.raw += CONFIG.meatPerWolf;
      s.stats.wolvesSlain += 1;
      s.score += CONFIG.scorePerWolf;
      addEvent(s, target.x, target.y - 48, `Serigala kalah +${CONFIG.meatPerWolf} daging`, 'good');
      s.animals = s.animals.filter((a) => a !== target);
    }
  }
}

export function step(s, input) {
  if (s.phase !== 'play') return s;
  const p = s.player;
  s.tick += 1;
  // ---- clock ----
  s.time += 1 / (CONFIG.dayLengthSec * CONFIG.tickHz);
  if (s.time >= 1) {
    s.time -= 1;
    s.day += 1;
    s.nightWave = 0;
    if (s.day >= 2) {
      s.phase = 'won';
      s.score += CONFIG.scorePerDay;
      say(s, 'Fajar hari kedua — kamu bertahan hidup!');
      return s;
    }
    say(s, `Hari ${s.day} — fajar baru, kumpulkan lagi.`);
  }
  if (s.time >= 0.62 && s.nightWave === 0) {
    s.nightWave = 1;
    say(s, 'Malam tiba — serigala datang! Dekat api unggun aman.');
  }
  if (s.time >= 0.8 && s.nightWave === 1) s.nightWave = 2;
  // ---- hunger / starvation ----
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec / CONFIG.tickHz);
  if (p.hunger <= 0) p.hp -= CONFIG.starveDamagePerSec / CONFIG.tickHz;
  if (p.swingCd > 0) p.swingCd -= 1;
  if (p.swingT > 0) p.swingT -= 1;
  if (p.hurtT > 0) p.hurtT -= 1;
  // ---- movement ----
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx !== 0 || my !== 0) {
    const len = Math.sqrt(mx * mx + my * my);
    p.x += (mx / len) * CONFIG.playerSpeed;
    p.y += (my / len) * CONFIG.playerSpeed;
    p.face = Math.atan2(my, mx);
  }
  p.x = clamp(p.x, 50, CONFIG.worldW - 50);
  p.y = clamp(p.y, 50, CONFIG.worldH - 50);
  const solids = [];
  for (const st of s.structures) solids.push({ x: st.x, y: st.y, r: st.kind === 'campfire' ? 30 : 24 });
  for (const n of s.nodes) {
    if (n.hp > 0 && n.kind !== 'bush') solids.push({ x: n.x, y: n.y, r: 26 });
  }
  pushOutCircles(s, p, CONFIG.playerRadius, solids);
  // ---- actions ----
  if (input.use && p.swingCd <= 0) swingAt(s, input.use.x, input.use.y);
  if (input.build && p.buildMode !== null) {
    const kind = p.buildMode;
    const at = input.build;
    if (canAfford(s, kind) && dist(at.x, at.y, p.x, p.y) < 170) {
      const c = COSTS[kind];
      s.inv.wood -= c.wood;
      s.inv.stone -= c.stone;
      s.structures.push({ id: 500 + s.tick, kind, x: at.x, y: at.y, hp: kind === 'fence' ? 30 : 999, lit: kind === 'campfire' });
      s.stats.built += 1;
      s.score += CONFIG.scorePerBuild;
      say(s, kind === 'campfire' ? 'Api unggun menyala — cahaya mengusir serigala.' : 'Pagar kayu berdiri.');
      addEvent(s, at.x, at.y - 30, kind === 'campfire' ? 'Api unggun!' : 'Pagar!', 'good');
    }
    p.buildMode = null;
  }
  if (input.cook) {
    const near = nearestCampfire(s, p.x, p.y);
    if (near && near.d < CONFIG.cookRange && s.inv.raw > 0) {
      s.inv.raw -= 1;
      s.inv.cooked += 1;
      s.stats.cooked += 1;
      s.score += 5;
      addEvent(s, p.x, p.y - 34, 'Daging matang +1', 'good');
    }
  }
  if (input.eat === 'berry' && s.inv.berry > 0) {
    s.inv.berry -= 1;
    p.hunger = Math.min(CONFIG.hungerMax, p.hunger + CONFIG.berryHunger);
    s.stats.eaten += 1;
    addEvent(s, p.x, p.y - 34, '+lapar', 'good');
  }
  if (input.eat === 'cooked' && s.inv.cooked > 0) {
    s.inv.cooked -= 1;
    p.hunger = Math.min(CONFIG.hungerMax, p.hunger + CONFIG.cookedHunger);
    p.hp = Math.min(100, p.hp + CONFIG.cookedHeal);
    s.stats.eaten += 1;
    addEvent(s, p.x, p.y - 34, 'Kenyang + sehat', 'good');
  }
  // ---- regrow ----
  for (const n of s.nodes) {
    if (n.hp <= 0 && n.respawnTick > 0 && s.tick >= n.respawnTick) {
      n.hp = n.maxHp;
      n.respawnTick = 0;
    }
  }
  // ---- wolves ----
  const night = isNight(s);
  const wolfCount = s.animals.filter((a) => a.kind === 'wolf').length;
  if (night && s.nightWave >= 1 && wolfCount < Math.min(CONFIG.maxWolvesNight, 1 + s.nightWave)) {
    spawnWolf(s);
  }
  for (const a of [...s.animals]) {
    if (a.kind === 'rabbit') {
      a.wanderT -= 1;
      const pd = dist(a.x, a.y, p.x, p.y);
      if (pd < CONFIG.rabbitFleeRange) {
        a.tx = a.x + (a.x - p.x) * 2;
        a.ty = a.y + (a.y - p.y) * 2;
        a.wanderT = 30;
      } else if (a.wanderT <= 0) {
        a.tx = a.x + (s.rng() - 0.5) * 300;
        a.ty = a.y + (s.rng() - 0.5) * 300;
        a.wanderT = 90 + Math.floor(s.rng() * 90);
      }
      const d = dist(a.x, a.y, a.tx, a.ty);
      if (d > 4) {
        a.x += ((a.tx - a.x) / d) * CONFIG.rabbitSpeed;
        a.y += ((a.ty - a.y) / d) * CONFIG.rabbitSpeed;
      }
      a.x = clamp(a.x, 50, CONFIG.worldW - 50);
      a.y = clamp(a.y, 50, CONFIG.worldH - 50);
    } else if (a.kind === 'wolf') {
      if (a.biteCd > 0) a.biteCd -= 1;
      const pd = dist(a.x, a.y, p.x, p.y);
      if (!night) {
        // Dawn chases the wolves off the island.
        const cx = CONFIG.worldW / 2;
        const cy = CONFIG.worldH / 2;
        const d = Math.max(1, dist(a.x, a.y, cx, cy));
        a.x += ((a.x - cx) / d) * CONFIG.wolfSpeed;
        a.y += ((a.y - cy) / d) * CONFIG.wolfSpeed;
        if (a.x < 60 || a.x > CONFIG.worldW - 60 || a.y < 60 || a.y > CONFIG.worldH - 60) {
          s.animals = s.animals.filter((w) => w !== a);
        }
        continue;
      }
      if (pd < CONFIG.wolfChaseRange) {
        let nx = a.x + ((p.x - a.x) / Math.max(1, pd)) * CONFIG.wolfSpeed;
        let ny = a.y + ((p.y - a.y) / Math.max(1, pd)) * CONFIG.wolfSpeed;
        // Campfire light holds the wolves back: they pace its edge.
        let blocked = false;
        for (const st of s.structures) {
          if (st.kind !== 'campfire') continue;
          if (dist(nx, ny, st.x, st.y) < CONFIG.wolfKeepOut) { blocked = true; break; }
        }
        if (!blocked) {
          a.x = nx;
          a.y = ny;
        } else {
          // Slide sideways along the firelight edge.
          const ang = Math.atan2(a.y - p.y, a.x - p.x) + 0.06;
          a.x += Math.cos(ang) * CONFIG.wolfSpeed * 0.6;
          a.y += Math.sin(ang) * CONFIG.wolfSpeed * 0.6;
        }
        const near = nearestCampfire(s, p.x, p.y);
        const playerLit = near && near.d < CONFIG.campfireLight;
        if (pd < CONFIG.wolfAttackRange && a.biteCd <= 0 && !playerLit) {
          a.biteCd = CONFIG.wolfBiteCooldownTicks;
          p.hp -= CONFIG.wolfBiteDamage;
          p.hurtT = 18;
          // The wolf backs off after a bite, giving the player time to react.
          a.x += ((a.x - p.x) / Math.max(1, pd)) * 44;
          a.y += ((a.y - p.y) / Math.max(1, pd)) * 44;
          addEvent(s, p.x, p.y - 34, `-${CONFIG.wolfBiteDamage} digigit!`, 'bad');
          say(s, 'Serigala menggigit! Dekat api unggun atau lawan dengan kapak.');
        }
      } else {
        a.wanderT -= 1;
        if (a.wanderT <= 0) {
          a.tx = p.x + (s.rng() - 0.5) * 400;
          a.ty = p.y + (s.rng() - 0.5) * 400;
          a.wanderT = 120;
        }
        const d = Math.max(1, dist(a.x, a.y, a.tx, a.ty));
        a.x += ((a.tx - a.x) / d) * CONFIG.wolfSpeed * 0.5;
        a.y += ((a.ty - a.y) / d) * CONFIG.wolfSpeed * 0.5;
      }
      pushOutCircles(s, a, 16, solids);
      a.x = clamp(a.x, 50, CONFIG.worldW - 50);
      a.y = clamp(a.y, 50, CONFIG.worldH - 50);
    }
  }
  // ---- death ----
  if (p.hp <= 0) {
    p.hp = 0;
    s.phase = 'over';
    say(s, 'Kamu tumbang di pulau senja...');
  }
  s.events = s.events.filter((e) => s.tick - e.tick < 90);
  return s;
}

// A plain-JSON snapshot for the determinism test (functions excluded).
export function snapshot(s) {
  const { rng, ...rest } = s;
  return JSON.parse(JSON.stringify(rest));
}
