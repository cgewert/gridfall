import Phaser from "phaser";
import i18next from "i18next";
import { InputSettings } from "../services/InputSettings";
import { actionLabels, inputActions, keyLabel } from "../ui/keyBindings";

export class HelpScene extends Phaser.Scene {
  public static readonly KEY = "HelpScene";

  constructor() {
    super(HelpScene.KEY);
  }

  public create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.97);

    const title = i18next.t("labels.mnu-help");
    this.add
      .text(width / 2, height * 0.12, title, {
        fontFamily: "Orbitron",
        fontSize: "40px",
      })
      .setOrigin(0.5);

    const bindings = InputSettings.InputBinding;
    const style = { fontFamily: "Orbitron, sans-serif", fontSize: "22px" };
    const addRow = (i: number, label: string, control: string) => {
      const y = height * 0.22 + i * 42;
      this.add.text(width * 0.25, y, label, style).setOrigin(0, 0.5);

      this.add
        .text(width * 0.75, y, control, style)
        .setColor("#70faff")
        .setOrigin(1, 0.5);
    };

    inputActions.forEach((action, i) => {
      addRow(
        i,
        i18next.t(actionLabels[action]),
        keyLabel(bindings[action]) ?? "?",
      );
    });
    addRow(
      inputActions.length,
      i18next.t("controls.boardZoom"),
      i18next.t("controls.zoomWheel"),
    );

    const hint = "ESC: " + i18next.t("labels.back");
    this.add
      .text(width / 2, height * 0.9, hint, {
        fontFamily: "Orbitron",
        fontSize: "18px",
      })
      .setOrigin(0.5);

    this.input.keyboard?.on("keydown-ESC", () => {
      this.scene.start("MainMenuScene");
    });

    // TODO: If pointer controls are added, re-enable this.
    // this.input.once("pointerdown", () => {
    //   this.scene.start("MainMenuScene");
    // });
  }
}
