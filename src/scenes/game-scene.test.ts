import { EventEmitter } from "node:events";
import { afterAll, expect, it, vi } from "vitest";
import { GameMode, Rotation } from "../game";
import { gridZoom } from "../layout/GridZoom";
import { SHAPE_TO_BLOCKSKIN_FRAME, SHAPES } from "../shapes";
import { VideoSettings } from "../services/VideoSettings";
import { TspinCallout } from "../ui/callouts/TspinCallout";
import { GameScene } from "./game-scene";
import { MainMenuScene } from "./main-menu-scene";

// Keep the real board, line detection and scoring without starting the renderer.
vi.mock("phaser", () => {
  const phaser = {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { KeyCodes: {} } },
  };
  vi.stubGlobal("Phaser", phaser);
  return { default: phaser, Scene: phaser.Scene };
});
vi.mock("../services/AudioBus", () => ({ AudioBus: { PlaySfx: vi.fn() } }));
afterAll(() => vi.unstubAllGlobals());

function createScene(gameMode: GameMode) {
  const scene = new GameScene();
  scene.init({ gameMode });
  Object.assign(scene, {
    currentTetrimino: { clear: vi.fn() },
    particleManager: { emitParticleAt: vi.fn() },
    comboText: { setText: vi.fn() },
    createPieceBlocks: vi.fn(),
    updatePiecePosition: vi.fn(),
    updateGhost: vi.fn(),
    drawLockedBlocks: vi.fn(),
    playClearSfx: vi.fn(),
    spawnPiece: vi.fn(),
  });
  return scene;
}

it("keeps the labels and overlays at screen size throughout a wheel zoom", () => {
  const scene = createScene(GameMode.ASCENT);
  const Zoom: typeof Phaser.Cameras.Scene2D.Effects.Zoom = require("phaser/src/cameras/2d/effects/Zoom");
  const camera = Object.assign(new EventEmitter(), { zoom: gridZoom.scale });
  const effect = new Zoom(camera as unknown as Phaser.Cameras.Scene2D.Camera);
  Object.assign(camera, { zoomTo: effect.start.bind(effect) });
  const panel = () => ({
    setPosition: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
  });
  const backdrop = panel();
  const overlay = panel();
  const statsPanel = panel();
  const holdBox = { setLabelScale: vi.fn() };
  const nextPreview = { setLabelScale: vi.fn() };
  Object.assign(scene, {
    cameras: { main: camera },
    _viewPortHalfWidth: 800, _viewPortHalfHeight: 450,
    backdrop, overlay, statsPanel, holdBox, nextPreview,
  });
  const pointer = { event: { deltaMode: 0 } } as Phaser.Input.Pointer;
  for (let n = 0; n < 4; n++) scene["onGridWheel"](pointer, [], 0, 100);
  for (const delta of [50, 100]) {
    effect.update(0, delta);
    const inverse = 1 / camera.zoom;
    for (const layer of [backdrop, overlay]) {
      expect(layer.setPosition).toHaveBeenLastCalledWith(
        800 * (1 - inverse), 450 * (1 - inverse),
      );
      expect(layer.setScale).toHaveBeenLastCalledWith(inverse);
    }
    expect(statsPanel.setScale).toHaveBeenLastCalledWith(inverse);
    expect(holdBox.setLabelScale).toHaveBeenLastCalledWith(inverse);
    expect(nextPreview.setLabelScale).toHaveBeenLastCalledWith(inverse);
  }
  expect(camera.zoom).toBe(0.6);
  scene["isPaused"] = true;
  scene["onGridWheel"](pointer, [], 0, -100);
  expect(effect.isRunning).toBe(false);
  scene["isPaused"] = false;
  for (let n = 0; n < 4; n++) scene["onGridWheel"](pointer, [], 0, -100);
  effect.update(0, 150);
  expect(camera.zoom).toBe(0.8);
});

it("keeps all four lock cells and the original row positions for a neon Quad", () => {
  const scene = createScene(GameMode.INFINITY);
  const flash = vi.fn();
  Object.assign(scene, {
    neon: { flash },
    currentTetriminoType: "I",
    currentShape: SHAPES.I[Rotation.RIGHT],
    currentPosition: { x: 7, y: 16 },
  });
  for (const row of scene["grid"].slice(-4)) row.fill("J", 0, 9);
  scene["lockTetrimino"]();

  expect(flash).toHaveBeenCalledTimes(44);
  for (let y = 16; y < 20; y++) {
    expect(flash).toHaveBeenCalledWith(9, y, SHAPE_TO_BLOCKSKIN_FRAME.I, "lock");
    expect(flash).toHaveBeenCalledWith(0, y, SHAPE_TO_BLOCKSKIN_FRAME.J, "clear");
    expect(flash).toHaveBeenCalledWith(9, y, SHAPE_TO_BLOCKSKIN_FRAME.I, "clear");
  }
});

it("loads both neon sheets before the skin selector or game can open", () => {
  const menu = new MainMenuScene();
  const load = { audio: vi.fn(), spritesheet: vi.fn() };
  Object.assign(menu, { load });
  menu.preload();
  for (const key of ["neon", "neon-outline"]) {
    expect(load.spritesheet).toHaveBeenCalledWith(
      key,
      `assets/gfx/spritesheets/${key}.png`,
      { frameWidth: 30, frameHeight: 30 },
    );
  }
});

it("loads the background video only if enabled", () => {
  const scene = createScene(GameMode.ASCENT);
  const load = { audio: vi.fn(), image: vi.fn(), video: vi.fn() };
  Object.assign(scene, { load });
  const video = vi.spyOn(VideoSettings, "get").mockReturnValue(false);
  try {
    scene.preload();
    expect(load.video).not.toHaveBeenCalled();

    video.mockReturnValue(true);
    scene.preload();
    expect(load.video).toHaveBeenCalledWith("bubbles", "assets/mov/bubbles.mp4");
  } finally {
    video.mockRestore();
  }
});

