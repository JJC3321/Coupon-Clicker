// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { runCvs } from "../src/sites/cvs";
import { matchSite } from "../src/sites/meta";
import { runTarget } from "../src/sites/target";
import { runWegmans } from "../src/sites/wegmans";
import type { RunContext } from "../src/types";

// Run every delay immediately so the adapters' pacing doesn't slow the tests.
declare const setImmediate: (fn: () => void) => unknown;
vi.stubGlobal("setTimeout", (fn: () => void) => setImmediate(fn));

const ctx = (limit = 0): RunContext => ({ limit, stopped: () => false, progress: () => {} });

beforeEach(() => {
  window.scrollTo = () => {};
});

test("matchSite recognises each offers page", () => {
  const id = (url: string) => matchSite(url)?.id;
  expect(id("https://secure.chase.com/web/auth/dashboard#/dashboard/merchantOffers/offer-hub")).toBe("chase");
  expect(id("https://global.americanexpress.com/offers/eligible")).toBe("amex");
  expect(id("https://www.target.com/deals/all?facet=tap_to_apply")).toBe("target");
  expect(id("https://www.target.com/circle/deals")).toBe("target");
  expect(id("https://www.cvs.com/extracare/home")).toBe("cvs");
  expect(id("https://www.target.com/p/some-product")).toBeUndefined();
  expect(id("https://www.wegmans.com/shop/coupons")).toBe("wegmans");
  expect(id("https://www.cvs.com/shop")).toBeUndefined();
  expect(id("https://www.wegmans.com/shop/categories")).toBeUndefined();
});

function cvsCoupon(title: string, state: "send" | "on-card" | "broken") {
  const coupon = document.createElement("div");
  coupon.className = "coupon-container-new-ui";
  coupon.innerHTML = `<div>$2 off</div><div>${title}</div><div>Expires 12/31/2026</div>`;
  if (state === "on-card") {
    coupon.insertAdjacentHTML("beforeend", "<span>On card</span>");
  } else {
    const button = document.createElement("button");
    button.className = "sc-send-to-card-action";
    button.textContent = "Send to card";
    button.onclick = () =>
      (button.outerHTML =
        state === "send" ? "<span>On card</span>" : "<span>We're currently fixing an issue</span>");
    coupon.appendChild(button);
  }
  document.body.appendChild(coupon);
  return coupon;
}

test("CVS sends only unsent coupons and records the ones that land on the card", async () => {
  document.body.innerHTML = "";
  cvsCoupon("Toothpaste", "send");
  cvsCoupon("Shampoo", "on-card");
  cvsCoupon("Vitamins", "broken");
  cvsCoupon("Soap", "send");

  const result = await runCvs(ctx());

  expect(result.count).toBe(2);
  expect(result.offers.map((o) => o.name)).toEqual(["Toothpaste", "Soap"]);
  expect(result.offers[0]).toMatchObject({ offer: "$2 off", source: "CVS", expiration: "12/31/2026" });
  expect(document.querySelectorAll("button")).toHaveLength(0);
});

test("CVS respects the test-mode limit", async () => {
  document.body.innerHTML = "";
  for (const title of ["A", "B", "C"]) cvsCoupon(title, "send");
  expect((await runCvs(ctx(2))).count).toBe(2);
  expect(document.querySelectorAll("button")).toHaveLength(1);
});

function targetOffer(title: string, label: string, onClick?: () => void) {
  const card = document.createElement("div");
  card.setAttribute("data-test", "offer-card");
  card.innerHTML = `<div>20% off</div><div>${title}</div><div>Expires Dec 31</div>`;
  const button = document.createElement("button");
  button.setAttribute("data-test", "save-circle-offer-button");
  button.textContent = label;
  button.onclick = () => (onClick ? onClick() : (button.textContent = "Saved"));
  card.appendChild(button);
  document.querySelector("main")!.appendChild(card);
  return button;
}

test("Target saves unsaved offers and skips saved ones", async () => {
  document.body.innerHTML = "<main></main><button>Sign in</button>";
  targetOffer("Sweaters", "Save offer");
  const clicked = vi.fn();
  targetOffer("Socks", "Saved", clicked);
  targetOffer("Toys", "Apply");

  const result = await runTarget(ctx());

  expect(clicked).not.toHaveBeenCalled();
  expect(result.count).toBe(2);
  expect(result.offers.map((o) => o.name)).toEqual(["Sweaters", "Toys"]);
  expect(result.offers[0]).toMatchObject({ offer: "20% off", source: "Target", expiration: "Dec 31" });
});

