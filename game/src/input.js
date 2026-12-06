// Input: keyboard and mouse, kept as plain state.
// One small job: track which keys are held, which were just pressed, and
// where the mouse is — the game reads this, it never reads events directly.
export function freshInput() {
  return {
    up: false, down: false, left: false, right: false,
    interact: false,        // E held
    interactPressed: false, // E tapped this frame
    mouseX: 0, mouseY: 0,
    mousePressed: false,
    anyKey: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input[mapped] = true;
      e.preventDefault();
    } else if (e.code === 'KeyE') {
      if (!input.interact) input.interactPressed = true;
      input.interact = true;
      e.preventDefault();
    } else if (['KeyP', 'KeyM', 'KeyR', 'Enter', 'Space'].includes(e.code)) {
      onKey(e.code);
      e.preventDefault();
    }
    input.anyKey = true;
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
    else if (e.code === 'KeyE') input.interact = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.interact = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.mousePressed = true;
    input.anyKey = true;
  });
}

// Call once per frame after the game has read the edge flags.
export function endFrame(input) {
  input.interactPressed = false;
  input.mousePressed = false;
}