function addTspinCallout(scene: GameScene) {
  // Run Phaser's tween logic in fixed time steps without a canvas or real clock.
  const TweenManager: typeof Phaser.Tweens.TweenManager = require("phaser/src/tweens/TweenManager");
  Object.assign(scene, { sys: { events: new EventEmitter() } });
  const tweens = new TweenManager(scene);
  scene.tweens = tweens;
  tweens.getDelta = () => 10;

  const image = {
    alpha: 1,
    visible: true,
    texture: "",
    setDepth: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setTexture(key: string) {
      this.texture = key;
      return this;
    },
    setVisible(visible: boolean) {
      this.visible = visible;
      return this;
    },
    setAlpha(alpha: number) {
      this.alpha = alpha;
      return this;
    },
  };
  const callout = new TspinCallout(
    scene,
    image as unknown as Phaser.GameObjects.Image,
  );
  scene["tspinCallout"] = callout;

  function advance(ms: number) {
    for (let elapsed = 0; elapsed < ms; elapsed += 10) tweens.step();
  }
  return {
    image,
    callout,
    advance,
    activeTweens: () => tweens.getTweensOf(image),
  };
}

it.each([
  { gameMode: GameMode.ASCENT, perfectClear: false, firstScore: 800 },
  { gameMode: GameMode.INFINITY, perfectClear: true, firstScore: 2800 },
])(
  "uses the old level for a Quad crossing 10 lines (Perfect Clear: $perfectClear)",
  ({ gameMode, perfectClear, firstScore }) => {
    const scene = createScene(gameMode);
    Object.assign(scene, {
      linesCleared: 9,
      currentTetriminoType: "I",
      currentShape: SHAPES.I[Rotation.RIGHT],
      currentPosition: { x: 7, y: 16 },
    });

    const grid = scene["grid"];
    if (!perfectClear) grid[15][0] = "J";
    for (const row of grid.slice(-4)) row.fill("J", 0, 9);
    scene["lockTetrimino"]();
    expect(scene["scoreState"]).toMatchObject({ score: firstScore, level: 2 });

    // The following back-to-back Perfect Clear and combo use the new level.
    for (const row of grid.slice(-4)) row.fill("J", 0, 9);
    scene["lockTetrimino"]();
    expect(scene["scoreState"].score).toBe(firstScore + (1200 + 3200 + 50) * 2);
  },
);

it("scores and announces a DT Cannon as a T-Spin Double then a T-Spin Triple", () => {
  const scene = createScene(GameMode.INFINITY);
  const { image, advance, activeTweens } = addTspinCallout(scene);

  // The Double removes the two rows above the Triple slot.
  const rows = [
    "....##....",
    ".#..#.....",
    "#...######",
    "##.#######",
    "#####.####",
    "#####..###",
    "#####.####",
  ];
  scene["grid"].slice(-rows.length).forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (rows[y][x] === "#") row[x] = "J";
    }
  });

  function placeT(rotation: Rotation, x: number, y: number) {
    scene["currentTetriminoType"] = "T";
    scene["currentShape"] = SHAPES.T[rotation];
    scene["currentRotationIndex"] = rotation;
    scene["currentPosition"] = { x, y };
    scene["lastMoveWasRotation"] = false;
  }

  placeT(Rotation.RIGHT, 1, 14);
  expect(scene["rotatePiece"]("right")).toBe(true);
  scene["hardDrop"]();
  expect(scene["linesCleared"]).toBe(2);
  expect(scene["scoreState"].score).toBe(1200);
  advance(1000);
  expect(image).toMatchObject({
    texture: "tspin_double",
    visible: true,
    alpha: 1,
  });
  const [doubleTween] = activeTweens();

  // Slide under the overhang and kick down two rows into the remaining slot.
  placeT(Rotation.SPAWN, 6, 15);
  expect(scene["moveTetrimino"](-1)).toBe(true);
  expect(scene["rotatePiece"]("right")).toBe(true);
  expect(scene["currentPosition"]).toEqual({ x: 4, y: 17 });
  scene["hardDrop"]();
  expect(scene["linesCleared"]).toBe(5);
  expect(scene["scoreState"].score).toBe(1200 + 1600 * 1.5 + 50);
  expect(doubleTween.isDestroyed()).toBe(true);
  expect(activeTweens()).toHaveLength(1);
  expect(image).toMatchObject({
    texture: "tspin_triple",
    visible: true,
    alpha: 0,
  });

  // The old Double would finish now. Its callback must not hide the Triple.
  advance(1200);
  expect(image).toMatchObject({
    texture: "tspin_triple",
    visible: true,
    alpha: 1,
  });
  advance(1000);
  expect(image).toMatchObject({ visible: false, alpha: 0 });
  expect(activeTweens()).toHaveLength(0);
});

it("restarts the same T-Spin graphic and can cancel it mid-animation", () => {
  const { image, callout, advance, activeTweens } = addTspinCallout(
    createScene(GameMode.ASCENT),
  );
  callout.show(1);
  advance(400);
  expect(image.alpha).toBeGreaterThan(0);
  callout.show(1);
  expect(activeTweens()).toHaveLength(1);
  expect(image).toMatchObject({
    texture: "tspin_single",
    visible: true,
    alpha: 0,
  });
  advance(400);
  callout.hide();
  expect(activeTweens()).toHaveLength(0);
  expect(image).toMatchObject({ visible: false, alpha: 0 });
});
