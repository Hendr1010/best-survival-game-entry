// SENJA TERAKHIR — Last Ember: game loop and screen flow.
// One job: boot the canvas, run the fixed-timestep simulation, and hand
// the state to the renderer. Shot mode (?shot=) stages one frozen scene
// for screenshots and raises window.__shotReady when it is drawn.
import { CONFIG } from './config.js';
import { createState, step } from './world.js';
import { createInput, takeClick, clearOneShots } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawEnd } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');
const audio = createAudio();
const input = createInput(canvas);

let staged = null;
let state = null;
let view = { buildMode: null, mouseWx: 0, mouseWy: 0 };
let paused = false;
let frames = 0;

if (shotName) {
  staged = stageShot(shotName, seed);
  state = staged.state;
  view = staged.view;
} else {
  state = createState(seed);
}

function camera() {
  const camX = Math.max(0, Math.min(CONFIG.worldW - CONFIG.canvasW, state.player.x - CONFIG.canvasW / 2));
  const camY = Math.max(0, Math.min(CONFIG.worldH - CONFIG.canvasH, state.player.y - CONFIG.canvasH / 2));
  return { camX, camY };
}

let prevHp = state.player.hp;
let prevWood = state.inv.wood;
let prevStone = state.inv.stone;
let prevCooked = state.inv.cooked;
let prevBuilt = state.stats.built;

function soundEffects() {
  if (state.player.hp < prevHp) audio.bite();
  if (state.inv.wood > prevWood || state.inv.stone > prevStone) audio.pickup();
  if (state.inv.cooked > prevCooked) audio.cook();
  if (state.stats.built > prevBuilt) audio.build();
  prevHp = state.player.hp;
  prevWood = state.inv.wood;
  prevStone = state.inv.stone;
  prevCooked = state.inv.cooked;
  prevBuilt = state.stats.built;
}

function render() {
  const { camX, camY } = camera();
  view.mouseWx = input.mouse.x + camX;
  view.mouseWy = input.mouse.y + camY;
  ctx.clearRect(0, 0, CONFIG.canvasW, CONFIG.canvasH);
  drawWorld(ctx, state, { camX, camY, buildMode: view.buildMode, mouseWx: view.mouseWx, mouseWy: view.mouseWy });
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'over' || state.phase === 'won') { drawHUD(ctx, state, view); drawEnd(ctx, state); }
  else drawHUD(ctx, state, view);
  if (paused && state.phase === 'play') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, CONFIG.canvasW, CONFIG.canvasH);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Jeda — tekan P untuk lanjut', CONFIG.canvasW / 2, CONFIG.canvasH / 2);
  }
}

function tickInput() {
  // Number keys choose a build; Escape cancels.
  if (input.buildKey) {
    state.player.buildMode = input.buildKey;
    view.buildMode = input.buildKey;
    input.buildKey = null;
  }
  const click = takeClick(input);
  if (click) {
    audio.unlock();
    const { camX, camY } = camera();
    const wx = click.x + camX;
    const wy = click.y + camY;
    if (state.phase === 'title') {
      state.phase = 'play';
      audio.startFireLoop();
    } else if (state.phase === 'play') {
      if (view.buildMode) input.build = { x: wx, y: wy };
      else input.use = { x: wx, y: wy };
    }
  }
  if (input.startPressed) {
    audio.unlock();
    if (state.phase === 'title') { state.phase = 'play'; audio.startFireLoop(); }
    input.startPressed = false;
  }
  if (input.pausePressed) { paused = !paused; input.pausePressed = false; }
  if (input.mutePressed) { audio.toggleMute(); input.mutePressed = false; }
  if (input.restartPressed) {
    const keepSeed = state.seed;
    state = createState(keepSeed);
    state.phase = 'play';
    paused = false;
    prevHp = 100; prevWood = 0; prevStone = 0; prevCooked = 0; prevBuilt = 0;
    input.restartPressed = false;
  }
}

let last = performance.now();
let acc = 0;
const STEP_MS = 1000 / CONFIG.tickHz;

function frame(now) {
  requestAnimationFrame(frame);
  frames += 1;
  if (shotName) {
    // Frozen staged scene: advance the visual clock only, never the sim.
    state.tick += 1;
    render();
    if (frames >= 3) window.__shotReady = true;
    return;
  }
  tickInput();
  const dt = Math.min(100, now - last);
  last = now;
  if (!paused) {
    acc += dt;
    let n = 0;
    while (acc >= STEP_MS && n < 5) {
      const simInput = {
        up: input.up, down: input.down, left: input.left, right: input.right,
        use: input.use, build: input.build, cook: input.cook, eat: input.eat,
      };
      step(state, simInput);
      input.use = null;
      input.build = null;
      acc -= STEP_MS;
      n += 1;
      if (state.phase === 'over' || state.phase === 'won') {
        if (state.phase === 'won') audio.win(); else audio.lose();
        audio.stopFireLoop();
        break;
      }
    }
    if (n === 5) acc = 0;
    soundEffects();
    view.buildMode = state.player.buildMode;
  }
  clearOneShots(input);
  render();
}

window.__game = { get state() { return state; } };
requestAnimationFrame(frame);
