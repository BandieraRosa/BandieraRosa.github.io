export function computeReadingProgress(articleEl: HTMLElement): number {
  const rect = articleEl.getBoundingClientRect();
  const total = Math.max(
    1,
    articleEl.scrollHeight - window.innerHeight * 0.65,
  );
  const passed = Math.max(0, -rect.top + window.innerHeight * 0.25);
  return Math.min(100, Math.max(0, (passed / total) * 100));
}
