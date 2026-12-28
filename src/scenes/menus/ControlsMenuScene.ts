import Phaser from "phaser";
import { t } from "i18next";
import { DEFAULT_MENU_FONT } from "../../fonts";
import { AudioBus } from "../../services/AudioBus";
import { InputSettings, type InputAction } from "../../services/InputSettings";
import type { Locale } from "../../services/LanguageSettings";
import { actionLabels, inputActions, keyLabel } from "../../ui/keyBindings";
import { BaseMenuScene } from "../../ui/menu/BaseMenu";

const keys = Phaser.Input.Keyboard.KeyCodes;
const bindingX = -248;
const bindingWidth = 556;
const handlingX = 304;
const handlingWidth = 444;
const cyan = 0x00ffff;
const amber = 0xffca64;

type BindingRow = {
  action: InputAction;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  cap: Phaser.GameObjects.Rectangle;
  value: Phaser.GameObjects.Text;
};

type Slider = {
  name: "DAS" | "ARR" | "SDF";
  min: number;
  max: number;
  step: number;
  set: (value: number) => void;
};

type SliderRow = {
  slider: Slider;
  bg: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
  value: Phaser.GameObjects.Text;
  description: Phaser.GameObjects.Text;
};

const sliders: Slider[] = [
  {
    name: "DAS",
    min: 0,
    max: 250,
    step: 5,
    set: (v) => InputSettings.setDAS(v),
  },
  {
    name: "ARR",
    min: 0,
    max: 100,
    step: 1,
    set: (v) => InputSettings.setARR(v),
  },
  {
    name: "SDF",
    min: 1,
    max: 80,
    step: 1,
    set: (v) => InputSettings.setSDF(v),
  },
];

export class ControlsMenuScene extends BaseMenuScene {
  public static readonly KEY = "ControlsMenuScene";
  protected override panelWidth = 1140;
  protected override panelHeight = 760;

  private bindingsTitle!: Phaser.GameObjects.Text;
  private handlingTitle!: Phaser.GameObjects.Text;
  private rows: BindingRow[] = [];
  private sliderRows: SliderRow[] = [];
  private activeIndex = 0;
  private listening = false;

  constructor() {
    super(ControlsMenuScene.KEY, "labels.mnu-controls", "hints.mnu-controls");
  }

  public preload(): void {
    this.load.audio("settings-reset", "assets/audio/sfx/settings-reset.ogg");
  }

