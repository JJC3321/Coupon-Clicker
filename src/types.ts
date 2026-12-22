export type SiteId = "chase" | "amex" | "target" | "cvs" | "wegmans";

export interface SavedOffer {
  name: string;
  offer: string;
  source: string;
  card?: string;
  expiration?: string;
  date: string;
}

export interface RunResult {
  count: number;
  offers: SavedOffer[];
  message?: string;
}

export interface RunContext {
  /** Max offers to add; 0 means no limit. */
  limit: number;
  stopped(): boolean;
  progress(message: string): void;
}

export type SiteAdapter = (ctx: RunContext) => Promise<RunResult>;
