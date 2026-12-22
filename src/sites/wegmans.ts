// Wegmans digital coupons adapter. The coupons page loads more coupons as it
// is scrolled, so everything is loaded first, then each clip button is pressed.
// Button class from mortonfox/wegmans-clip-all-coupons-firefox.
import type { SavedOffer, SiteAdapter } from "../types";
import { jitter, scrollToLoad, waitFor } from "../util";
import { describeCoupon } from "./describe";

const CLIP_BUTTON_SELECTOR = ".enhanced-clip-button";
const CLIPPED_RE = /clipped|unclip|remove/i;

function isClipped(button: HTMLElement) {
  return (
    !button.isConnected ||
    !button.matches(CLIP_BUTTON_SELECTOR) ||
    (button as HTMLButtonElement).disabled ||
    button.getAttribute("aria-pressed") === "true" ||
    CLIPPED_RE.test(`${button.getAttribute("aria-label") ?? ""} ${button.textContent ?? ""}`)
  );
}

const clipButtons = () =>
  [...document.querySelectorAll<HTMLElement>(CLIP_BUTTON_SELECTOR)].filter(
    (button) => !isClipped(button),
  );

export const runWegmans: SiteAdapter = async ({ limit, stopped, progress }) => {
  if (!(await waitFor(() => clipButtons().length > 0, 10000))) {
    return {
      count: 0,
      offers: [],
      message: "No unclipped Wegmans coupons found. Sign in to wegmans.com and try again.",
    };
  }

  progress("Loading coupons (scrolling the page)...");
  if (!limit) await scrollToLoad(() => clipButtons().length, stopped);

  let buttons = clipButtons();
  if (limit > 0) buttons = buttons.slice(0, limit);
  const offers: SavedOffer[] = [];

  for (const button of buttons) {
    if (stopped()) break;
    // The coupon tile is the nearest ancestor that holds more than the button.
    let tile = button.parentElement;
    while (tile?.parentElement && tile.textContent?.trim() === button.textContent?.trim()) {
      tile = tile.parentElement;
    }
    offers.push(describeCoupon(tile, "Wegmans", /^(clip|clipped)\b/i));

    button.scrollIntoView?.({ block: "center" });
    button.click();
    await waitFor(() => isClipped(button), 2000);
    progress(`Clipped ${offers.length} of ${buttons.length} Wegmans coupon(s)...`);
    await jitter(300, 700);
  }

  return { count: offers.length, offers };
};
