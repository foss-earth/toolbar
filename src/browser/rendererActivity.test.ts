// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { attachRendererActivity, RENDER_ACTIVITY_IDLE_DELAY_MS, type RenderActivitySource } from "./rendererActivity.js";

describe("attachRendererActivity", () => {
  it("reflects scheduler activity and restores the button on cleanup", () => {
    let listener: ((active: boolean) => void) | null = null;
    const unsubscribe = vi.fn();
    const source: RenderActivitySource = {
      isRendering: () => false,
      onActiveRenderChange: (nextListener) => {
        listener = nextListener;
        return unsubscribe;
      },
    };
    const button = document.createElement("button");
    button.title = "WebGPU renderer.";

    const detach = attachRendererActivity(button, source);

    expect(button.classList.contains("is-rendering")).toBe(false);
    expect(button.dataset.renderState).toBe("idle");
    expect(button.title).toContain("Idle");

    listener?.(true);
    expect(button.classList.contains("is-rendering")).toBe(true);
    expect(button.dataset.renderState).toBe("rendering");
    expect(button.title).toContain("Rendering");

    detach();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(button.classList.contains("is-rendering")).toBe(false);
    expect(button.dataset.renderState).toBeUndefined();
    expect(button.title).toBe("WebGPU renderer.");
  });

  it("keeps showing rendering through frames drawn one at a time, and goes idle once they stop", () => {
    vi.useFakeTimers();
    try {
      let listener: (active: boolean) => void = () => {};
      const button = document.createElement("button");
      const detach = attachRendererActivity(button, { isRendering: () => false, onActiveRenderChange: next => { listener = next; return () => {}; } });
      const shown: string[] = [];
      // A camera orbit at rest: each move draws one frame, and the scheduler stops between them.
      for (let frame = 0; frame < 30; frame++) {
        listener(true); listener(false); vi.advanceTimersByTime(16);
        shown.push(button.dataset.renderState ?? "");
      }
      expect(new Set(shown)).toEqual(new Set(["rendering"]));
      vi.advanceTimersByTime(RENDER_ACTIVITY_IDLE_DELAY_MS);
      expect(button.dataset.renderState).toBe("idle");
      expect(button.title).toContain("Idle");
      listener(true); listener(false);
      detach();
      vi.advanceTimersByTime(RENDER_ACTIVITY_IDLE_DELAY_MS);
      // Detached, a pending idle does not write the button back.
      expect(button.dataset.renderState).toBeUndefined();
    } finally { vi.useRealTimers(); }
  });
});
