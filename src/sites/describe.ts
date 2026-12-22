import type { SavedOffer } from "../types";
import { textLines } from "../util";

/**
 * Best-effort description of a store coupon card, which lists the discount
 * first and the product it applies to second.
 */
export function describeCoupon(
  card: Element | null,
  source: string,
  ignore: RegExp,
): SavedOffer {
  const lines = card ? textLines(card).filter((line) => !ignore.test(line)) : [];
  const expiration = lines.find((line) => /^(expires|exp\.?|ends|valid)\b/i.test(line));
  const [offer, name] = lines.filter((line) => line !== expiration);
  return {
    name: name || "Unknown",
    offer: offer || `${source} Offer`,
    source,
    expiration: expiration?.replace(/^(expires|exp\.?|ends)\s*:?\s*/i, "") || "Unknown",
    date: new Date().toISOString(),
  };
}
