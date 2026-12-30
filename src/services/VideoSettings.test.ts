import { afterEach, expect, it, vi } from "vitest";
import { VideoSettings } from "./VideoSettings";

afterEach(() => vi.unstubAllGlobals());

it("keeps background video on by default and restores an explicit opt-out", async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });

  VideoSettings.load();
  expect(VideoSettings.get()).toBe(true);
  VideoSettings.set(false);
  expect(VideoSettings.get()).toBe(false);
  expect(storage.get("gridfall.video.v1")).toBe("false");

  vi.resetModules();
  const { VideoSettings: reloaded } = await import("./VideoSettings");
  reloaded.load();
  expect(reloaded.get()).toBe(false);
  reloaded.set(true);
  expect(storage.get("gridfall.video.v1")).toBe("true");
});

it("allows toggling for the current session when storage is unavailable", () => {
  vi.stubGlobal("localStorage", undefined);
  VideoSettings.set(false);
  expect(VideoSettings.get()).toBe(false);
  VideoSettings.set(true);
  expect(VideoSettings.get()).toBe(true);
});
