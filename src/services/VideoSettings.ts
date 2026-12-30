const KEY = "gridfall.video.v1";

class VideoSettingsStore {
  private enabled = true;

  load() {
    try {
      // Only an explicit opt-out disables the background on startup.
      this.enabled = localStorage.getItem(KEY) !== "false";
    } catch {
      // Keep the in-memory setting if storage is unavailable.
    }
  }

  get(): boolean {
    return this.enabled;
  }

  set(enabled: boolean) {
    this.enabled = enabled;
    try {
      localStorage.setItem(KEY, JSON.stringify(enabled));
    } catch {
      // The preference still applies for this session.
    }
  }
}

export const VideoSettings = new VideoSettingsStore();
