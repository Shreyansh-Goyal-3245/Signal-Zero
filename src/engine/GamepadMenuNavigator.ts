import { scoreSpatialFocusCandidate, type NavDirection } from './gamepadMath';

const REPEAT_INITIAL_DELAY_SEC = 0.34;
const REPEAT_INTERVAL_SEC = 0.135;
const STICK_NAV_THRESHOLD = 0.48;

export class GamepadMenuNavigator {
  private activeNavDir: NavDirection | null = null;
  private holdTimer = 0;
  private repeatTimer = 0;
  private lastFocusedEl: HTMLElement | null = null;
  private currentContainer: HTMLElement | null = null;

  public clearHighlight(): void {
    if (this.lastFocusedEl) {
      this.lastFocusedEl.classList.remove('crt-gamepad-focus');
      this.lastFocusedEl = null;
    }
    this.activeNavDir = null;
    this.holdTimer = 0;
    this.repeatTimer = 0;
  }

  public syncDomFocusHighlight(gamepadActive: boolean): void {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (this.lastFocusedEl && this.lastFocusedEl !== active) {
      this.lastFocusedEl.classList.remove('crt-gamepad-focus');
    }
    if (gamepadActive && active && active !== document.body && active.dataset.gamepadIgnore !== 'true') {
      active.classList.add('crt-gamepad-focus');
      this.lastFocusedEl = active;
    } else {
      if (this.lastFocusedEl) {
        this.lastFocusedEl.classList.remove('crt-gamepad-focus');
      }
      this.lastFocusedEl = null;
    }
  }

  public getTopmostDialog(): HTMLElement | null {
    if (typeof document === 'undefined') return null;

    const alerts = Array.from(document.querySelectorAll<HTMLElement>('[role="alertdialog"]')).filter(
      (el) => this.isElementVisible(el)
    );
    if (alerts.length > 0) {
      return alerts[alerts.length - 1];
    }

    const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).filter(
      (el) => this.isElementVisible(el)
    );
    if (dialogs.length === 0) return null;

