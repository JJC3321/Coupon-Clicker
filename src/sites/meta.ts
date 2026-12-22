import type { SiteId } from "../types";

export interface SiteMeta {
  id: SiteId;
  name: string;
  /** Page to open to use the extension; omitted when it is account-specific. */
  offersUrl?: string;
  match(url: string): boolean;
}

export const SITES: SiteMeta[] = [
  {
    id: "chase",
    name: "Chase",
    match: (url) => /chase\.com.*merchantOffers/i.test(url),
  },
  {
    id: "amex",
    name: "Amex",
    offersUrl: "https://global.americanexpress.com/offers/eligible",
    match: (url) => url.includes("americanexpress.com/offers"),
  },
  {
    id: "target",
    name: "Target Circle",
    offersUrl: "https://www.target.com/deals/all?facet=tap_to_apply",
    match: (url) => /^https:\/\/([\w-]+\.)?target\.com\/(circle|deals)\b/i.test(url),
  },
  {
    id: "cvs",
    name: "CVS ExtraCare",
    offersUrl: "https://www.cvs.com/extracare/home",
    match: (url) => /^https:\/\/([\w-]+\.)?cvs\.com\/extracare\b/i.test(url),
  },
  {
    id: "wegmans",
    name: "Wegmans",
    offersUrl: "https://www.wegmans.com/shop/coupons",
    match: (url) => /^https:\/\/([\w-]+\.)?wegmans\.com\/shop\/coupons\b/i.test(url),
  },
];

export const matchSite = (url: string | undefined): SiteMeta | undefined =>
  url ? SITES.find((site) => site.match(url)) : undefined;
