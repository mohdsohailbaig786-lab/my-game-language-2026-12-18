// On-screen controls for the playground, for phones and touch screens.
// The buttons send the same key names the keyboard sends (ArrowLeft, Space, Enter, ...), so a
// program cannot tell a finger from a key. Plain DOM, no library, and no browser globals at
// import time, so the tests can run them with a small DOM stand-in in Node.

// Every key a button sends. "Jump / Fire" sends Space, which the examples use for jump and fire.
export const BUTTONS = [
  { label: 'Left', key: 'ArrowLeft' },
  { label: 'Right', key: 'ArrowRight' },
  { label: 'Up', key: 'ArrowUp' },
  { label: 'Down', key: 'ArrowDown' },
  { label: 'Jump / Fire', key: 'Space' },
  { label: 'Enter', key: 'Enter' },
];

// Smallest size of a touch target, in CSS pixels (the usual touch guideline).
export const MIN_TOUCH_PX = 44;

// Saved on this device. Stored as "1" (on) or "0" (off).
export const PREF_MUTED = 'mirza-muted';

// Reads a yes/no setting from storage. Missing storage or a refused read gives false.
export function readFlag(storage, key) {
  try {
    return storage ? storage.getItem(key) === '1' : false;
  } catch {
    return false;
  }
}

export function writeFlag(storage, key, on) {
  try {
    if (storage) storage.setItem(key, on ? '1' : '0');
  } catch {
    // Saving is optional: the setting then lasts only until the page is closed.
  }
}

// Where a finger or mouse point lands on the game canvas, in canvas pixels. box is the canvas's
// position on the screen: left and top from getBoundingClientRect, borderLeft and borderTop from
// clientLeft and clientTop (the canvas border, which the drawing does not cover), and clientWidth
// and clientHeight (the size inside the border). Missing parts count as zero, or as the full size.
export function canvasPoint(clientX, clientY, box, size) {
  const w = box.clientWidth || box.width;
  const h = box.clientHeight || box.height;
  const x = ((clientX - box.left - (box.borderLeft || 0)) * size.width) / w;
  const y = ((clientY - box.top - (box.borderTop || 0)) * size.height) / h;
  return { x, y };
}

// Follows one finger or the mouse on a surface. The first pointer that goes down is the one that
// counts. Other pointers are ignored until it lifts, so a second finger cannot jerk the aim.
export class PointerTracker {
  constructor() {
    this.id = null;
    this.down = false;
    this.x = 0;
    this.y = 0;
  }

  // Returns true when this pointer became the active one.
  start(id, x, y) {
    if (this.down) return false;
    this.id = id;
    this.down = true;
    this.x = x;
    this.y = y;
    return true;
  }

  // Returns true when the active pointer moved.
  move(id, x, y) {
    if (!this.down || id !== this.id) return false;
    this.x = x;
    this.y = y;
    return true;
  }

  // Returns true when the active pointer lifted (or was cancelled).
  end(id) {
    if (!this.down || id !== this.id) return false;
    this.down = false;
    this.id = null;
    return true;
  }

  // Forgets the active pointer. Used when focus is lost, since its end event may never come.
  reset() {
    this.id = null;
    this.down = false;
  }
}

// Keeps a button's pointer on the button while the finger is down, so sliding off it does not
// let go of the key early. Old or stub elements without capture are simply left alone.
function captureOn(btn, e) {
  if (!e || e.pointerId === undefined || typeof btn.setPointerCapture !== 'function') return;
  try {
    btn.setPointerCapture(e.pointerId);
  } catch {
    // Capture can be refused (for example when the pointer already ended); the button still works.
  }
}

function sizeTarget(el) {
  el.style.minWidth = `${MIN_TOUCH_PX}px`;
  el.style.minHeight = `${MIN_TOUCH_PX}px`;
  el.style.touchAction = 'none';
}

// Builds the buttons inside `root`. handlers:
//   press(key) and release(key): called on touch start and touch end, for the key buttons
//   togglePause() and toggleMute(): called on a tap of the Pause or Sound button
// Returns { pauseButton, muteButton, setPaused(on), setMuted(on), buttonFor(key) }.
// The caller keeps the paused and muted state; this only shows it.
export function mountControls(doc, root, handlers) {
  const keyButtons = new Map();

  for (const { label, key } of BUTTONS) {
    const btn = doc.createElement('button');
    btn.textContent = label;
    btn.setAttribute('data-key', key);
    sizeTarget(btn);
    const down = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      captureOn(btn, e);
      handlers.press(key);
    };
    const up = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      handlers.release(key);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('contextmenu', (e) => e && e.preventDefault && e.preventDefault());
    keyButtons.set(key, btn);
    root.appendChild(btn);
  }

  const pauseButton = doc.createElement('button');
  pauseButton.textContent = 'Pause';
  pauseButton.setAttribute('aria-pressed', 'false');
  sizeTarget(pauseButton);
  pauseButton.addEventListener('click', () => handlers.togglePause());
  root.appendChild(pauseButton);

  const muteButton = doc.createElement('button');
  muteButton.textContent = 'Sound on';
  muteButton.setAttribute('aria-pressed', 'false');
  sizeTarget(muteButton);
  muteButton.addEventListener('click', () => handlers.toggleMute());
  root.appendChild(muteButton);

  return {
    pauseButton,
    muteButton,
    buttonFor: (key) => keyButtons.get(key) || null,
    setPaused(on) {
      pauseButton.textContent = on ? 'Resume' : 'Pause';
      pauseButton.setAttribute('aria-pressed', on ? 'true' : 'false');
    },
    setMuted(on) {
      muteButton.textContent = on ? 'Sound off' : 'Sound on';
      muteButton.setAttribute('aria-pressed', on ? 'true' : 'false');
    },
  };
}
