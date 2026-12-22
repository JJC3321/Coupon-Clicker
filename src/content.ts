// Injected into the offers page by the popup. Registers a single entry point
// that the popup calls with chrome.scripting.executeScript.
import { showOfferOverlay } from "./overlay";
import { runAmex } from "./sites/amex";
import { runChase } from "./sites/chase";
import { runCvs } from "./sites/cvs";
import { matchSite } from "./sites/meta";
import { runTarget } from "./sites/target";
import { runWegmans } from "./sites/wegmans";
import { saveOffers } from "./storage";
import type { RunResult, SiteAdapter, SiteId } from "./types";

const ADAPTERS: Record<SiteId, SiteAdapter> = {
  chase: runChase,
  amex: runAmex,
  target: runTarget,
  cvs: runCvs,
  wegmans: runWegmans,
};

let running = false;

async function run(limit: number): Promise<RunResult> {
  const site = matchSite(location.href);
  if (!site) return { count: 0, offers: [], message: "This is not a supported offers page." };
  if (running) return { count: 0, offers: [], message: "Already running on this page." };

  running = true;
  const overlay = showOfferOverlay(`Adding ${site.name} offers...`);
  let result: RunResult;
  try {
    result = await ADAPTERS[site.id]({
      limit,
      stopped: overlay.stopped,
      progress: overlay.setMessage,
    });
  } catch (error) {
    console.error("[coupon-clicker]", error);
    result = { count: 0, offers: [], message: `Something went wrong: ${error}` };
  } finally {
    running = false;
  }
  const problem = result.message !== undefined;
  result.message ??= `Done! Added ${result.count} offer(s)`;
  // A failed save must not hide the fact that the offers were added.
  await saveOffers(result.offers).catch((error) => {
    console.error("[coupon-clicker]", error);
    result.message += " (could not record them in Saved Offers)";
  });
  overlay.finish(result.message, problem);
  return result;
}

declare global {
  interface Window {
    __couponClicker?: { run: typeof run };
  }
}

window.__couponClicker ??= { run };
