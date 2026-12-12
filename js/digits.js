/* ==========================================================================
   Digits — each character lives in its own fixed-width slot and rolls
   (with a little motion blur) whenever it changes.
   ========================================================================== */

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const shape = (s) => s.replace(/\d/g, '0');

export class Digits {
  constructor(el) {
    this.el = el;
    this.value = null;
    this.cells = [];
  }

  /**
   * @param {string} str   e.g. "09:59" or "1:05:00"
   * @param {object} opt   dir: -1 = new digit falls in from above (counting down)
   *                            1 = new digit rises from below (counting up)
   */
  set(str, { dir = -1, instant = false } = {}) {
    const prev = this.value;
    const still = instant || reduced();
    if (prev === null || shape(prev) !== shape(str)) {
      this.build(str, still, dir);
    } else {
      for (let i = 0; i < str.length; i++) {
        if (str[i] !== prev[i]) this.roll(i, str[i], dir, still);
      }
    }
    this.value = str;
    this.el.dataset.len = String(str.length);
  }

  build(str, still, dir) {
    this.el.textContent = '';
    this.cells = [];
    [...str].forEach((ch, i) => {
      const cell = document.createElement('span');
      cell.className = ch === ':' ? 'dg dg--sep' : 'dg';
      cell.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.className = 'dg__c';
      inner.textContent = ch;
      if (!still) {
        inner.classList.add('is-in');
        inner.style.setProperty('--dir', String(dir));
        inner.style.animationDelay = `${i * 45}ms`;
      }
      cell.appendChild(inner);
      this.el.appendChild(cell);
      this.cells.push(cell);
    });
  }

  roll(i, ch, dir, still) {
    const cell = this.cells[i];
    if (!cell) return;
    const cur = cell.lastElementChild;
    if (still) {
      cur.textContent = ch;
      return;
    }
    cell.querySelectorAll('.is-out').forEach((n) => n.remove());
    cur.classList.remove('is-in');
    cur.style.animationDelay = '0ms';
    cur.style.setProperty('--dir', String(dir));
    cur.classList.add('is-out');
    const kill = () => cur.remove();
    cur.addEventListener('animationend', kill, { once: true });
    setTimeout(kill, 900);

    const next = document.createElement('span');
    next.className = 'dg__c is-in';
    next.style.setProperty('--dir', String(dir));
    next.textContent = ch;
    cell.appendChild(next);
  }
}
