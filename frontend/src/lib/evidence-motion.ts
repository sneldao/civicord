/**
 * Evidence choreography: draw explanatory connectors and reveal verification
 * steps in sequence. Numbers render at their final values — nothing animates a
 * figure through values that were never observed. Once-only, deterministic,
 * viewport-triggered, and disabled for reduced motion.
 */

function reducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function finishImmediately(root: ParentNode): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-motion-evidence]")) {
    el.classList.add("motion-done");
  }
}

export function initEvidenceMotion(root: ParentNode = document): () => void {
  const scopes = [...root.querySelectorAll<HTMLElement>("[data-motion-evidence]")];
  if (!scopes.length) return () => {};

  if (reducedMotion() || !("IntersectionObserver" in window)) {
    finishImmediately(root);
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const scope = entry.target as HTMLElement;
        scope.classList.add("motion-done");
        io.unobserve(scope);
      }
    },
    { threshold: 0.25, rootMargin: "0px 0px -6% 0px" }
  );

  for (const scope of scopes) io.observe(scope);

  return () => {
    io.disconnect();
  };
}
