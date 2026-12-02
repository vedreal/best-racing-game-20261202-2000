// Input: keyboard and mouse, kept in one place so the game loop and the
// menus read the same state. Arrow keys and WASD drive; Space is the
// handbrake; Enter starts; R restarts; P pauses; M mutes.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    // Keys pressed since the last frame, drained by takePress: a quick tap
    // that lands between two animation frames must still register.
    pressed: new Set(),
    // Mouse position in canvas pixels, and a click queue the menus drain.
    mouseX: 0,
    mouseY: 0,
    clicks: [],
    muted: false,
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(k);
      input.pressed.add(k);
    }
    if (k === 'm' || k === 'M') input.muted = !input.muted;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    });
  });
  return input;
}

export function keyDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// True once per physical press, for edge-triggered actions (start, restart,
// pause, car select). Consumes the press so it never fires twice.
export function takePress(input, ...names) {
  for (const n of names) {
    if (input.pressed.has(n)) {
      input.pressed.delete(n);
      return true;
    }
  }
  return false;
}

export function clearPresses(input) {
  input.pressed.clear();
}

// The driving controls, as a { throttle, brake, steer, handbrake } drive.
export function readDrive(input) {
  const up = keyDown(input, 'ArrowUp', 'w', 'W');
  const down = keyDown(input, 'ArrowDown', 's', 'S');
  const left = keyDown(input, 'ArrowLeft', 'a', 'A');
  const right = keyDown(input, 'ArrowRight', 'd', 'D');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    handbrake: input.keys.has(' '),
  };
}

export function takeClick(input, x, y, w, h) {
  for (let i = 0; i < input.clicks.length; i++) {
    const c = input.clicks[i];
    if (c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h) {
      input.clicks.splice(i, 1);
      return true;
    }
  }
  return false;
}

export function clearClicks(input) {
  input.clicks.length = 0;
}
