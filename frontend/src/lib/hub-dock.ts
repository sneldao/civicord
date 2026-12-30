/**
 * Hub tile dock — the canonical mechanics for switching board tiles on and
 * off: aria-pressed chips, localStorage persistence, animated reflow via
 * view transitions (skipped under reduced motion), and forced re-shows when
 * deep links or user actions need a hidden tile (forced shows don't persist).
 *
 * Species-agnostic: the caller supplies tile ids, selectors, and the pure
 * layout function. Behavioural hooks (e.g. resizing a canvas after reflow)
 * go through onAfterApply.
 */

export interface HubDockOptions<T extends string> {
  /** The grid board element. */
  board: HTMLElement | null;
  /** Tile id -> CSS selector of the tile element. */
  tileSelectors: Record<T, string>;
  /** Stable order of toggleable tiles (drives chip state + layout input). */
  order: readonly T[];
  /** Pure layout: visibility map -> grid-template-areas value. */
  template: (vis: Record<T, boolean>) => string;
  /** localStorage key, e.g. "ke-tiles". */
  storageKey: string;
  /** Selector for the toggle chips; each carries data-tile="<id>". */
  chipSelector: string;
  /** Called after every apply (e.g. resize canvases). Runs in rAF + 320ms. */
  onAfterApply?: () => void;
  /** Reduced-motion check; view transitions are skipped when true. */
  reduced?: () => boolean;
}

export interface HubDock<T extends string> {
  /** Current visibility map (live reference — mutate via toggle/ensure). */
  vis: Record<T, boolean>;
  /** Re-apply layout; persist=true writes the visibility map to storage. */
  apply: (persist: boolean) => void;
  /** Show a hidden tile without persisting (deep links, user actions). */
  ensure: (tile: T) => void;
}

export function initHubDock<T extends string>(opts: HubDockOptions<T>): HubDock<T> {
  const vis = Object.fromEntries(opts.order.map((t) => [t, true])) as Record<T, boolean>;
  try {
    const saved = JSON.parse(localStorage.getItem(opts.storageKey) || "null");
    if (saved && typeof saved === "object") {
      for (const t of opts.order) if (typeof saved[t] === "boolean") vis[t] = saved[t];
    }
  } catch {}

  const apply = (persist: boolean) => {
    if (opts.board) {
      opts.board.style.gridTemplateAreas = opts.template(vis);
      for (const t of opts.order) {
        document
          .querySelector<HTMLElement>(opts.tileSelectors[t])
          ?.toggleAttribute("data-hidden", !vis[t]);
      }
    }
    document.querySelectorAll<HTMLElement>(opts.chipSelector).forEach((b) => {
      b.setAttribute("aria-pressed", String(vis[b.dataset.tile as T]));
    });
    if (persist) {
      try { localStorage.setItem(opts.storageKey, JSON.stringify(vis)); } catch {}
    }
    if (opts.onAfterApply) {
      requestAnimationFrame(() => opts.onAfterApply?.());
      setTimeout(() => opts.onAfterApply?.(), 320);
    }
  };

  const applyVT = (persist: boolean) => {
    const d = document as any;
    if (persist && d.startViewTransition && !(opts.reduced?.() ?? false)) {
      d.startViewTransition(() => apply(persist));
    } else {
      apply(persist);
    }
  };

  const ensure = (tile: T) => {
    if (!vis[tile]) { vis[tile] = true; apply(false); }
  };

  document.querySelectorAll<HTMLElement>(opts.chipSelector).forEach((b) => {
    b.addEventListener("click", () => {
      const t = b.dataset.tile as T;
      vis[t] = !vis[t];
      applyVT(true);
    });
  });
  apply(false);

  return { vis, apply, ensure };
}
