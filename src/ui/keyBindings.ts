import Phaser from "phaser";
import type { InputAction } from "../services/InputSettings";

export const actionLabels: Record<InputAction, string> = {
  moveLeft: "controls.moveLeft",
  moveRight: "controls.moveRight",
  softDrop: "controls.softDrop",
  hardDrop: "controls.hardDrop",
  rotateCCW: "controls.rotateCounterClockwise",
  rotateCW: "controls.rotateClockwise",
  rotate180: "controls.rotate180",
  hold: "controls.hold",
  holdAlternative: "controls.holdAlternative",
  pause: "controls.pause",
  moveUp: "controls.moveUp",
  moveDown: "controls.moveDown",
  resetRound: "controls.restartRound",
};

export const inputActions = Object.keys(actionLabels) as InputAction[];

const codes = Phaser.Input.Keyboard.KeyCodes;
const keyNames = new Map<number, string>(
  Object.entries(codes).map(([name, code]) => [
    code,
    name.replace(/_FIREFOX.*$/, "").replace(/_/g, " "),
  ]),
);

// Use the symbols printed on the keys instead of Phaser's constant names.
for (let i = 0; i <= 9; i++) {
  keyNames.set(codes.ZERO + i, String(i));
  keyNames.set(codes.NUMPAD_ZERO + i, `NUM ${i}`);
}

for (const [code, label] of Object.entries({
  [codes.LEFT]: "←",
  [codes.RIGHT]: "→",
  [codes.UP]: "↑",
  [codes.DOWN]: "↓",
  [codes.NUMPAD_ADD]: "NUM +",
  [codes.NUMPAD_SUBTRACT]: "NUM -",
  106: "NUM *",
  110: "NUM .",
  111: "NUM /",
  [codes.SEMICOLON]: ";",
  [codes.PLUS]: "+",
  [codes.COMMA]: ",",
  [codes.MINUS]: "-",
  [codes.PERIOD]: ".",
  [codes.FORWARD_SLASH]: "/",
  [codes.BACK_SLASH]: "\\",
  [codes.QUOTES]: "'",
  [codes.BACKTICK]: "`",
  [codes.OPEN_BRACKET]: "[",
  [codes.CLOSED_BRACKET]: "]",
})) {
  keyNames.set(Number(code), label);
}

export function keyLabel(code: number) {
  return keyNames.get(code);
}
