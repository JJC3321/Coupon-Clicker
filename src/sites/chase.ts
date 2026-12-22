// Chase Offers adapter. Pressing a tile adds the offer and opens its details
// page, so each add goes back to the list before pressing the next tile.
// One-at-a-time flow adapted from MrClumzy88/couponsweep (MIT).
import type { SavedOffer, SiteAdapter } from "../types";
import { jitter, waitFor } from "../util";

const TILE_SELECTOR = [
  '[data-testid="commerce-tile"]',
  '[data-testid="grid-items-container"] [role="button"]',
  '[data-testid="carousel-curation-category-offer-tile-list-container"] [role="button"]',
  '[data-testid="carousel-featured-category-offer-tile-list-container"] [role="button"]',
].join(", ");

function formatChaseCardName(raw: string) {
  return raw
    .replace(/\(\.{0,3}(\d+)\)/, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const tiles = () => [...document.querySelectorAll<HTMLElement>(TILE_SELECTOR)];
const label = (tile: Element) => (tile.getAttribute("aria-label") ?? "").trim();
const addable = (tile: Element) => !/success added/i.test(label(tile));
// "12 of 138 Merchant 5% cash back Add offer", without its position.
const offerKey = (tile: Element) =>
  label(tile).replace(/^\d+ of \d+ /, "") || (tile.textContent ?? "").trim();

function describe(tile: HTMLElement, card: string): SavedOffer {
  // tile -> first child -> 4th child contains name and offer
  const textNodes = tile.children[0]?.children[3]?.querySelectorAll("*");
  const name = textNodes?.[0]?.textContent?.trim();
  const offer = textNodes?.[1]?.textContent?.trim();
  return {
    name: name || offerKey(tile).replace(/\s*add offer$/i, "") || "Unknown",
    offer: offer || "Chase Offer",
    source: "Chase",
    card: card || "Unknown Card",
    date: new Date().toISOString(),
  };
}

export const runChase: SiteAdapter = async ({ limit, stopped, progress }) => {
  const listHash = location.hash;
  const onList = () => location.hash === listHash;
  if (!(await waitFor(() => tiles().length > 0, 10000))) return { count: 0, offers: [] };

  const cardEl = document.querySelectorAll(".mds-body-medium-heavier")[0];
  const card = formatChaseCardName(cardEl?.textContent ?? "");

  const offers: SavedOffer[] = [];
  const tried = new Set<string>();
  let failStreak = 0;
  const done = (message?: string) => ({ count: offers.length, offers, message });

  while (!stopped() && !(limit > 0 && tried.size >= limit)) {
    const tile = tiles().find((t) => addable(t) && !tried.has(offerKey(t)));
    if (!tile) break;
    tried.add(offerKey(tile));
    const details = describe(tile, card);

    tile.scrollIntoView?.({ block: "center" });
    tile.click();
    if (await waitFor(() => !onList() || !addable(tile), 8000)) {
      offers.push(details);
      failStreak = 0;
    } else if (++failStreak >= 5) {
      return done(
        `Added ${offers.length} offer(s), then Chase stopped responding to clicks. Reload the page and run again.`,
      );
    }
    progress(`Added ${offers.length} Chase offer(s)...`);

    if (!onList()) {
      await jitter(600, 1200);
      history.back();
      if (!(await waitFor(() => onList() && tiles().length > 0, 15000))) {
        return done(
          `Added ${offers.length} offer(s), then Chase showed something other than the offers list. Check the page and run again.`,
        );
      }
    }
    await jitter(400, 900);
  }

  return done();
};
