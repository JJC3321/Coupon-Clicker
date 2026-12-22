import { browserAPI } from "./browser-api";
import type { SavedOffer } from "./types";

const key = (offer: SavedOffer) =>
  [offer.source, offer.card, offer.name, offer.offer, offer.expiration].join("|");

export async function loadOffers(): Promise<SavedOffer[]> {
  const stored = await browserAPI.storage.local.get(["savedOffers"]);
  return (stored.savedOffers as SavedOffer[] | undefined) ?? [];
}

export async function saveOffers(offers: SavedOffer[]) {
  if (!offers.length) return;
  const existing = await loadOffers();
  const seen = new Set(existing.map(key));
  const fresh = offers.filter((offer) => !seen.has(key(offer)) && seen.add(key(offer)));
  await browserAPI.storage.local.set({ savedOffers: [...existing, ...fresh] });
}
