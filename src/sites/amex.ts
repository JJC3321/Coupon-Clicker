import type { SavedOffer, SiteAdapter } from "../types";
import { jitter, waitFor } from "../util";

function formatAmexExpiration(raw: string) {
  return raw.replace(/^expires\s+/i, "").trim();
}

function formatAmexCardName(raw: string) {
  return raw
    .replace(/[®™©]/g, "")
    .replace(/\b(ending|end)\s+in\s+/i, "")
    .replace(/\.\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const runAmex: SiteAdapter = async ({ limit, stopped, progress }) => {
  let buttons = [
    ...document.querySelectorAll<HTMLElement>('[title="add to list card"]'),
  ];
  if (limit > 0) buttons = buttons.slice(0, limit);
  const cardEl = document.querySelector(
    '[data-testid="simple_switcher_selected_option_display"]',
  );
  const card = formatAmexCardName(cardEl?.getAttribute("aria-label") ?? "Amex");

  const offers: SavedOffer[] = [];

  for (const button of buttons) {
    if (stopped()) break;
    const parent = button.parentElement;
    const grandparent = parent?.parentElement;
    const details = grandparent
      ? [...grandparent.children].find((el) => el !== parent)
      : undefined;
    const [name, offer, expiration] = [...(details?.children ?? [])].map(
      (el) => el.textContent?.trim() ?? "",
    );

    offers.push({
      name: name || "Unknown",
      offer: offer || "Amex Offer",
      source: "Amex",
      card: card || "Unknown Card",
      expiration: formatAmexExpiration(expiration ?? "") || "Unknown",
      date: new Date().toISOString(),
    });

    button.click();
    progress(`Added ${offers.length} of ${buttons.length} Amex offer(s)...`);
    await jitter(100, 250);
  }

  // Wait until no elements with aria-busy="true" remain on the page
  await waitFor(() => stopped() || !document.querySelector('[aria-busy="true"]'), 60000, 500);

  return { count: offers.length, offers };
};
