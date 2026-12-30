import Phaser from "phaser";
import { NeonPulse } from "./NeonPulse";

type Flash = {
  x: number;
  y: number;
  frame: number;
  duration: number;
  remaining: number;
};

/** One selective bloom pass for the colored markings, never the dark tile faces. */
export class NeonBloom {
  static readonly texture = "neon-outline";
  private static readonly bloomStrength = 4.4;
  private readonly sideAlpha: number;

  private readonly layer: Phaser.GameObjects.Layer;
  private readonly pulse: NeonPulse;
  private readonly masks: Phaser.GameObjects.Image[] = [];
  private readonly flashes: Flash[] = [];
  private used = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    music: Phaser.Sound.BaseSound | null,
    private readonly gridX: number,
    private readonly gridY: number,
    private readonly cellSize: number,
  ) {
    // Above Next (500), below callouts (1000) and the pause overlay.
    this.layer = scene.add.layer().setDepth(501);
    NeonBloom.enable(this.layer);
    // Compensate for the stronger shared halo on Hold and Next.
    this.sideAlpha = this.layer.hasPostPipeline ? 0.2 : 0.4;
    this.pulse = new NeonPulse(music);
  }

  static enable(target: Phaser.GameObjects.Layer | Phaser.GameObjects.Container) {
    // Keep the shared pass constant. Only the individual masks may pulse.
    if (target.scene.game.renderer.type === Phaser.WEBGL) {
      target.postFX.addBloom(0xffffff, 1, 1, 1, NeonBloom.bloomStrength, 2);
    }
  }

  static intensity(beat: number, impact = 0) {
    // The tiles already contain bright lines. Leave room between beats for
    // the colored halo to recede, then ease up to full light on the peaks.
    const t = Math.max(0, Math.min(1, (beat - 0.38) / 0.62));
    const glow = t * t * (3 - 2 * t);
    return Math.min(1, 0.1 + 0.9 * glow + 0.25 * impact);
  }

  /** Keep a snapshot so a cleared line can light up even after a perfect clear. */
  flash(x: number, y: number, frame: number, event: "lock" | "clear") {
    const duration = event === "lock" ? 170 : 320;
    this.flashes.push({
      x: this.gridX + x * this.cellSize,
      y: this.gridY + y * this.cellSize,
      frame,
      duration,
      remaining: duration,
    });
  }

  update(
    delta: number,
    active: Phaser.GameObjects.Group,
    locked: Phaser.GameObjects.Group,
    next: Phaser.GameObjects.Group,
    hold: Phaser.GameObjects.Group,
  ) {
    this.used = 0;
    this.sync(next, this.sideAlpha);
    this.sync(hold, this.sideAlpha);
    let impact = 0;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const flash = this.flashes[i];
      const alpha = (flash.remaining / flash.duration) ** 2;
      this.mask(flash.frame)
        .setOrigin(0)
        .setPosition(flash.x, flash.y)
        .setDisplaySize(this.cellSize, this.cellSize)
        .clearTint()
        .setAlpha(alpha);
      impact = Math.max(impact, alpha);
      flash.remaining -= delta;
      if (flash.remaining <= 0) this.flashes.splice(i, 1);
    }
    const intensity = NeonBloom.intensity(this.pulse.update(delta), impact);
    this.sync(active, intensity);
    this.sync(locked, intensity);
    for (let i = this.used; i < this.masks.length; i++) {
      this.masks[i].setVisible(false);
    }
  }

  private sync(group: Phaser.GameObjects.Group, alpha: number) {
    for (const block of group.getChildren() as Phaser.GameObjects.Sprite[]) {
      // Hold sprites use local coordinates. The other groups are in world space.
      const parent = block.parentContainer;
      this.mask(block.frame.name)
        .setPosition(block.x + (parent?.x ?? 0), block.y + (parent?.y ?? 0))
        .setScale(block.scaleX, block.scaleY)
        .setOrigin(block.originX, block.originY)
        .setTint(block.tintTopLeft)
        .setAlpha(alpha);
    }
  }

  private mask(frame: string | number) {
    let image = this.masks[this.used++];
    if (!image) {
      image = this.scene.add
        .image(0, 0, NeonBloom.texture, frame)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.layer.add(image);
      this.masks.push(image);
    } else if (image.frame.name !== frame) {
      image.setFrame(frame);
    }
    return image.setVisible(true);
  }

  reset() {
    this.flashes.length = 0;
    for (const image of this.masks) image.setVisible(false);
  }

  destroy() {
    this.pulse.destroy();
    this.layer.destroy();
  }
}
