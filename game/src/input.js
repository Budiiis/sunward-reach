// Keyboard and mouse input manager for smooth movement, sprinting, hotkeys, and canvas aiming.

export function createInput(canvas, callbacks) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
  };

  function recomputeAxes() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
    recomputeAxes();

    if (callbacks?.onKey) {
      callbacks.onKey(e.code, e.key);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    recomputeAxes();
  });

  window.addEventListener('blur', () => {
    keys.clear();
    state.mouseDown = false;
    recomputeAxes();
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
    state.mouseDown = true;
    if (callbacks?.onCanvasClick) {
      callbacks.onCanvasClick(state.mouseX, state.mouseY);
    }
  });

  window.addEventListener('pointerup', () => {
    state.mouseDown = false;
  });

  return state;
}
