import { expect, it, vi } from "vitest";
import { NeonBloom } from "./NeonBloom";
import { NeonPulse } from "./NeonPulse";

vi.mock("phaser", () => ({
  default: { WEBGL: 2, BlendModes: { ADD: 1 } },
}));

it("keeps a faint glow between beats and reaches a bright peak without clipping early", () => {
  const quiet = NeonBloom.intensity(0.5);
  const peak = NeonBloom.intensity(0.95);
  expect(NeonBloom.intensity(0)).toBeGreaterThan(0);
  expect(quiet).toBeLessThan(0.2);
  expect(peak - quiet).toBeGreaterThan(0.75);
  expect(peak).toBeLessThan(1);
  expect(NeonBloom.intensity(1, 1)).toBe(1);
});

it("keeps Hold and Next steady during beats, locks and line clears", () => {
  const bloom = { strength: 0 };
  const layer = {
    scene: { game: { renderer: { type: 2 } } },
    hasPostPipeline: true,
    postFX: {
      addBloom: (_color: number, _x: number, _y: number, _blur: number, strength: number) => {
        bloom.strength = strength;
        return bloom;
      },
    },
    setDepth: vi.fn().mockReturnThis(),
    add: vi.fn(),
  };
  const brightness = new Map<number, number>();
  const image = () => ({
    frame: { name: "" },
    setFrame: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setOrigin: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    setDisplaySize: vi.fn().mockReturnThis(),
    clearTint: vi.fn().mockReturnThis(),
    setPosition(x: number) { this.x = x; return this; },
    setAlpha(alpha: number) { brightness.set(this.x, alpha); return this; },
    x: 0,
  });
  const scene = { add: { layer: () => layer, image } } as unknown as Phaser.Scene;
  const glow = new NeonBloom(scene, null, 0, 0, 40);
  const group = (x: number) =>
    ({ getChildren: () => [{ x, frame: { name: "0" } }] }) as unknown as Phaser.GameObjects.Group;
  const render = () => glow.update(16, group(1), group(2), group(3), group(4));
  const sides = () => [brightness.get(3), brightness.get(4), bloom.strength];
  render();
  const steady = sides();
  const resting = brightness.get(1)!;
  const pulse = vi.spyOn(NeonPulse.prototype, "update").mockReturnValueOnce(1);
  try {
    render();
    expect(brightness.get(1)).toBeGreaterThan(resting);
    expect(brightness.get(2)).toBeGreaterThan(resting);
    expect(sides()).toEqual(steady);
    for (const event of ["lock", "clear"] as const) {
      glow.reset();
      glow.flash(1, 0, 0, event);
      render();
      expect(brightness.get(40)).toBeGreaterThan(resting);
      expect(sides()).toEqual(steady);
    }
  } finally {
    pulse.mockRestore();
  }
});
