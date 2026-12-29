import { afterAll, expect, it, vi } from "vitest";
import { GameMode, Rotation } from "../game";
import { SHAPES } from "../shapes";
import { GameScene } from "./game-scene";

// Keep the real board, line detection and scoring without starting the renderer.
vi.mock("phaser", () => {
  const phaser = {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { KeyCodes: {} } },
  };
  vi.stubGlobal("Phaser", phaser);
  return { default: phaser };
});
vi.mock("../services/AudioBus", () => ({ AudioBus: { PlaySfx: vi.fn() } }));
afterAll(() => vi.unstubAllGlobals());

it.each([
  { gameMode: GameMode.ASCENT, perfectClear: false, firstScore: 800 },
  { gameMode: GameMode.INFINITY, perfectClear: true, firstScore: 2800 },
])(
  "uses the old level for a Quad crossing 10 lines (Perfect Clear: $perfectClear)",
  ({ gameMode, perfectClear, firstScore }) => {
    const scene = new GameScene();
    scene.init({ gameMode });
    Object.assign(scene, {
      linesCleared: 9,
      currentTetriminoType: "I",
      currentShape: SHAPES.I[Rotation.RIGHT],
      currentPosition: { x: 7, y: 16 },
      currentTetrimino: { clear: vi.fn() },
      particleManager: { emitParticleAt: vi.fn() },
      comboText: { setText: vi.fn() },
      drawLockedBlocks: vi.fn(),
      playClearSfx: vi.fn(),
      spawnPiece: vi.fn(),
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
