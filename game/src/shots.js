// SENJA TERAKHIR — Last Ember: staged states for the screenshots.
// One job: build the exact world each screenshot shows — day gather,
// dusk build, night threat, and the title — from the real simulation
// state, so every screenshot is a true render of the game's own code.
import { createState } from './world.js';
import { CONFIG } from './config.js';

function campNearPlayer(s, dx, dy) {
  const x = s.player.x + dx;
  const y = s.player.y + dy;
  s.structures.push({ id: 900, kind: 'campfire', x, y, hp: 999, lit: true });
  return { x, y };
}
function fenceNear(s, dx, dy) {
  s.structures.push({ id: 901, kind: 'fence', x: s.player.x + dx, y: s.player.y + dy, hp: 30, lit: false });
}
function wolfAt(s, x, y) {
  s.animals.push({ id: 950 + s.animals.length, kind: 'wolf', x, y, hp: 3, tx: x, ty: y, wanderT: 0, biteCd: 0 });
}

// Returns { state, view } for a shot name. Unknown names fall back to 'play'.
export function stageShot(name, seed) {
  const s = createState(seed || 1);
  s.tick = 600; // fixed flame/flicker pose, identical every run
  const p = s.player;
  const view = { buildMode: null, mouseWx: 0, mouseWy: 0 };
  if (name === 'start') {
    s.phase = 'title';
    s.time = 0.32;
    s.inv = { wood: 6, stone: 4, berry: 3, raw: 0, cooked: 0 };
    campNearPlayer(s, 150, -40);
    fenceNear(s, 120, 60);
    fenceNear(s, 190, 40);
    return { state: s, view };
  }
  s.phase = 'play';
  if (name === 'gather') {
    s.time = 0.25;
    s.inv = { wood: 6, stone: 4, berry: 3, raw: 0, cooked: 0 };
    // Stand the player beside the tree nearest the island centre, so the
    // scene frames the world instead of the north shore.
    const trees = s.nodes.filter((n) => n.kind === 'tree');
    trees.sort((a, b) => Math.hypot(a.x - 1200, a.y - 800) - Math.hypot(b.x - 1200, b.y - 800));
    const tree = trees[0];
    if (tree) {
      p.x = tree.x - 70;
      p.y = tree.y + 30;
      p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
      p.swingT = 8;
      p.swingCd = 10;
      s.lastHit = { x: tree.x, y: tree.y, kind: 'tree', tick: s.tick };
      s.events.push({ x: tree.x, y: tree.y - 30, text: '+1 kayu', tick: s.tick - 6, kind: 'good' });
    }
    const rabbit = s.animals.find((a) => a.kind === 'rabbit');
    if (rabbit) { rabbit.x = p.x + 190; rabbit.y = p.y - 90; }
    return { state: s, view };
  }
  if (name === 'build') {
    s.time = 0.6; // dusk: orange sky, firelight starting to matter
    s.inv = { wood: 9, stone: 5, berry: 2, raw: 1, cooked: 0 };
    const fire = campNearPlayer(s, 140, -30);
    fenceNear(s, 110, 70);
    fenceNear(s, 180, 60);
    view.buildMode = 'fence';
    view.mouseWx = p.x + 190;
    view.mouseWy = p.y + 40;
    p.face = Math.atan2(fire.y - p.y, fire.x - p.x);
    s.message = 'Pilih pagar (2), lalu klik untuk membangun.';
    s.messageTick = s.tick;
    return { state: s, view };
  }
  if (name === 'night') {
    s.time = 0.85; // deep night
    s.inv = { wood: 4, stone: 2, berry: 1, raw: 2, cooked: 1 };
    p.hp = 62;
    p.hunger = 48;
    p.hurtT = 12;
    const fire = campNearPlayer(s, 130, -50);
    fenceNear(s, 90, 80);
    // Wolves pacing just outside the firelight.
    wolfAt(s, fire.x - 230, fire.y + 60);
    wolfAt(s, fire.x + 240, fire.y - 40);
    wolfAt(s, fire.x + 60, fire.y + 250);
    p.face = Math.atan2(fire.y + 60 - p.y, fire.x - 230 - p.x);
    s.events.push({ x: p.x, y: p.y - 34, text: '-8 digigit!', tick: s.tick - 12, kind: 'bad' });
    s.message = 'Malam tiba — serigala datang! Dekat api unggun aman.';
    s.messageTick = s.tick;
    return { state: s, view };
  }
  // Default: plain midday play.
  s.time = 0.25;
  return { state: s, view };
}

export const SHOT_NAMES = ['start', 'gather', 'build', 'night'];
