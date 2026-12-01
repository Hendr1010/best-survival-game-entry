// SENJA TERAKHIR — Last Ember: keyboard + mouse input.
// One job: turn raw browser events into one plain input object per tick.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    use: null, // {x, y} world coordinates of the latest click, consumed by main
    build: null, // {x, y} world coordinates of a placement click
    cook: false, eat: null, // 'berry' | 'cooked', consumed by main
    buildKey: null, // 'campfire' | 'fence' | null, set by number keys
    pausePressed: false, mutePressed: false, restartPressed: false,
    startPressed: false,
    mouse: { x: 0, y: 0, wx: 0, wy: 0 },
  };

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    const dir = keyMap[e.code];
    if (dir) input[dir] = true;
    if (e.code === 'Digit1') input.buildKey = 'campfire';
    if (e.code === 'Digit2') input.buildKey = 'fence';
    if (e.code === 'Digit3') input.cook = true;
    if (e.code === 'Digit4') input.eat = 'berry';
    if (e.code === 'Digit5') input.eat = 'cooked';
    if (e.code === 'KeyC') input.cook = true;
    if (e.code === 'KeyQ') input.eat = 'berry';
    if (e.code === 'KeyE') input.eat = 'cooked';
    if (e.code === 'KeyP') input.pausePressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'Space' || e.code === 'Enter') input.startPressed = true;
    if (e.code === 'Escape') input.buildKey = null;
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    const dir = keyMap[e.code];
    if (dir) {
      // Stay held only while another key for the same direction is down.
      input[dir] = [...keys].some((k) => keyMap[k] === dir);
    }
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  }
  function onMouseDown(e) {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
    input._click = { x: input.mouse.x, y: input.mouse.y };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  return input;
}

// Read the click once: main.js converts screen -> world, then clears it.
export function takeClick(input) {
  const c = input._click || null;
  input._click = null;
  return c;
}

// One-shot flags, cleared after the tick that reads them.
export function clearOneShots(input) {
  input.cook = false;
  input.eat = null;
  input.pausePressed = false;
  input.mutePressed = false;
  input.restartPressed = false;
  input.startPressed = false;
}
