# Coupon Clicker

MV3 browser extension (TypeScript + Vite), forked from pushkatel/offerAdder.

- Build: `npm run build` (typecheck, then two Vite builds into `dist/`: pages, then `--mode content` for the injected IIFE `content.js`)
- Test: `npm test` (Vitest + jsdom; use `textContent`, not `innerText`, in adapters so they are testable)
- Typecheck: `npm run typecheck`
- Load `dist/` unpacked in `chrome://extensions` to try it.
- Site adapters live in `src/sites/`; register new ones in `src/sites/meta.ts`, `src/content.ts` and `public/manifest.json` host permissions.
- Dependencies are pinned to exact versions published at least 7 days before install.
