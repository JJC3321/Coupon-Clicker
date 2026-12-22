// CVS ExtraCare adapter. The ExtraCare page loads more coupons each time it is
// scrolled to the bottom, so everything is loaded first, then each coupon's own
// "Send to card" button is pressed.
// Selectors adapted from MrClumzy88/couponsweep (MIT).
import type { SavedOffer, SiteAdapter } from "../types";
import { jitter, scrollToLoad, waitFor } from "../util";
import { describeCoupon } from "./describe";

const SEND_RE = /send to card/i;

const coupons = () => [
  ...document.querySelectorAll<HTMLElement>(
    ".coupon-container-new-ui, .coupon-container",
  ),
];
const sendButton = (coupon: Element) =>
  [
    ...coupon.querySelectorAll<HTMLElement>(
      "button.sc-send-to-card-action, .coupon-action",
    ),
  ].find((button) => SEND_RE.test(button.textContent ?? ""));
const onCard = (coupon: Element) => /on card/i.test(coupon.textContent ?? "");
// CVS sometimes refuses individual coupons and says so on the coupon itself.
const refused = (coupon: Element) =>
  /fixing an issue|try again later/i.test(coupon.textContent ?? "");

export const runCvs: SiteAdapter = async ({ limit, stopped, progress }) => {
  if (!(await waitFor(() => coupons().length > 0, 10000))) {
    return {
      count: 0,
      offers: [],
      message: "No ExtraCare coupons found. Sign in to cvs.com and try again.",
    };
  }

  progress("Loading coupons (scrolling the page)...");
  if (!limit) await scrollToLoad(() => coupons().length, stopped);

  const todo = coupons().filter((coupon) => !onCard(coupon) && sendButton(coupon));
  const offers: SavedOffer[] = [];
  let failStreak = 0;
  let attempts = 0;

  for (const coupon of todo) {
    if (stopped() || (limit > 0 && attempts >= limit)) break;
    const button = sendButton(coupon);
    if (!button) continue;
    // Read before the coupon changes.
    const details = describeCoupon(coupon, "CVS", SEND_RE);

    button.scrollIntoView?.({ block: "center" });
    button.click();
    attempts++;
    await waitFor(() => onCard(coupon) || refused(coupon), 6000);

    if (onCard(coupon)) {
      offers.push(details);
      failStreak = 0;
    } else if (!refused(coupon) && ++failStreak >= 5) {
      return {
        count: offers.length,
        offers,
        message: `Sent ${offers.length} coupon(s), then CVS stopped accepting them. Wait a while, reload the page and run again.`,
      };
    }
    progress(`Sent ${offers.length} of ${todo.length} CVS coupon(s) to card...`);
    await jitter(700, 1400);
  }

  return { count: offers.length, offers };
};
