import { ClearCallout } from "./ClearCallout";

const textures = ["tspin_single", "tspin_double", "tspin_triple"] as const;

export class TspinCallout extends ClearCallout {
  constructor(
    scene: Phaser.Scene,
    private readonly image: Phaser.GameObjects.Image,
  ) {
    super(scene);
    this.image.setDepth(1000).setScale(0.33).setAlpha(0).setVisible(false);
  }

  protected override init(): void {}

  public hide(): void {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setAlpha(0).setVisible(false);
  }

  public override show(cleared: number): void {
    const texture = textures[cleared - 1];
    if (!texture) return;

    this.hide();
    this.image.setTexture(texture).setVisible(true);
    this.scene.tweens.add({
      targets: this.image,
      alpha: 1,
      duration: 800,
      hold: 500,
      yoyo: true,
      onComplete: () => this.image.setVisible(false),
    });
  }
}
