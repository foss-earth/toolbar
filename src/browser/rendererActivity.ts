/** Structural interface keeps the HUD independent of the rendering engine. */
export interface RenderActivitySource {
  isRendering(): boolean;
  onActiveRenderChange(listener: (active: boolean) => void): () => void;
}

/**
 * How long the button keeps showing rendering once the scheduler goes idle.
 * Frames drawn on demand, one per camera move, stop and start the scheduler
 * every frame; shown as they are, the indicator restarts each frame and looks
 * off while the view is plainly moving.
 */
export const RENDER_ACTIVITY_IDLE_DELAY_MS = 500;

/** Reflect scheduler activity; no polling or animation loop while idle, one timer to show it idle. */
export function attachRendererActivity(button: HTMLElement, source: RenderActivitySource): () => void {
  const originalTitle = button.title;
  const owner = button.ownerDocument.defaultView ?? globalThis;
  let shown: boolean | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  const clearIdleTimer = (): void => {
    if (idleTimer !== null) { owner.clearTimeout(idleTimer); idleTimer = null; }
  };
  const show = (active: boolean): void => {
    shown = active;
    button.classList.toggle("is-rendering", active);
    button.dataset.renderState = active ? "rendering" : "idle";
    button.title = `${originalTitle} ${active ? "Rendering" : "Idle — rendering on demand"}.`;
  };
  return bindActivity(
    listener => source.onActiveRenderChange(listener),
    () => source.isRendering(),
    active => {
      if (active) { clearIdleTimer(); if (shown !== true) show(true); return; }
      if (shown !== true) { show(false); return; }
      if (idleTimer === null) idleTimer = owner.setTimeout(() => { idleTimer = null; show(false); }, RENDER_ACTIVITY_IDLE_DELAY_MS);
    },
    () => {
      clearIdleTimer();
      shown = null;
      button.classList.remove("is-rendering");
      delete button.dataset.renderState;
      button.title = originalTitle;
    },
  );
}

export interface TileStreamingSource {
  isStreamingTiles(): boolean;
  onTilesStreamingChange(listener: (streaming: boolean) => void): () => void;
}

/** Bind tile loading independently of render activity, including loads already in progress. */
export function attachTileStreamingActivity(button: HTMLElement, source: TileStreamingSource): () => void {
  return bindActivity(
    listener => source.onTilesStreamingChange(listener),
    () => source.isStreamingTiles(),
    streaming => { button.classList.toggle("is-streaming", streaming); },
    () => { button.classList.remove("is-streaming"); },
  );
}

/** Own only this presentation subscription and the supplied element's activity state. */
function bindActivity(
  subscribe: (listener: (active: boolean) => void) => () => void,
  read: () => boolean,
  update: (active: boolean) => void,
  restore: () => void,
): () => void {
  let disposed = false;
  let unsubscribe: (() => void) | undefined;
  const listener = (active: boolean): void => { if (!disposed) update(active); };
  const detach = (): void => {
    if (disposed) return;
    disposed = true;
    try { unsubscribe?.(); } finally { restore(); }
  };
  try {
    unsubscribe = subscribe(listener);
    listener(read());
  } catch (error) {
    try { detach(); } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "Toolbar activity startup and cleanup failed.");
    }
    throw error;
  }
  return detach;
}
