export function scrollIntoViewIfNeeded(first, last = first) {
    if (!first || !last) return;

    const list = first.closest(".schedule-list");
    const visibleTop = list?.querySelector("thead")?.getBoundingClientRect().bottom ?? 0;
    const visibleBottom = list?.getBoundingClientRect().bottom ?? document.documentElement.clientHeight;
    const top = first.getBoundingClientRect().top - visibleTop;
    const overflow = last.getBoundingClientRect().bottom - visibleBottom;
    const distance = top < 0 ? top : Math.max(0, Math.min(overflow, top));
    if (distance === 0) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (list ?? window).scrollBy({ top: distance, behavior: reducedMotion ? "auto" : "smooth" });
}
