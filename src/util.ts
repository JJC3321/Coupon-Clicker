export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const jitter = (min: number, max: number) =>
  sleep(min + Math.random() * (max - min));

export async function waitFor(
  predicate: () => boolean,
  timeoutMs: number,
  intervalMs = 200,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() >= deadline) return false;
    await sleep(intervalMs);
  }
  return true;
}

/** Scrolls to the bottom until `count` stops growing, for lazily loaded lists. */
export async function scrollToLoad(
  count: () => number,
  stopped: () => boolean,
  beforeScroll?: () => void,
): Promise<void> {
  let last = -1;
  let stable = 0;
  for (let i = 0; i < 100 && stable < 3 && !stopped(); i++) {
    beforeScroll?.();
    window.scrollTo(0, document.body.scrollHeight);
    await sleep(1000);
    const current = count();
    stable = current === last ? stable + 1 : 0;
    last = current;
  }
  window.scrollTo(0, 0);
}

/** Visible text of an element as separate trimmed, non-empty pieces. */
export function textLines(el: Element): string[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const lines: string[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.replace(/\s+/g, " ").trim();
    if (text) lines.push(text);
  }
  return lines;
}