  public create(data: { parentKey?: string } = {}): void {
    super.create(data);
    if (!this.sound.get("settings-reset")) {
      AudioBus.AddSceneAudio(this, "settings-reset");
    }
    this.textHint.setFontSize(19).setAlign("center").setWordWrapWidth(1060);
    this.bindingsTitle = this.addHeading(bindingX, bindingWidth);
    this.handlingTitle = this.addHeading(handlingX, handlingWidth);
    this.modal.add(this.add.rectangle(0, 308, 1052, 1, cyan, 0.3));

    this.rows = inputActions.map((action, i) => this.createBinding(action, i));
    this.sliderRows = sliders.map((slider, i) => this.createSlider(slider, i));
    this.activeIndex = 0;
    this.listening = false;
    this.refreshText();

    this.input.keyboard?.on("keydown", this.onKeyDown, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off("keydown", this.onKeyDown, this);
      this.rows = [];
      this.sliderRows = [];
    });
  }

  private addHeading(x: number, width: number) {
    const title = this.add
      .text(x - width / 2, -258, "", {
        fontFamily: DEFAULT_MENU_FONT,
        fontSize: "24px",
        color: "#70faff",
      })
      .setOrigin(0, 0.5);
    this.modal.add([title, this.add.rectangle(x, -232, width, 2, cyan, 0.45)]);
    return title;
  }

  private createBinding(action: InputAction, index: number): BindingRow {
    const y = -206 + index * 40;
    const bg = this.add
      .rectangle(bindingX, y, bindingWidth, 36, cyan, 0)
      .setRounded(5)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.select(index, !this.listening || index !== this.activeIndex);
      });
    const label = this.add
      .text(bindingX - bindingWidth / 2 + 14, y, "", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#cfefff",
      })
      .setOrigin(0, 0.5);

    const capX = bindingX + bindingWidth / 2 - 72;
    const cap = this.add.rectangle(capX, y, 128, 28, cyan, 0.1).setRounded(5);
    const value = this.add
      .text(capX, y, "", {
        fontFamily: "sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.modal.add([bg, label, cap, value]);
    return { action, bg, label, cap, value };
  }

  private createSlider(slider: Slider, index: number): SliderRow {
    const y = -150 + index * 177;
    const w = handlingWidth - 40;
    const left = handlingX - w / 2;
    const bg = this.add
      .rectangle(handlingX, y, handlingWidth, 150, cyan, 0.04)
      .setRounded(8)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => this.select(this.rows.length + index));
    const style = { fontFamily: DEFAULT_MENU_FONT, fontSize: "21px" };
    const label = this.add
      .text(left, y - 45, slider.name, style)
      .setOrigin(0, 0.5);
    const value = this.add
      .text(left + w, y - 45, "", style)
      .setOrigin(1, 0.5)
      .setColor("#70faff");
    const track = this.add.rectangle(handlingX, y - 12, w, 12, 0x233d4d);
    const fill = this.add
      .rectangle(left, y - 12, w, 12, cyan, 0.8)
      .setOrigin(0, 0.5);
    const hit = this.add
      .zone(handlingX, y - 12, w, 32)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", (_pointer: Phaser.Input.Pointer, x: number) => {
        this.select(this.rows.length + index);
        this.setSliderValue(
          slider,
          slider.min + (x / w) * (slider.max - slider.min),
        );
      });
    const description = this.add.text(left, y + 6, "", {
      fontFamily: "sans-serif",
      fontSize: "17px",
      color: "#a6c1d9",
      wordWrap: { width: w, useAdvancedWrap: true },
    });
    this.modal.add([bg, label, value, track, fill, hit, description]);
    return { slider, bg, fill, value, description };
  }

  protected override onLanguageChange(lang: Locale) {
    super.onLanguageChange(lang);
    this.refreshText();
  }

  private refreshText() {
    this.bindingsTitle.setText(t("labels.keyBindings"));
    this.handlingTitle.setText(t("labels.handling"));
    for (const { action, label } of this.rows) {
      label.setText(t(actionLabels[action]));
    }
    for (const { slider, description } of this.sliderRows) {
      description.setText(t(`hints.mnu-controls-${slider.name.toLowerCase()}`));
    }
    this.refreshSliders();
    this.select(this.activeIndex, this.listening);
  }

  private refreshSliders() {
    for (const { slider, fill, value } of this.sliderRows) {
      const current = InputSettings[slider.name];
      fill.setScale((current - slider.min) / (slider.max - slider.min), 1);
      const unit = slider.name === "SDF" ? "units.cells/s" : "units.ms";
      value.setText(`${current} ${t(unit)}`);
    }
  }

  private select(index: number, listening = false) {
    const count = this.rows.length + this.sliderRows.length;
    this.activeIndex = Phaser.Math.Wrap(index, 0, count);
    this.listening = listening;

    const bindings = InputSettings.InputBinding;
    this.rows.forEach(({ action, bg, cap, value }, i) => {
      const focused = i === this.activeIndex;
      const capturing = focused && listening;
      const color = capturing ? amber : cyan;
      bg.setFillStyle(color, focused ? 0.12 : 0).setStrokeStyle(
        1,
        color,
        focused ? 0.9 : 0,
      );
      cap.setFillStyle(color, focused ? 1 : 0.08).setStrokeStyle(1, color, 0.4);
      const code = bindings[action];
      const isArrow = code >= keys.LEFT && code <= keys.DOWN;
      value
        .setText(capturing ? "•••" : (keyLabel(code) ?? "?"))
        .setScale(isArrow && !capturing ? 1.35 : 1)
        .setColor(focused ? "#07111b" : "#cfefff");
    });
    this.sliderRows.forEach(({ bg }, i) => {
      const focused = this.rows.length + i === this.activeIndex;
      bg.setFillStyle(cyan, focused ? 0.1 : 0.035).setStrokeStyle(
        focused ? 2 : 1,
        cyan,
        focused ? 0.95 : 0.16,
      );
    });

    const hint = this.rows[this.activeIndex]
      ? this.hint
      : "hints.mnu-controls-handling";
    this.textHint
      .setText(t(listening ? "hints.mnu-controls-capture" : hint))
      .setColor(listening ? "#ffca64" : "#b8d5ef");
  }

  private onKeyDown(event: KeyboardEvent) {
    const code = event.keyCode;
    // BaseMenu handles Esc first, including cancellation in close().
    if (code === keys.ESC) return;
    // Keep browser shortcuts such as Ctrl+R from resetting settings.
    if (!this.listening && (event.ctrlKey || event.metaKey || event.altKey))
      return;
    if (this.listening || code === keys.TAB) event.preventDefault();

    const slider = this.sliderRows[this.activeIndex - this.rows.length]?.slider;
    const adjusting = slider && (code === keys.LEFT || code === keys.RIGHT);
    if (event.repeat && !adjusting) return;

    if (this.listening) {
      this.captureKey(this.rows[this.activeIndex].action, event);
    } else if (code === keys.UP || code === keys.DOWN) {
      this.select(this.activeIndex + (code === keys.DOWN ? 1 : -1));
    } else if (code === keys.TAB) {
      this.select(slider ? 0 : this.rows.length);
    } else if (adjusting) {
      const delta = code === keys.RIGHT ? slider.step : -slider.step;
      this.setSliderValue(slider, InputSettings[slider.name] + delta);
    } else if (!slider && (code === keys.ENTER || code === keys.SPACE)) {
      this.select(this.activeIndex, true);
    } else if (code === keys.R) {
      InputSettings.resetToDefaults(slider ? "handling" : "bindings");
      this.refreshSliders();
      this.select(this.activeIndex);
      AudioBus.PlaySfx(this, "settings-reset");
    }
  }

  private captureKey(action: InputAction, event: KeyboardEvent) {
    const key = keyLabel(event.keyCode);
    // Enter must still be able to confirm the selected pause menu item.
    const reserved =
      event.keyCode === keys.ENTER &&
      ["moveUp", "moveDown", "pause", "resetRound"].includes(action);
    if (!key || reserved || event.isComposing) {
      this.textHint.setText(t("hints.mnu-controls-invalid"));
      return;
    }
    const conflict = InputSettings.bindKey(action, event.keyCode);
    if (conflict) {
      this.textHint.setText(
        t("hints.mnu-controls-conflict", {
          key,
          action: t(actionLabels[conflict]),
        }),
      );
      return;
    }
    this.select(this.activeIndex);
    AudioBus.PlaySfx(this, "ui-choose");
  }

  private setSliderValue(slider: Slider, value: number) {
    slider.set(value);
    this.refreshSliders();
  }

  protected override close() {
    if (this.listening) {
      this.select(this.activeIndex);
      return;
    }
    this.input.keyboard?.off("keydown", this.onKeyDown, this);
    super.close();
  }

  protected onEntranceCompleted(): void {}
  protected beforeClose(): void {}
}
