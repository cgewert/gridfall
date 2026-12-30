import { AudioSettings } from "../services/AudioSettings";

const ATTACK_MS = 50;
const RELEASE_MS = 560;
const PEAK_DECAY_MS = 2800;
const MIN_PEAK = 0.22;

/** Music-only bass transients for the Neon skin. */
export class NeonPulse {
  private input?: {
    music: Phaser.Sound.WebAudioSound;
    analyser: AnalyserNode;
    bins: Uint8Array<ArrayBuffer>;
    firstBin: number;
  };
  private average = 0;
  private pulse = 0;
  private peak = 1;

  constructor(sound?: Phaser.Sound.BaseSound | null) {
    if (!sound || !("muteNode" in sound)) return;
    const music = sound as Phaser.Sound.WebAudioSound;
    const context = music.muteNode?.context;
    if (!context?.createAnalyser || context.state === "closed") return;

    // Tap the track before its volume gain so quiet music still gives clear beats.
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    // Apply smoothing using elapsed time below, independent of the sampling rate.
    analyser.smoothingTimeConstant = 0;
    analyser.minDecibels = -66;
    analyser.maxDecibels = -10;
    music.muteNode.connect(analyser);

    // Request just the low bins and measure the 35–180 Hz bass band.
    const binHz = context.sampleRate / analyser.fftSize;
    const firstBin = Math.ceil(35 / binHz);
    const bins = new Uint8Array(Math.max(firstBin, Math.floor(180 / binHz)) + 1);
    this.input = { music, analyser, bins, firstBin };
  }

  /** Returns a pulse in [0, 1]. Phaser supplies the frame delta in milliseconds. */
  public update(delta: number): number {
    if (!this.input) return 0;
    const { music, analyser, bins, firstBin } = this.input;
    const manager = music.manager;
    if (
      !music.isPlaying ||
      music.isPaused ||
      music.muteNode?.context.state !== "running" ||
      music.mute ||
      music.volume <= 0 ||
      // Old slider settings can leave a rounding remainder at zero.
      AudioSettings.MusicVolume <= Number.EPSILON ||
      manager.locked ||
      manager.mute ||
      manager.volume <= 0
    ) {
      this.average = 0;
      this.pulse = 0;
      this.peak = 1;
      return 0;
    }

    analyser.getByteFrequencyData(bins);
    let sum = 0;
    for (let i = firstBin; i < bins.length; i++) sum += bins[i];
    const bass = sum / ((bins.length - firstBin) * 255);

    // Respond to rises above recent bass, without flickering between short hits.
    const target = Math.max(0, Math.min(1, (bass - this.average) * 3));
    this.average += (bass - this.average) * (1 - Math.exp(-delta / 140));
    const time = target > this.pulse ? ATTACK_MS : RELEASE_MS;
    this.pulse += (target - this.pulse) * (1 - Math.exp(-delta / time));

    // Follow the peaks of the smoothed signal across quiet and loud sections.
    // Limit the gain so background noise cannot become a full-strength beat.
    this.peak = Math.max(
      MIN_PEAK,
      this.pulse,
      this.peak * Math.exp(-delta / PEAK_DECAY_MS),
    );
    return this.pulse / this.peak;
  }

  public destroy(): void {
    if (!this.input) return;
    const { music, analyser } = this.input;
    music.muteNode?.disconnect(analyser);
    this.input = undefined;
  }
}
