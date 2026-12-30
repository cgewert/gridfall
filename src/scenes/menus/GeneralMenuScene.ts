// src/scenes/menus/GeneralMenuScene.ts
import { BaseMenuScene } from "../../ui/menu/BaseMenu";
import { NeonBloom } from "../../effects/NeonBloom";
import { NeonPulse } from "../../effects/NeonPulse";
import { LanguageSettings, LOCALE_NAME } from "../../services/LanguageSettings";
import { SpawnSettings } from "../../services/SpawnSettings";
import { VideoSettings } from "../../services/VideoSettings";
import { SPAWN_LABEL } from "../../spawn";
import { t } from "i18next";
import { SkinId, SkinSettings } from "../../services/SkinSettings";
import { SHAPE_TO_BLOCKSKIN_FRAME, SKIN_LABEL } from "../../shapes";

export class GeneralMenuScene extends BaseMenuScene {
  public static readonly KEY = "GeneralMenuScene";
  public static readonly HINT = "hints.mnu-general";

  private textLanguage!: Phaser.GameObjects.Text;
  private preview!: Phaser.GameObjects.Container;
  private neonPreview?: {
    lights: Phaser.GameObjects.Container;
    pulse: NeonPulse;
  };

  private entries: {
    label: Phaser.GameObjects.Text;
    value: Phaser.GameObjects.Text;
    bg: Phaser.GameObjects.Rectangle;
    cx: number;
    cy: number;
    w: number;
    h: number;
  }[] = [];

  private activeIndex = 0;

  // keyboard handler-refs
  private onUp!: () => void;
  private onDown!: () => void;
  private onLeft!: (event: KeyboardEvent) => void;
  private onRight!: (event: KeyboardEvent) => void;
  private onEsc!: () => void;

  public constructor() {
    super(GeneralMenuScene.KEY, "labels.mnu-general");
  }

  public create(data: { parentKey?: string } = {}): void {
    super.create(data);

    this.addLanguageRow(0, -72);
    this.addSkinRow(1, -4);
    this.addSettingRow(64, "Spawn System", SPAWN_LABEL[SpawnSettings.get()]);
    const video = this.addSettingRow(
      132,
      t("labels.settings.videoBackground"),
      this.videoLabel(),
    );
    video.setInteractive({ useHandCursor: true }).on("pointerdown", () => {
      this.setActiveIndex(3);
      this.toggleVideo();
    });
    this.setActiveIndex(0);

    // Keyboard
    const k = this.input.keyboard!;
    this.onUp = () => this.setActiveIndex(this.activeIndex - 1);
    this.onDown = () => this.setActiveIndex(this.activeIndex + 1);
    this.onLeft = (event) => this.onChange(-1, event);
    this.onRight = (event) => this.onChange(+1, event);
    this.onEsc = () => this.close();

    k.on("keydown-UP", this.onUp);
    k.on("keydown-DOWN", this.onDown);
    k.on("keydown-LEFT", this.onLeft);
    k.on("keydown-RIGHT", this.onRight);
    k.on("keydown-ENTER", this.toggleVideo, this);
    k.on("keydown-SPACE", this.toggleVideo, this);

    // TODO: Gamepad input will be supported later
    // this.input.gamepad?.on("down", this.onPadDown, this);

    this.preview = this.add.container(0, this.entries[1].cy);
    this.modal.add(this.preview);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);

