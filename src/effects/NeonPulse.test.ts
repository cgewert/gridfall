import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioSettings } from "../services/AudioSettings";
import { NeonPulse } from "./NeonPulse";

function setup() {
  const read = vi.fn((bins: Uint8Array) => bins.fill(255));
  const analyser = { getByteFrequencyData: read };
  const context = {
    sampleRate: 48000,
    state: "running",
    createAnalyser: () => analyser,
  };
  const music = {
    muteNode: { context, connect: vi.fn(), disconnect: vi.fn() },
    isPlaying: true,
    mute: false,
    volume: 0.1,
    manager: { mute: false, volume: 1 },
  };
  const pulse = new NeonPulse(music as unknown as Phaser.Sound.BaseSound);
  return { pulse, music, analyser, read, context };
}

describe("Neon music pulse", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([5, 10, 25])(
    "softens the attack and fades slowly with %d ms frames",
    (delta) => {
      const { pulse, read } = setup();
      const advance = (ms: number) => {
        let value = 0;
        for (let t = 0; t < ms; t += delta) value = pulse.update(delta);
        return value;
      };

      expect(advance(50)).toBeCloseTo(0.644, 3);
      expect(advance(50)).toBeCloseTo(0.896, 3);
      read.mockImplementation((bins) => bins.fill(0));
      expect(advance(600)).toBeCloseTo(0.38, 3);
      expect(read.mock.calls[0][0]).toBe(read.mock.calls[1][0]);
    },
  );

  it("brings out quieter beats without amplifying near silence", () => {
    const { pulse, read } = setup();
    const silence = (ms: number) => {
      read.mockImplementation((bins) => bins.fill(0));
      for (let t = 0; t < ms; t += 16) pulse.update(16);
    };
    const hit = (value: number) => {
      read.mockImplementationOnce((bins) => bins.fill(value));
      return pulse.update(16);
    };

    expect(hit(70)).toBeLessThan(0.3);
    silence(5000);
    expect(hit(1)).toBeLessThan(0.02);
    expect(hit(70)).toBeGreaterThan(0.95);
  });

  it("smooths closely spaced hits without flashing back to full brightness", () => {
    const { pulse, read } = setup();
    const peak = pulse.update(100);
    read.mockImplementationOnce((bins) => bins.fill(0));
    const gap = pulse.update(16);
    const nextHit = pulse.update(16);
    expect(gap).toBeGreaterThan(peak * 0.95);
    expect(nextHit).toBeGreaterThan(gap);
    expect(nextHit - gap).toBeLessThan(0.08);
  });

  it("ignores DC and frequencies above the bass band", () => {
    const { pulse, read } = setup();
    read.mockImplementation((bins) => {
      bins.fill(0);
      bins[0] = 255;
      return bins.fill(255, 20);
    });
    expect(pulse.update(16)).toBe(0);
  });

  it("settles during sustained bass so the next beat can stand out", () => {
    const { pulse, read } = setup();
    read.mockImplementation((bins) => bins.fill(100));
    expect(pulse.update(16)).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) pulse.update(16);
    // After about two seconds the steady tone is below 10% of the recent peak.
    expect(pulse.update(16)).toBeLessThan(0.1);
    read.mockImplementation((bins) => bins.fill(255));
    expect(pulse.update(16)).toBeGreaterThan(0.5);
  });

  it.each([0, 0.2 - 0.05 - 0.05 - 0.05 - 0.05])(
    "clears the pulse at zero volume, including saved rounding errors (%d)",
    (volume) => {
      const { pulse, read } = setup();
      expect(pulse.update(16)).toBeGreaterThan(0);
      vi.spyOn(AudioSettings, "MusicVolume", "get").mockReturnValue(volume);
      expect(pulse.update(16)).toBe(0);
      expect(read).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    { volume: 0 },
    { mute: true },
    { isPlaying: false },
    { manager: { mute: true, volume: 1 } },
    { manager: { mute: false, volume: 0 } },
  ])("stops pulsing immediately for %j", (change) => {
    const { pulse, music } = setup();
    expect(pulse.update(16)).toBeGreaterThan(0);
    Object.assign(music, change);
    expect(pulse.update(16)).toBe(0);
  });

  it("stays dark without Web Audio and disconnects only the analyser", () => {
    expect(new NeonPulse().update(16)).toBe(0);
    expect(new NeonPulse({} as Phaser.Sound.BaseSound).update(16)).toBe(0);
    const { pulse, music, analyser, context } = setup();
    expect(music.muteNode.connect).toHaveBeenCalledWith(analyser);
    context.state = "suspended";
    expect(pulse.update(16)).toBe(0);
    pulse.destroy();
    pulse.destroy();
    expect(music.muteNode.disconnect).toHaveBeenCalledExactlyOnceWith(analyser);
    expect(pulse.update(16)).toBe(0);
  });
});