    let top = dialogs[0];
    let topZ = this.readZIndex(top);
    for (let i = 1; i < dialogs.length; i++) {
      const z = this.readZIndex(dialogs[i]);
      if (z >= topZ) {
        top = dialogs[i];
        topZ = z;
      }
    }
    return top;
  }

  public step(
    dt: number,
    axes: { lx: number; ly: number; rx: number; ry: number },
    pressed: boolean[],
    newlyPressed: boolean[],
    gamepadModeActive: boolean
  ): void {
    const container = this.getTopmostDialog();
    if (!container) {
      this.clearHighlight();
      return;
    }

    if (this.currentContainer !== container) {
      this.currentContainer = container;
      this.activeNavDir = null;
      this.holdTimer = 0;
      this.repeatTimer = 0;
    }

    if (gamepadModeActive) {
      this.ensureFocusInside(container);
    }
    this.syncDomFocusHighlight(gamepadModeActive);

    // 1. Right Stick Y scrolls the nearest scrollable container inside the active modal
    if (Math.abs(axes.ry) > 0.25) {
      const scroller = this.findScrollableTarget(container);
      if (scroller) {
        scroller.scrollTop += axes.ry * 540 * dt;
      }
    }

    // 2. LB (4) / RB (5) tab cycling
    if (newlyPressed[4]) {
      window.dispatchEvent(new CustomEvent('gamepad:tab', { detail: { dir: -1 } }));
    } else if (newlyPressed[5]) {
      window.dispatchEvent(new CustomEvent('gamepad:tab', { detail: { dir: 1 } }));
    }

    // 3. View (8) -> Toggle Xbox Tutorial / Field Manual
    if (newlyPressed[8]) {
      window.dispatchEvent(new CustomEvent('gamepad:view'));
      return;
    }

    // 4. Menu / Start (9) -> Primary confirm/start or unpause
    if (newlyPressed[9]) {
      const startBtn = container.querySelector<HTMLElement>('[data-start="true"]:not(:disabled)');
      if (startBtn) {
        this.focusAndHighlight(startBtn, true);
        startBtn.click();
      } else {
        window.dispatchEvent(new CustomEvent('gamepad:start'));
      }
      return;
    }

    // 5. B (1) -> Back / Close / Skip / Resume
    if (newlyPressed[1]) {
      window.dispatchEvent(new CustomEvent('gamepad:back'));
      return;
    }

    // 6. X (2) -> Skip cutscene or secondary quick action
    if (newlyPressed[2]) {
      window.dispatchEvent(new CustomEvent('gamepad:x'));
    }

    // 7. A (0) -> Activate currently focused control
    if (newlyPressed[0]) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && container.contains(active)) {
        if (active instanceof HTMLInputElement && (active.type === 'text' || active.type === 'number')) {
          active.focus();
        } else if (active instanceof HTMLSelectElement) {
          this.cycleSelectOption(active);
        } else {
          active.click();
        }
      } else {
        const fallback = this.ensureFocusInside(container);
        fallback?.click();
      }
      return;
    }

    // 8. Directional navigation via D-Pad (12=Up, 13=Down, 14=Left, 15=Right) or Left Stick
    let dir: NavDirection | null = null;
    if (pressed[12] || axes.ly < -STICK_NAV_THRESHOLD) dir = 'UP';
    else if (pressed[13] || axes.ly > STICK_NAV_THRESHOLD) dir = 'DOWN';
    else if (pressed[14] || axes.lx < -STICK_NAV_THRESHOLD) dir = 'LEFT';
    else if (pressed[15] || axes.lx > STICK_NAV_THRESHOLD) dir = 'RIGHT';

    if (!dir) {
      this.activeNavDir = null;
      this.holdTimer = 0;
      this.repeatTimer = 0;
      return;
    }

    if (dir !== this.activeNavDir) {
      this.activeNavDir = dir;
      this.holdTimer = 0;
      this.repeatTimer = 0;
      this.performDirectionalMove(container, dir, gamepadModeActive);
      return;
    }

    this.holdTimer += dt;
    if (this.holdTimer >= REPEAT_INITIAL_DELAY_SEC) {
      this.repeatTimer += dt;
      if (this.repeatTimer >= REPEAT_INTERVAL_SEC) {
        this.repeatTimer = 0;
        this.performDirectionalMove(container, dir, gamepadModeActive);
      }
    }
  }

  private performDirectionalMove(
    container: HTMLElement,
    dir: NavDirection,
    highlight: boolean
  ): void {
    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement &&
      active.type === 'range' &&
      (dir === 'LEFT' || dir === 'RIGHT') &&
      container.contains(active)
    ) {
      this.stepRangeInput(active, dir === 'RIGHT' ? 1 : -1);
      return;
    }

    const candidates = this.getFocusableElements(container);
    if (candidates.length === 0) return;

    if (!(active instanceof HTMLElement) || !container.contains(active)) {
      this.focusAndHighlight(candidates[0], highlight);
      return;
    }

    const originRect = active.getBoundingClientRect();
    let bestEl: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const cand of candidates) {
      if (cand === active) continue;
      const rect = cand.getBoundingClientRect();
      const score = scoreSpatialFocusCandidate(originRect, rect, dir);
      if (score !== null && score < bestScore) {
        bestScore = score;
        bestEl = cand;
      }
    }

    // Fallback to sequential list navigation for vertical UP/DOWN if spatial cone missed
    if (!bestEl && (dir === 'DOWN' || dir === 'UP')) {
      const idx = candidates.indexOf(active);
      if (idx !== -1) {
        const nextIdx =
          dir === 'DOWN'
            ? (idx + 1) % candidates.length
            : (idx - 1 + candidates.length) % candidates.length;
        bestEl = candidates[nextIdx];
      }
    }

    if (bestEl) {
      this.focusAndHighlight(bestEl, highlight);
    }
  }

  private ensureFocusInside(container: HTMLElement): HTMLElement | null {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      container.contains(active) &&
      this.isElementFocusable(active)
    ) {
      return active;
    }

    const preferred =
      container.querySelector<HTMLElement>('[data-gamepad-default="true"]:not(:disabled)') ||
      container.querySelector<HTMLElement>('[data-start="true"]:not(:disabled)');

    if (preferred && this.isElementVisible(preferred)) {
      this.focusAndHighlight(preferred, true);
      return preferred;
    }

    const candidates = this.getFocusableElements(container);
    if (candidates.length > 0) {
      this.focusAndHighlight(candidates[0], true);
      return candidates[0];
    }
    return null;
  }

  private focusAndHighlight(el: HTMLElement, highlight: boolean): void {
    if (this.lastFocusedEl && this.lastFocusedEl !== el) {
      this.lastFocusedEl.classList.remove('crt-gamepad-focus');
    }
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (highlight) {
      el.classList.add('crt-gamepad-focus');
      this.lastFocusedEl = el;
    }
  }

  private stepRangeInput(input: HTMLInputElement, dir: -1 | 1): void {
    const min = input.min ? Number(input.min) : 0;
    const max = input.max ? Number(input.max) : 100;
    const step = input.step ? Number(input.step) : 1;
    const cur = Number(input.value);
    const next = Math.max(min, Math.min(max, Number((cur + dir * step).toFixed(4))));
    if (next === cur) return;

    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    nativeSetter?.call(input, String(next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private cycleSelectOption(select: HTMLSelectElement): void {
    if (select.options.length === 0) return;
    const nextIdx = (select.selectedIndex + 1) % select.options.length;
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value'
    )?.set;
    nativeSetter?.call(select, select.options[nextIdx].value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private getFocusableElements(container: HTMLElement): HTMLElement[] {
    const raw = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    );
    return raw.filter((el) => this.isElementFocusable(el));
  }

  private isElementFocusable(el: HTMLElement): boolean {
    if (el.hasAttribute('disabled')) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (el.tabIndex < 0) return false;
    return this.isElementVisible(el);
  }

  private isElementVisible(el: HTMLElement): boolean {
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') {
      return false;
    }
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  private findScrollableTarget(container: HTMLElement): HTMLElement | null {
    const active = document.activeElement;
    if (active instanceof HTMLElement && container.contains(active)) {
      let cur: HTMLElement | null = active.parentElement;
      while (cur && cur !== container) {
        if (cur.scrollHeight > cur.clientHeight + 8) {
          const ov = getComputedStyle(cur).overflowY;
          if (ov === 'auto' || ov === 'scroll') return cur;
        }
        cur = cur.parentElement;
      }
    }

    const candidates = Array.from(container.querySelectorAll<HTMLElement>('*'));
    for (const el of candidates) {
      if (el.scrollHeight > el.clientHeight + 8) {
        const ov = getComputedStyle(el).overflowY;
        if (ov === 'auto' || ov === 'scroll') return el;
      }
    }
    if (container.scrollHeight > container.clientHeight + 8) {
      return container;
    }
    return null;
  }

  private readZIndex(el: HTMLElement): number {
    const z = Number.parseInt(getComputedStyle(el).zIndex, 10);
    return Number.isFinite(z) ? z : 0;
  }
}
