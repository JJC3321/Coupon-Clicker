import { browserAPI } from "./browser-api";
import { matchSite, SITES } from "./sites/meta";
import type { RunResult } from "./types";

const addButton = document.getElementById("addAll") as HTMLButtonElement;
const status = document.getElementById("status") as HTMLDivElement;
const testMode = document.getElementById("testMode") as HTMLInputElement;
const siteLinks = document.getElementById("siteLinks") as HTMLDivElement;

const activeTab = async () =>
  (await browserAPI.tabs.query({ active: true, currentWindow: true }))[0];

// Update button text based on current URL
activeTab().then((tab) => {
  const site = matchSite(tab?.url);
  if (site) {
    addButton.textContent = `Add All ${site.name} Offers`;
    return;
  }
  addButton.textContent = "Navigate to offers page to Add All Offers";
  addButton.disabled = true;
  addButton.classList.add("disabled");
  status.textContent = "Open one of these offers pages to use this extension:";
  for (const { name, offersUrl } of SITES) {
    const link = document.createElement(offersUrl ? "a" : "span");
    link.textContent = offersUrl ? name : `${name} (open Offers in your account)`;
    if (link instanceof HTMLAnchorElement) {
      link.href = offersUrl!;
      link.target = "_blank";
    }
    siteLinks.appendChild(link);
  }
});

addButton.addEventListener("click", async () => {
  const tab = await activeTab();
  if (!tab?.id || !matchSite(tab.url)) {
    status.textContent = "Error: This extension only works on a supported offers page";
    status.style.color = "red";
    return;
  }

  addButton.disabled = true;
  status.style.color = "#666";
  status.textContent = "Working... progress is shown on the page.";

  try {
    const target = { tabId: tab.id };
    await browserAPI.scripting.executeScript({ target, files: ["content.js"] });
    const results = await browserAPI.scripting.executeScript({
      target,
      func: (limit: number) => window.__couponClicker!.run(limit),
      args: [testMode.checked ? 5 : 0],
    });
    const result = results[0]?.result as RunResult | undefined;
    status.textContent = result?.message ?? "Finished.";
  } catch (error) {
    status.style.color = "red";
    status.textContent = `Error: ${error instanceof Error ? error.message : error}`;
  } finally {
    addButton.disabled = false;
  }
});

document.getElementById("viewSaved")!.addEventListener("click", () => {
  browserAPI.tabs.create({
    url: browserAPI.runtime.getURL("saved-offers.html"),
  });
});
