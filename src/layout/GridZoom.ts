const STORAGE_KEY = "gridfall.gridZoom.v1";
const DEFAULT_PERCENT = 80;
const MIN_PERCENT = 60;
const MAX_PERCENT = 100;
const STEP = 5;
const PIXELS_PER_STEP = 40;

/** The menu and wheel share a target even while the camera is still moving. */
export class GridZoom {
  private percent = DEFAULT_PERCENT;
  private pixels = 0;

  constructor() {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY));
      if (saved >= MIN_PERCENT && saved <= MAX_PERCENT && saved % STEP === 0) {
        this.percent = saved;
      }
    } catch {
      // Storage is optional.
    }
  }

  get scale(): number {
    return this.percent / 100;
  }

  get percentage(): number {
    return this.percent;
  }

  canAdjust(direction: -1 | 1): boolean {
    return direction < 0 ? this.percent > MIN_PERCENT : this.percent < MAX_PERCENT;
  }

  scroll(deltaY: number, deltaMode = 0): boolean {
    if (!deltaY) return false;
    // Trackpads send a stream of small pixel deltas for a single gesture.
    if (deltaMode === 0 && Math.abs(deltaY) < PIXELS_PER_STEP) {
      if (this.pixels * deltaY < 0) this.pixels = 0;
      this.pixels += deltaY;
      if (Math.abs(this.pixels) < PIXELS_PER_STEP) return false;
    }
    return this.adjust(deltaY > 0 ? -1 : 1);
  }

  adjust(direction: -1 | 1): boolean {
    this.pixels = 0;
    if (!this.canAdjust(direction)) return false;
    this.percent += direction * STEP;
    try {
      localStorage.setItem(STORAGE_KEY, String(this.percent));
    } catch {
      // Keep the selected zoom for the current session.
    }
    return true;
  }
}

export const gridZoom = new GridZoom();
