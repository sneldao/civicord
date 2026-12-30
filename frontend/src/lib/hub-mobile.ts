/**
 * Hub mobile mechanics — the canonical phone behaviour for hub surfaces
 * (docs/experience.md §4): the active scrolling card is reported via an
 * IntersectionObserver so the page can drive the pinned artifact, the jump
 * bar tracks it with aria-current, and the pinned artifact releases while a
 * text field is focused (so the keyboard never traps it).
 *
 * Species-agnostic: what "driving the artifact" means (switching a lens,
 * highlighting a row) is the caller's callback.
 */

export interface HubMobileOptions<T extends string> {
  /** Card id -> CSS selector, in jump-bar order. */
  tiles: Record<T, string>;
  /** Jump bar link selector; links carry data-jump="<card id>". */
  jumpLinkSelector: string;
  /** Called when a card becomes the active one under the pinned artifact. */
  onCardActive: (tile: T) => void;
  /** Body class toggled while a field is focused. Default "hub-nostick". */
  focusReleaseClass?: string;
}

export function initHubMobile<T extends string>(opts: HubMobileOptions<T>): void {
  const releaseClass = opts.focusReleaseClass ?? "hub-nostick";
  const jumpLinks = document.querySelectorAll<HTMLElement>(opts.jumpLinkSelector);

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const t = (e.target as HTMLElement).dataset.tileObs as T;
      opts.onCardActive(t);
      jumpLinks.forEach((a) =>
        a.setAttribute("aria-current", a.dataset.jump === t ? "true" : "false"));
    }
  }, { rootMargin: "-45% 0px -45% 0px" });

  for (const t of Object.keys(opts.tiles) as T[]) {
    const elx = document.querySelector<HTMLElement>(opts.tiles[t]);
    if (elx) { elx.dataset.tileObs = t; io.observe(elx); }
  }

  // release the pinned artifact while a field is focused (keyboard)
  document.addEventListener("focusin", (e) => {
    if ((e.target as HTMLElement).matches("input, textarea, select")) {
      document.body.classList.add(releaseClass);
    }
  });
  document.addEventListener("focusout", () => {
    document.body.classList.remove(releaseClass);
  });
}
