// Local determinism + sanity test for SENJA TERAKHIR (not part of the game).
// Run: node test-sim.mjs — exits 0 only when two autopilot runs from the
// same seed agree tick by tick and the autopilot actually gathers, builds
// and survives into the night.
import { createState, step, snapshot, findNearestNode, findNearestAnimal, isNight } from './game/src/world.js';
import { CONFIG } from './game/src/config.js';

function autopilot(s) {
  // Policy: chop the nearest tree until we can afford a campfire, build it,
  // then gather berries and chop more; eat a berry when hungry. At night,
  // fall back to the campfire light and fight any wolf that comes close —
  // the intended survival strategy.
  for (let t = 0; t < 60 * 200; t++) {
    const p = s.player;
    const input = { up: false, down: false, left: false, right: false, use: null, build: null, cook: false, eat: null };
    if (s.phase !== 'play') break;
    if (p.hunger < 40 && s.inv.berry > 0) input.eat = 'berry';
    const fire = s.structures.find((st) => st.kind === 'campfire');
    if (isNight(s) && fire) {
      const wolf = findNearestAnimal(s, 'wolf');
      if (wolf && wolf.d < CONFIG.interactRange - 10) {
        input.use = { x: wolf.animal.x, y: wolf.animal.y };
        step(s, input);
        continue;
      }
      const fd = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (fd > 120) {
        const dx = fire.x - p.x;
        const dy = fire.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        input.right = dx / len > 0.4;
        input.left = dx / len < -0.4;
        input.down = dy / len > 0.4;
        input.up = dy / len < -0.4;
        step(s, input);
        continue;
      }
      step(s, input);
      continue;
    }
    const fireBuilt = s.structures.some((st) => st.kind === 'campfire');
    if (!fireBuilt && s.inv.wood >= 5 && s.inv.stone >= 3) {
      input.build = { x: p.x + 60, y: p.y - 40 };
      p.buildMode = 'campfire';
      step(s, input);
      continue;
    }
    const want = !fireBuilt
      ? (s.inv.wood < 5 ? 'tree' : 'rock')
      : (s.inv.berry < 2 ? 'bush' : 'tree');
    const near = findNearestNode(s, [want]);
    if (near && near.d < CONFIG.interactRange - 10) {
      input.use = { x: near.node.x, y: near.node.y };
    } else if (near) {
      const dx = near.node.x - p.x;
      const dy = near.node.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      input.right = dx / len > 0.4;
      input.left = dx / len < -0.4;
      input.down = dy / len > 0.4;
      input.up = dy / len < -0.4;
    }
    step(s, input);
  }
  return s;
}

function run(seed) {
  const s = createState(seed);
  s.phase = 'play';
  autopilot(s);
  return snapshot(s);
}

const failures = [];
const a = run(7);
const b = run(7);
const ja = JSON.stringify(a);
const jb = JSON.stringify(b);
if (ja !== jb) failures.push('autopilot runs differ between identical seeds');
if (a.stats.gathered < 5) failures.push(`too little gathered: ${a.stats.gathered}`);
if (a.inv.wood + a.stats.built * 5 < 5) failures.push('never gathered enough wood');
if (!a.structures.some((st) => st.kind === 'campfire')) failures.push('autopilot never built a campfire');
if (a.day < 1 || a.time < 0.6) failures.push(`never reached night: day ${a.day} time ${a.time.toFixed(2)}`);
if (a.phase === 'over') failures.push('autopilot died at night — firelight strategy must keep it alive');
if (a.player.hp <= 0) failures.push('autopilot hp hit 0');
const wolves = a.animals.filter((an) => an.kind === 'wolf').length;
console.log(`seed 7: day ${a.day} time ${a.time.toFixed(2)} score ${a.score} gathered ${a.stats.gathered} wood ${a.inv.wood} stone ${a.inv.stone} berry ${a.inv.berry} wolvesAlive ${wolves} hp ${Math.round(a.player.hp)} hunger ${Math.round(a.player.hunger)}`);
if (failures.length) {
  console.error('FAIL:', failures.join(' | '));
  process.exit(1);
}
console.log('ALL OK: deterministic, gathers, builds campfire, reaches night');
