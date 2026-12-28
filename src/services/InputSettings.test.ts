import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Phaser from "phaser";
import { InputSettings } from "./InputSettings";
import { SettingsEvents } from "./SettingsEvents";
import { inputActions, keyLabel } from "../ui/keyBindings";

// Use Phaser's actual codes without booting its browser renderer in Node.
vi.mock("phaser", () => ({
  default: {
    Input: {
      Keyboard: {
        KeyCodes: require("phaser/src/input/keyboard/keys/KeyCodes"),
      },
    },
    Math: { Clamp: require("phaser/src/math/Clamp") },
  },
}));

const keys = Phaser.Input.Keyboard.KeyCodes;
const emit = vi.fn();

describe("input bindings", () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    InputSettings.init({ events: { emit } } as unknown as Phaser.Game);
    InputSettings.resetToDefaults();
    emit.mockClear();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("displays every action and names the default keys", () => {
    const bindings = InputSettings.InputBinding;
    expect([...inputActions].sort()).toEqual(Object.keys(bindings).sort());
    for (const code of Object.values(bindings)) {
      expect(keyLabel(code)).toBeTruthy();
    }
    expect(keyLabel(keys.ONE)).toBe("1");
    expect(keyLabel(keys.NUMPAD_ONE)).toBe("NUM 1");
  });

  it("saves a single change and emits the updated settings once", () => {
    const inputs = { ...InputSettings.InputBinding, moveLeft: keys.A };
    InputSettings.bindKey("moveLeft", keys.A);
    expect(InputSettings.InputBinding).toEqual(inputs);
    const saved = JSON.parse(localStorage.getItem("gridfall.input.v1")!);
    expect(saved.inputs).toEqual(inputs);
    expect(emit).toHaveBeenCalledExactlyOnceWith(
      SettingsEvents.InputChanged,
      saved,
    );
  });

  it("keeps all bindings intact when two active actions would collide", () => {
    const before = InputSettings.InputBinding;
    expect(InputSettings.bindKey("moveLeft", keys.RIGHT)).toBe("moveRight");
    expect(InputSettings.bindKey("moveUp", keys.R)).toBe("resetRound");
    expect(InputSettings.bindKey("pause", keys.DOWN)).toBe("moveDown");
    expect(InputSettings.InputBinding).toEqual(before);
    expect(emit).not.toHaveBeenCalled();
  });

  it("allows keys shared by distinct contexts and the original hold binding", () => {
    InputSettings.bindKey("softDrop", keys.S);
    InputSettings.bindKey("moveDown", keys.S);
    InputSettings.bindKey("hold", keys.H);
    InputSettings.bindKey("hold", keys.C);
    expect(InputSettings.InputBinding).toMatchObject({
      softDrop: keys.S,
      moveDown: keys.S,
      hold: keys.C,
      rotate180: keys.C,
    });
  });

  it("resets bindings and timing independently", () => {
    const defaults = InputSettings.InputBinding;
    const das = InputSettings.DAS;
    InputSettings.setDAS(110);
    InputSettings.bindKey("pause", keys.K);
    InputSettings.resetToDefaults("bindings");
    expect(InputSettings.DAS).toBe(110);
    expect(InputSettings.InputBinding).toEqual(defaults);
    InputSettings.bindKey("pause", keys.K);
    InputSettings.resetToDefaults("handling");
    expect(InputSettings.DAS).toBe(das);
    expect(InputSettings.InputBinding.pause).toBe(keys.K);
  });

  it("fills missing actions from defaults when loading older settings", () => {
    const defaults = InputSettings.InputBinding;
    localStorage.setItem(
      "gridfall.input.v1",
      JSON.stringify({
        dasMs: 135,
        inputs: { hardDrop: keys.F },
      }),
    );
    InputSettings.load();
    expect(InputSettings.DAS).toBe(135);
    expect(InputSettings.InputBinding).toEqual({
      ...defaults,
      hardDrop: keys.F,
    });
  });
});
