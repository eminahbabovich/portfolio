let hideTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Show a short message in the page's live region (BaseLayout), so screen readers
 * announce it too. A new message replaces the current one.
 */
export function showToast(message: string, durationMs = 2000): void {
  const region = document.getElementById("toast");
  if (!region) return;
  clearTimeout(hideTimer);
  region.textContent = message;
  region.dataset.visible = "";
  hideTimer = setTimeout(() => {
    delete region.dataset.visible;
    // Clear after the fade so the same message is announced again next time.
    setTimeout(() => {
      region.textContent = "";
    }, 300);
  }, durationMs);
}
