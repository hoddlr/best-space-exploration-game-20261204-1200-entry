// Keyboard and mouse input for ARUNIKA. Keys are tracked by code so layouts do not
// matter; `pressed` fires once per key-down for menus and one-shot actions.

const heldKeys = new Set();
const pressedKeys = new Set();
let mouseX = 0;
let mouseY = 0;
let mouseClicked = false;
let mouseDown = false;

const KEY_ALIASES = {
  ArrowUp: 'KeyW',
  ArrowDown: 'KeyS',
  ArrowLeft: 'KeyA',
  ArrowRight: 'KeyD',
};

function normalise(code) {
  return KEY_ALIASES[code] || code;
}

export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    const code = normalise(event.code);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (!heldKeys.has(code)) pressedKeys.add(code);
    heldKeys.add(code);
  });
  window.addEventListener('keyup', (event) => {
    heldKeys.delete(normalise(event.code));
  });
  window.addEventListener('blur', () => {
    heldKeys.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
    mouseDown = true;
    mouseClicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
}

export function keyHeld(code) {
  return heldKeys.has(code);
}

export function keyPressed(code) {
  return pressedKeys.has(code);
}

export function consumeClick() {
  const clicked = mouseClicked;
  mouseClicked = false;
  return clicked;
}

export function isMouseDown() {
  return mouseDown;
}

export function mousePosition() {
  return { x: mouseX, y: mouseY };
}

/** A clickable rectangle: true when the mouse just clicked inside it. */
export function clickedIn(rect) {
  if (!mouseClicked) return false;
  return mouseX >= rect.x && mouseX <= rect.x + rect.w && mouseY >= rect.y && mouseY <= rect.y + rect.h;
}

/** Clear one-shot presses at the end of each frame. */
export function endFrameInput() {
  pressedKeys.clear();
  mouseClicked = false;
}

/** Forget all held keys (mode change, pause). */
export function clearInput() {
  heldKeys.clear();
  pressedKeys.clear();
  mouseDown = false;
  mouseClicked = false;
}
