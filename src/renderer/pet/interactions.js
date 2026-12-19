// Mouse handling: click-through on transparent areas, hover, single/double
// click, drag-to-move and the right-click menu.

const DRAG_THRESHOLD = 5; // px before a press becomes a drag
const DOUBLE_CLICK_MS = 300;

export function setupInteractions({ api, character, brain }) {
  const svg = character.svg;
  let ignoring = true;
  let hovering = false;
  let press = null;
  let dragging = false;
  let clickTimer = null;
  let lastClickAt = 0;

  const onPet = (el) => !!(el && el.closest && el.closest('#hit'));

  const setIgnore = (value) => {
    if (value === ignoring) return;
    ignoring = value;
    api.setIgnoreMouse(value);
  };

  const setHover = (value) => {
    if (value === hovering) return;
    hovering = value;
    brain.onHover(value);
  };

  // Mouse-move events are forwarded even while the window ignores clicks,
  // so we can switch click-through off only when the cursor is on Mimi.
  window.addEventListener('mousemove', (e) => {
    if (press || dragging) return;
    const over = onPet(e.target);
    setIgnore(!over);
    setHover(over);
  });

  document.documentElement.addEventListener('mouseleave', () => {
    if (press || dragging) return;
    setIgnore(true);
    setHover(false);
  });

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !onPet(e.target)) return;
    press = { x: e.clientX, y: e.clientY };
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    if (!press || dragging) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_THRESHOLD) {
      dragging = true;
      clearTimeout(clickTimer);
      clickTimer = null;
      brain.onDragStart();
      api.dragStart();
    }
  });

  const finish = (e) => {
    if (!press) return;
    const wasDragging = dragging;
    press = null;
    dragging = false;
    try { svg.releasePointerCapture(e.pointerId); } catch { /* already released */ }

    if (wasDragging) {
      api.dragEnd();
      brain.onDragEnd();
      return;
    }
    if (e.type === 'pointercancel') return;

    const now = performance.now();
    if (clickTimer && now - lastClickAt < DOUBLE_CLICK_MS) {
      clearTimeout(clickTimer);
      clickTimer = null;
      brain.onDoubleClick();
    } else {
      lastClickAt = now;
      clickTimer = setTimeout(() => {
        clickTimer = null;
        brain.onClick();
      }, DOUBLE_CLICK_MS - 40);
    }
  };

  svg.addEventListener('pointerup', finish);
  svg.addEventListener('pointercancel', finish);

  svg.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (onPet(e.target)) api.showContextMenu();
  });

  // Safety net: if focus is lost mid-drag (e.g. Alt+Tab), drop Mimi.
  window.addEventListener('blur', () => {
    if (dragging) finish({ type: 'pointercancel', pointerId: 0 });
  });
}
