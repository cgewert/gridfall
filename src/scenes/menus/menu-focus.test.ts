import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
import { AudioMenuScene } from "./AudioMenuScene";
import { GeneralMenuScene } from "./GeneralMenuScene";

vi.mock("phaser", () => ({ default: { Scene: class {} } }));

it.each(["General", "Audio"])(
  "%s keeps a single rubber-band animation during rapid focus changes",
  (menu) => {
    const scene = menu === "General" ? new GeneralMenuScene() : new AudioMenuScene();
    const rows = [0, 1].map(() => ({
      bg: {
        scaleX: 1,
        scaleY: 1,
        setScale(scale: number) {
          this.scaleX = this.scaleY = scale;
        },
        setStrokeStyle: vi.fn(),
      },
      label: { setColor: vi.fn() },
    }));
    Object.assign(scene, {
      sys: { events: new EventEmitter() },
      [menu === "General" ? "entries" : "sliders"]: rows,
    });
    const focus = (index: number) =>
      scene instanceof GeneralMenuScene
        ? scene["setActiveIndex"](index)
        : scene["setActiveSlider"](index);

    // Step Phaser's actual tween manager without a renderer or a wall clock.
    const TweenManager: typeof Phaser.Tweens.TweenManager =
      require("phaser/src/tweens/TweenManager");
    const tweens = new TweenManager(scene);
    scene.tweens = tweens;
    tweens.getDelta = () => 10;
    const advance = (ms: number) => {
      for (let t = 0; t < ms; t += 10) tweens.step();
    };
    const [first, second] = rows.map((row) => row.bg);
    const active = () => tweens.getTweensOf([first, second]);
    const unrelated = tweens.add({ targets: { alpha: 0 }, alpha: 1, duration: 1000 });

    focus(0);
    advance(80);
    expect(first.scaleX).toBeGreaterThan(1);
    const [original] = active();
    focus(-1);
    expect(original.isDestroyed()).toBe(true);
    expect(first.scaleX).toBe(1);
    advance(60);
    expect(second.scaleX).toBeGreaterThan(1);

    focus(0);
    expect(second.scaleX).toBe(1);
    expect(active()).toHaveLength(1);
    const [current] = active();
    advance(80);
    focus(0);
    expect(active()[0]).toBe(current);
    advance(70);
    expect(first.scaleX).toBeCloseTo(1.03, 4);
    expect(first.scaleY).toBe(1);
    advance(160);
    expect(first.scaleX).toBe(1);
    expect(active()).toHaveLength(0);
    expect(unrelated.isPlaying()).toBe(true);
  },
);
