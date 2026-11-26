// Keyboard and mouse state. The game reads held keys each frame; one-shot actions (start, restart, pause)
// are latched so a single press is never read twice.

export function createInput() {
  const held = new Set();
  const latched = new Set();
  const mouse = { x: 0.5, down: false };

  const latchFor = (code) => {
    if (code === 'Enter') latched.add('start');
    if (code === 'KeyR') latched.add('restart');
    if (code === 'KeyP') latched.add('pause');
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) latchFor(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  window.addEventListener('mousemove', (e) => {
    const rect = document.body.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) / Math.max(1, rect.width);
  });
  window.addEventListener('mousedown', () => {
    mouse.down = true;
    latched.add('start');
  });
  window.addEventListener('mouseup', () => (mouse.down = false));

  return {
    held,
    mouse,
    // Reads and clears a one-shot action.
    take(action) {
      const had = latched.has(action);
      latched.delete(action);
      return had;
    },
    axis(negativeCodes, positiveCodes) {
      let v = 0;
      if (negativeCodes.some((c) => held.has(c))) v -= 1;
      if (positiveCodes.some((c) => held.has(c))) v += 1;
      return v;
    },
  };
}