    this.refreshPreview();
  }

  private addLanguageRow(idx: number, y: number) {
    const cx = 0,
      w = 560,
      h = 48;

    const bg = this.add
      .rectangle(cx, y, w, h, 0xffffff, 0.06)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x00ffff, 0.6);
    this.textLanguage = this.add
      .text(cx - w / 2 + 14, y, t("labels.settings.language"), {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#9ad",
      })
      .setOrigin(0, 0.5);
    const val = LOCALE_NAME[LanguageSettings.get()];
    const value = this.add
      .text(cx + w / 2 - 14, y, val, {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#cfefff",
      })
      .setOrigin(1, 0.5);

    bg.setInteractive({ useHandCursor: true });
    // TODO: Mouse controls will be supported maybe later
    // bg.on("pointerdown", (p: Phaser.Input.Pointer) => {
    //   this.setActiveIndex(idx);
    //   if (p.x < this.cameras.main.centerX) this.changeLanguage(-1);
    //   else this.changeLanguage(+1);
    // });

    this.modal.add([bg, this.textLanguage, value]);
    this.entries.push({ label: this.textLanguage, value, bg, cx, cy: y, w, h });
  }

  private addSettingRow(y: number, labelText: string, valueText: string) {
    const cx = 0,
      w = 560,
      h = 48;
    const bg = this.add
      .rectangle(cx, y, w, h, 0xffffff, 0.06)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x00ffff, 0.6);
    const label = this.add
      .text(cx - w / 2 + 14, y, labelText, {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#9ad",
      })
      .setOrigin(0, 0.5);
    const value = this.add
      .text(cx + w / 2 - 14, y, valueText, {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#cfefff",
      })
      .setOrigin(1, 0.5);

    this.modal.add([bg, label, value]);
    this.entries.push({ label, value, bg, cx, cy: y, w, h });
    return bg;
  }

  private videoLabel() {
    return t(VideoSettings.get() ? "labels.settings.on" : "labels.settings.off");
  }

  private toggleVideo(event?: KeyboardEvent) {
    if (this.activeIndex !== 3 || event?.repeat) return;
    VideoSettings.set(!VideoSettings.get());
    this.entries[3].value.setText(this.videoLabel());
  }

  private setActiveIndex(i: number) {
    if (!this.entries.length) return;
    this.activeIndex = (i + this.entries.length) % this.entries.length;

    this.entries.forEach((e, idx) => {
      const focused = idx === this.activeIndex;
      e.bg.setStrokeStyle(focused ? 2 : 1, 0x00ffff, focused ? 1.0 : 0.6);
      e.bg.setScale(focused ? 1.02 : 1.0);
      e.label.setStyle({ color: focused ? "#cfefff" : "#9ad" });
    });
  }

  private onChange(dir: -1 | 1, event: KeyboardEvent) {
    if (this.activeIndex === 0) this.changeLanguage(dir);
    else if (this.activeIndex === 1) {
      if (dir < 0) this.prevSkin();
      else this.nextSkin();
    } else if (this.activeIndex === 2) {
      if (dir < -1) this.prevSpawnSystem();
      else this.nextSpawnSystem();
    } else {
      this.toggleVideo(event);
    }
  }

  /**
   * Change to previous spawn system
   */
  private prevSpawnSystem() {
    SpawnSettings.prev();
    const e = this.entries[2];
    e.value.setText(SPAWN_LABEL[SpawnSettings.get()]);
    this.tweens.add({
      targets: e.value,
      scale: 1.06,
      duration: 80,
      yoyo: true,
      ease: "Quad.easeOut",
    });
  }

  /**
   * Change to next spawn system
   */
  private nextSpawnSystem() {
    SpawnSettings.next();
    const e = this.entries[2];
    e.value.setText(SPAWN_LABEL[SpawnSettings.get()]);
    this.tweens.add({
      targets: e.value,
      scale: 1.06,
      duration: 80,
      yoyo: true,
      ease: "Quad.easeOut",
    });
  }

  private changeLanguage(dir: -1 | 1) {
    if (dir < 0) LanguageSettings.prev();
    else LanguageSettings.next();
    const e = this.entries[0];
    e.value.setText(LOCALE_NAME[LanguageSettings.get()]);
    this.tweens.add({
      targets: e.value,
      scale: 1.06,
      duration: 80,
      yoyo: true,
      ease: "Quad.easeOut",
    });
    this.textLanguage.setText(t("labels.settings.language"));
    this.entries[3].label.setText(t("labels.settings.videoBackground"));
    this.entries[3].value.setText(this.videoLabel());
  }

  //   private onPadDown(_pad: any, btn: any, val: number) {
  //     if (val === 0) return;
  //     const idx = typeof btn === "number" ? btn : btn.index;
  //     if (idx === 12) this.setActiveIndex(this.activeIndex - 1); // Dpad Up
  //     if (idx === 13) this.setActiveIndex(this.activeIndex + 1); // Dpad Down
  //     if (idx === 14) this.onChange(-1); // Dpad Left
  //     if (idx === 15) this.onChange(+1); // Dpad Right
  //     if (idx === 1) this.close(); // B / Circle
  //   }

  private onShutdown() {
    this.stopNeonPreview();
    const k = this.input.keyboard!;
    k.off("keydown-UP", this.onUp);
    k.off("keydown-W", this.onUp);
    k.off("keydown-DOWN", this.onDown);
    k.off("keydown-S", this.onDown);
    k.off("keydown-LEFT", this.onLeft);
    k.off("keydown-A", this.onLeft);
    k.off("keydown-RIGHT", this.onRight);
    k.off("keydown-ENTER", this.toggleVideo, this);
    k.off("keydown-SPACE", this.toggleVideo, this);
    k.off("keydown-D", this.onRight);
    k.off("keydown-ESC", this.onEsc);
    // this.input.gamepad?.off("down", this.onPadDown, this);

    this.tweens.killAll();
    this.entries = [];
    this.time.clearPendingEvents();
    this.input.removeAllListeners();
  }

  private prevSkin() {
    SkinSettings.prev();
    this.updateSkinRowAndPreview();
  }
  private nextSkin() {
    SkinSettings.next();
    this.updateSkinRowAndPreview();
  }

  private updateSkinRowAndPreview() {
    const e = this.entries[1];
    e.value.setText(this.getSkinLabel(SkinSettings.get()));
    this.refreshPreview();
  }

  private addSkinRow(idx: number, y: number) {
    const cx = 0,
      w = 560,
      h = 48;
    const bg = this.add
      .rectangle(cx, y, w, h, 0xffffff, 0.06)
      .setOrigin(0.5)
      .setStrokeStyle(1, 0x00ffff, 0.6);
    const label = this.add
      .text(-w / 2 + 14, y, "Block Skin", {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#9ad",
      })
      .setOrigin(0, 0.5);
    const value = this.add
      .text(w / 2 - 14, y, this.getSkinLabel(SkinSettings.get()), {
        fontFamily: "Orbitron, sans-serif",
        fontSize: "22px",
        color: "#cfefff",
      })
      .setOrigin(1, 0.5);

    // bg.setInteractive({ useHandCursor: true });
    // bg.on("pointerdown", (p: Phaser.Input.Pointer) => {
    //   this.setActiveIndex(idx);
    //   if (p.x < this.cameras.main.centerX) this.prevSkin();
    //   else this.nextSkin();
    // });

    this.modal.add([bg, label, value]);
    this.entries.push({ label, value, bg, cx, cy: y, w, h });
  }

  private getSkinLabel(id: SkinId) {
    return SKIN_LABEL[id];
  }

  public update(_time: number, delta: number) {
    if (!this.neonPreview) return;
    const { lights, pulse } = this.neonPreview;
    lights.setAlpha(NeonBloom.intensity(pulse.update(delta)));
  }

  private stopNeonPreview() {
    this.neonPreview?.pulse.destroy();
    this.neonPreview = undefined;
  }

  private refreshPreview() {
    this.stopNeonPreview();
    this.preview.removeAll(true);

    const skin = SkinSettings.get();
    const pieces = ["I", "O", "T", "S", "Z", "J", "L"];
    const cell = 32;
    const lights = skin === "neon" ? this.add.container() : undefined;
    pieces.forEach((piece, i) => {
      const frame = SHAPE_TO_BLOCKSKIN_FRAME[piece];
      const x = (i - pieces.length / 2) * cell;
      const tile = (key: string) => this.add
        .image(x, -cell / 2, key, frame)
        .setOrigin(0, 0)
        .setDisplaySize(cell, cell);
      this.preview.add(tile(skin));
      lights?.add(tile(NeonBloom.texture).setBlendMode(Phaser.BlendModes.ADD));
    });

    if (lights) {
      NeonBloom.enable(lights);
      lights.setAlpha(NeonBloom.intensity(0));
      this.preview.add(lights);
      this.neonPreview = {
        lights,
        pulse: new NeonPulse(this.sound.get("menuLoop")),
      };
    }
  }

  protected onEntranceCompleted(): void {}
  protected beforeClose(): void {}
}
