// Target Circle adapter. Most Circle deals apply automatically at checkout;
// only "Coupons to apply" and bonuses have a Save/Apply button to press.
// Detection logic adapted from nathanrcast/clip-all-coupons (MIT).
import type { SavedOffer, SiteAdapter } from "../types";
import { jitter, scrollToLoad, sleep, waitFor } from "../util";
import { describeCoupon } from "./describe";

const SAVE_BUTTON_SELECTOR = [
  'button[data-test="save-circle-offer-button"]',
  'button[data-test="save-button"]',
  'button[data-test="cta-offer"]',
  '[data-test="cta-offer"] button',
].join(", ");
const SAVE_START_RE = /^(save|activate|apply)\b/i;
const DONE_RE =
  /^(offer\s+)?(saved|applied|activated)\b|^remove\b|^unsave\b|applied in cart|already saved/i;
// "Save to favorites", "Save for later", "Apply filters" are not Circle offers.
const NOT_OFFER_RE = /favorite|for later|\blist\b|filter|registry|promo|gift ?card/i;
const MAXED_RE =
  /free up some space|max(ed)?\s*(deals|offers)|offer limit|no more room/i;

function labels(button: HTMLElement) {
  const aria = (button.getAttribute("aria-label") ?? "").trim();
  const text = (button.textContent ?? "").replace(/\s+/g, " ").trim();
  return [aria, text];
}

function isSaved(button: HTMLElement) {
  if (
    (button as HTMLButtonElement).disabled ||
    button.getAttribute("aria-pressed") === "true" ||
    button.getAttribute("aria-disabled") === "true"
  ) {
    return true;
  }
  return labels(button).some((label) => DONE_RE.test(label));
}

const looksLikeSave = (button: HTMLElement) =>
  labels(button).some((label) => SAVE_START_RE.test(label) && !NOT_OFFER_RE.test(label));

// Target's own offer buttons are trusted; button text is only a fallback for
// when Target renames them, since other buttons also say "Save" or "Apply".
function collectSaveButtons() {
  const root = document.querySelector("main") ?? document.body;
  const known = [...root.querySelectorAll<HTMLElement>(SAVE_BUTTON_SELECTOR)];
  const candidates = known.length ? known : [...root.querySelectorAll("button")].filter(looksLikeSave);
  return candidates.filter((button) => !isSaved(button));
}

const maxedVisible = () =>
  [...document.querySelectorAll('[role="dialog"], [role="alert"], [aria-modal="true"]')].some(
    (el) => MAXED_RE.test(el.textContent ?? ""),
  );

// Target collapses its coupon lists behind "Show all" / "Load more" buttons.
function clickToggles(pattern: RegExp) {
  const root = document.querySelector("main") ?? document.body;
  const toggles = [...root.querySelectorAll<HTMLElement>('button, [role="button"]')].filter(
    (el) => pattern.test((el.textContent ?? "").trim()) && !(el as HTMLButtonElement).disabled,
  );
  toggles.forEach((el) => el.click());
  return toggles.length;
}
const MORE_RE = /^(show|load|see|view) (all|more)/i;
const LESS_RE = /^(show|see|view) less/i;

/** Presses "Show all" until every collapsed list is fully open. */
async function expandAll(stopped: () => boolean) {
  for (let i = 0; i < 40 && !stopped() && clickToggles(MORE_RE); i++) await sleep(700);
}

/** Collapses and reopens the lists, which makes Target fetch a fresh set of coupons. */
async function refreshLists(stopped: () => boolean) {
  if (!clickToggles(LESS_RE)) return;
  await sleep(700);
  await expandAll(stopped);
}

export const runTarget: SiteAdapter = async ({ limit, stopped, progress }) => {
  progress("Loading offers (scrolling the page)...");
  await expandAll(stopped);
  if (!limit) {
    await scrollToLoad(() => collectSaveButtons().length, stopped, () => clickToggles(MORE_RE));
  }

  const offers: SavedOffer[] = [];
  let maxed = false;

  // Saving can re-render the grid, so re-collect until nothing new is left.
  const tried = new Set<HTMLElement>();
  const untried = () => collectSaveButtons().filter((button) => !tried.has(button));
  for (let pass = 0; pass < 20 && !maxed && !stopped(); pass++) {
    let buttons = untried();
    if (!buttons.length) {
      progress("Refreshing the coupon list...");
      await refreshLists(stopped);
      buttons = untried();
    }
    if (!buttons.length) break;

    for (const button of buttons) {
      if (stopped() || (limit > 0 && tried.size >= limit)) break;
      tried.add(button);
      const details = describeCoupon(
        button.closest('[data-test="offer-card"], li, article'),
        "Target",
        /^(save|apply|activate)\b/i,
      );

      button.scrollIntoView?.({ block: "center" });
      button.click();
      await sleep(150);
      if (maxedVisible()) {
        maxed = true;
        break;
      }
      if (await waitFor(() => isSaved(button) || !button.isConnected, 3000)) offers.push(details);
      await jitter(350, 750);
      progress(`Saved ${offers.length} Target Circle offer(s)...`);
    }
    if (limit > 0 && tried.size >= limit) break;
    await sleep(1000);
  }

  return {
    count: offers.length,
    offers,
    message: maxed
      ? `Saved ${offers.length} offer(s), then hit Target's save limit. Remove some saved offers and run again.`
      : undefined,
  };
};
