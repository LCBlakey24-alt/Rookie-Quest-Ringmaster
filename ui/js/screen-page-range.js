// One range implementation for page-sized views; no discarded items.
(() => {
  function range(total, size, requested) {
    total = Math.max(0, Math.floor(Number(total) || 0));
    size = Math.max(1, Math.floor(Number(size) || 1));
    const pages = Math.max(1, Math.ceil(total / size));
    const page = Math.min(pages - 1, Math.max(0, Math.floor(Number(requested) || 0)));
    return { total, page, pages, start: page * size, end: Math.min(total, (page + 1) * size) };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = range;
  if (typeof window !== "undefined") window.RingmasterScreenRange = range;
})();
