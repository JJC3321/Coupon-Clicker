declare const browser: typeof chrome | undefined;

// Cross-browser API wrapper (works on Chrome and Firefox)
export const browserAPI: typeof chrome =
  typeof browser !== "undefined" ? browser : chrome;
