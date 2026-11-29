/**
 * Wow card behaviour: with a mouse the card leans toward the pointer (up to maxDeg) and a
 * temper-colour sheen follows it. Touch devices get no tilt, only one sheen pass when the
 * card scrolls into view. Nothing runs with prefers-reduced-motion.
 */
export function initTilt(card: HTMLElement, maxDeg = 6): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          card.dataset.sheenPass = "";
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(card);
    return;
  }

  let frame = 0;

  card.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.setProperty(
        "--tilt-x",
        `${((0.5 - y) * 2 * maxDeg).toFixed(2)}deg`,
      );
      card.style.setProperty(
        "--tilt-y",
        `${((x - 0.5) * 2 * maxDeg).toFixed(2)}deg`,
      );
      card.style.setProperty("--sheen-x", `${(x * 100).toFixed(1)}%`);
      card.dataset.tilting = "";
    });
  });

  card.addEventListener("pointerleave", () => {
    cancelAnimationFrame(frame);
    card.style.removeProperty("--tilt-x");
    card.style.removeProperty("--tilt-y");
    delete card.dataset.tilting;
  });
}
