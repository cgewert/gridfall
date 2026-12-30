import { afterEach, expect, it, vi } from "vitest";
import { GridZoom } from "./GridZoom";

afterEach(() => vi.unstubAllGlobals());

it("shares five-point steps between the options and wheel and restores both limits", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  const zoom = new GridZoom();
  expect(zoom.percentage).toBe(80);
  expect(zoom.scale).toBe(0.8);
  expect(zoom.adjust(1)).toBe(true);
  expect(new GridZoom().percentage).toBe(85);
  for (let n = 0; n < 3; n++) zoom.scroll(-100);
  expect(zoom.scale).toBe(1);
  expect(new GridZoom().percentage).toBe(100);
  expect(zoom.adjust(1)).toBe(false);
  expect(zoom.scroll(-100)).toBe(false);
  expect(zoom.scroll(100)).toBe(true);
  expect(zoom.scale).toBe(0.95);
  for (let n = 0; n < 10; n++) zoom.scroll(100);
  expect(zoom.scale).toBe(0.6);
  expect(zoom.adjust(-1)).toBe(false);
  expect(zoom.scroll(100)).toBe(false);
  expect(new GridZoom().scale).toBe(0.6);
  expect(zoom.scroll(-3, 1)).toBe(true);
  expect(zoom.scale).toBe(0.65);
});

it("accumulates small pixel movements and discards a partial step on reversal", () => {
  vi.stubGlobal("localStorage", undefined);
  const zoom = new GridZoom();
  zoom.scroll(100);
  expect(zoom.scroll(0)).toBe(false);
  expect(zoom.scroll(30)).toBe(false);
  expect(zoom.scroll(-20)).toBe(false);
  expect(zoom.scroll(-20)).toBe(true);
  expect(zoom.scale).toBe(0.8);
});

it("clears partial wheel movement when adjusting the zoom in the menu without storage", () => {
  vi.stubGlobal("localStorage", undefined);
  const zoom = new GridZoom();
  expect(zoom.scroll(30)).toBe(false);
  expect(zoom.adjust(-1)).toBe(true);
  expect(zoom.scroll(10)).toBe(false);
  expect(zoom.scale).toBe(0.75);
});

it.each(["", "85.5", "10", "120", "invalid"])(
  "ignores an invalid saved zoom (%s)",
  (value) => {
    vi.stubGlobal("localStorage", { getItem: () => value });
    expect(new GridZoom().scale).toBe(0.8);
  },
);
