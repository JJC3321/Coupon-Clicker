import { defineConfig } from "vitest/config";

// Two builds share dist/: the extension pages (default mode) and the injected
// content script (--mode content), which must be one self-contained IIFE file.
export default defineConfig(({ mode }) =>
  mode === "content"
    ? {
        publicDir: false,
        build: {
          emptyOutDir: false,
          lib: {
            entry: "src/content.ts",
            formats: ["iife"],
            name: "CouponClickerContent",
            fileName: () => "content.js",
          },
        },
      }
    : {
        base: "./",
        build: {
          rollupOptions: {
            input: {
              popup: "popup.html",
              "saved-offers": "saved-offers.html",
            },
          },
        },
        test: { environment: "jsdom" },
      },
);