test("Target stops when the save-limit dialog appears", async () => {
  document.body.innerHTML = "<main></main>";
  targetOffer("Sweaters", "Save offer");
  targetOffer("Toys", "Save offer", () =>
    document.body.insertAdjacentHTML("beforeend", '<div role="dialog">Free up some space to save more</div>'),
  );
  const never = vi.fn();
  targetOffer("Games", "Save offer", never);

  const result = await runTarget(ctx()); console.log("DBG", document.body.innerHTML, JSON.stringify(result));

  expect(result.count).toBe(1);
  expect(result.message).toMatch(/save limit/);
  expect(never).not.toHaveBeenCalled();
});

test("Chase adds every tile one at a time, returning to the list after each", async () => {
  const { runChase } = await import("../src/sites/chase");
  location.hash = "#/dashboard/merchantOffers/list";
  document.body.innerHTML = '<div data-testid="grid-items-container"></div>';
  const grid = document.body.firstElementChild!;
  vi.spyOn(history, "back").mockImplementation(() => {
    location.hash = "#/dashboard/merchantOffers/list";
  });
  for (let i = 1; i <= 60; i++) {
    const tile = document.createElement("div");
    tile.setAttribute("role", "button");
    tile.setAttribute("aria-label", `${i} of 60 Store${i} 5% cash back Add offer`);
    tile.onclick = () => {
      tile.setAttribute("aria-label", `${i} of 60 Store${i} 5% cash back Success Added`);
      location.hash = `#/dashboard/merchantOffers/offer-activated/${i}`;
    };
    grid.appendChild(tile);
  }

  const result = await runChase(ctx());

  expect(result.count).toBe(60);
  expect(result.offers[59].name).toBe("Store60 5% cash back");
  expect(document.querySelectorAll('[aria-label$="Add offer"]')).toHaveLength(0);
  expect(history.back).toHaveBeenCalledTimes(60);
});

test("Target ignores look-alike buttons when its own offer buttons are present", async () => {
  document.body.innerHTML = "<main><button>Save to favorites</button><button>Apply filters</button></main>";
  const favorite = vi.fn();
  document.querySelectorAll("button").forEach((button) => button.addEventListener("click", favorite));
  targetOffer("Sweaters", "Save offer");

  expect((await runTarget(ctx())).count).toBe(1);
  expect(favorite).not.toHaveBeenCalled();
});

test("Chase does not count tiles that never respond and gives up after five", async () => {
  const { runChase } = await import("../src/sites/chase");
  vi.spyOn(Date, "now").mockImplementation(() => performance.now() * 1e6);
  document.body.innerHTML = '<div data-testid="grid-items-container"></div>';
  for (let i = 1; i <= 8; i++) {
    document.body.firstElementChild!.insertAdjacentHTML(
      "beforeend",
      `<div role="button" aria-label="${i} of 8 Store${i} Add offer"></div>`,
    );
  }

  const result = await runChase(ctx());

  expect(result.count).toBe(0);
  expect(result.message).toMatch(/stopped responding/);
  vi.restoreAllMocks();
});

test("Target opens 'Show all' lists and refreshes them until no coupons are left", async () => {
  document.body.innerHTML = "<main><button id='toggle'>Show all</button></main>";
  const toggle = document.getElementById("toggle")!;
  const batches = [["A", "B"], ["C"], ["D", "E"]];
  toggle.onclick = () => {
    if (toggle.textContent === "Show all") {
      toggle.textContent = "Show less";
      for (const title of batches.shift() ?? []) targetOffer(title, "Save offer");
    } else {
      toggle.textContent = "Show all";
      document.querySelectorAll('[data-test="offer-card"]').forEach((card) => card.remove());
    }
  };

  const result = await runTarget(ctx()); console.log("DBG", document.body.innerHTML, JSON.stringify(result));

  expect(result.offers.map((o) => o.name)).toEqual(["A", "B", "C", "D", "E"]);
});

test("Wegmans clips every unclipped coupon once", async () => {
  document.body.innerHTML = "";
  const clicks = vi.fn();
  for (const [title, clipped] of [["Yogurt", false], ["Cereal", true], ["Coffee", false]] as const) {
    const tile = document.createElement("div");
    tile.innerHTML = `<div>$1.00 off</div><div>${title}</div><div>Expires 01/15/2027</div><span><button class="enhanced-clip-button">Clip</button></span>`;
    const button = tile.querySelector("button")!;
    if (clipped) button.textContent = "Clipped";
    button.onclick = () => {
      clicks(title);
      button.textContent = "Clipped";
    };
    document.body.appendChild(tile);
  }

  const result = await runWegmans(ctx());

  expect(clicks.mock.calls.flat()).toEqual(["Yogurt", "Coffee"]);
  expect(result.count).toBe(2);
  expect(result.offers[0]).toMatchObject({ name: "Yogurt", offer: "$1.00 off", source: "Wegmans", expiration: "01/15/2027" });
});
