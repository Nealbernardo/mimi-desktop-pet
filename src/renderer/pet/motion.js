// Moves the pet window around the desktop (walking, rolling, jumping).
// The main process clamps every step to the current monitor's work area.

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

export class Motion {
  constructor(api) {
    this.api = api;
    this.speed = 1;
    this.scale = 1;
  }

  setSpeed(speed) { this.speed = speed; }
  setScale(scale) { this.scale = scale; }

  /**
   * Walk horizontally. Turns around at screen edges and sometimes on a whim.
   * @returns final direction
   */
  async walk(dir, distance, tok, { pxPerSec = 55, onTurn, turnChance = 0.0025 } = {}) {
    let remaining = distance * this.scale;
    let carry = 0;
    let last = performance.now();
    while (remaining > 0 && !tok.cancelled) {
      await frame();
      const now = performance.now();
      const dt = Math.min(50, now - last);
      last = now;
      carry += (pxPerSec * this.speed * this.scale * dt) / 1000;
      const step = Math.floor(carry);
      if (step < 1) continue;
      carry -= step;
      const r = await this.api.moveBy(dir * step, 0);
      if (r && r.blocked) return dir;
      remaining -= step;
      const hitEdge = r && ((dir < 0 && r.hitLeft) || (dir > 0 && r.hitRight));
      if (hitEdge || Math.random() < turnChance) {
        dir = -dir;
        if (onTurn) onTurn(dir);
      }
    }
    return dir;
  }

  /** Parabolic hop of the whole window by dx pixels. */
  async jump(dx, tok, { height = 70, duration = 750 } = {}) {
    const start = performance.now();
    const total = duration / this.speed;
    const h = height * this.scale;
    let px = 0;
    let py = 0;
    while (!tok.cancelled) {
      await frame();
      const t = Math.min(1, (performance.now() - start) / total);
      const x = dx * this.scale * t;
      const y = -4 * h * t * (1 - t);
      const sx = Math.round(x - px);
      const sy = Math.round(y - py);
      if (sx || sy) {
        const r = await this.api.moveBy(sx, sy);
        if (r && r.blocked) return;
        px += sx;
        py += sy;
      }
      if (t >= 1) break;
    }
  }

  /** Run in a straight line (any direction) until the window is at (tx, ty). */
  async dashTo(tx, ty, tok, { pxPerSec = 650 } = {}) {
    let x = window.screenX;
    let y = window.screenY;
    let last = performance.now();
    while (!tok.cancelled) {
      await frame();
      const now = performance.now();
      const dt = Math.min(50, now - last);
      last = now;
      const dx = tx - x;
      const dy = ty - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return true;
      const step = Math.min(dist, (pxPerSec * this.speed * dt) / 1000);
      const r = await this.api.moveBy(Math.round((dx / dist) * step), Math.round((dy / dist) * step));
      if (!r || r.blocked) return false;
      if (r.x === x && r.y === y) return false; // stuck at a screen edge
      x = r.x;
      y = r.y;
    }
    return false;
  }

  /** Run in circles around (cx, cy) for `ms` milliseconds. */
  async orbit(cx, cy, radius, ms, tok) {
    let x = window.screenX;
    let y = window.screenY;
    const start = performance.now();
    while (!tok.cancelled) {
      await frame();
      const t = (performance.now() - start) / (ms / this.speed);
      if (t >= 1) break;
      const r0 = radius * this.scale * Math.min(1, t * 4); // grow the circle smoothly
      const a = t * Math.PI * 4; // two laps
      const nx = Math.round(cx + Math.cos(a) * r0);
      const ny = Math.round(cy + Math.sin(a) * r0 * 0.6);
      const r = await this.api.moveBy(nx - x, ny - y);
      if (!r || r.blocked) return;
      x = r.x;
      y = r.y;
    }
  }
}
