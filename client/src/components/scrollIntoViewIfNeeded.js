export function scrollIntoViewIfNeeded(first, last = first) {
    if (!first || !last) return;

    const top = first.getBoundingClientRect().top;
    const bottom = last.getBoundingClientRect().bottom;
    const overflow = bottom - document.documentElement.clientHeight;
    const distance = top < 0 ? top : Math.max(0, Math.min(overflow, top));
    if (distance === 0) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: distance, behavior: reducedMotion ? "auto" : "smooth" });
}
