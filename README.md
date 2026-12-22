# Coupon Clicker

A browser extension that adds every available offer to your account with one click:

| Site | Page to open | What it does |
|------|--------------|--------------|
| Chase Offers | Offers page of a card in your Chase account | Adds every offer to the card |
| Amex Offers | https://global.americanexpress.com/offers/eligible | Adds every offer to the card |
| Target Circle | https://www.target.com/deals/all?facet=tap_to_apply | Saves every "coupon to apply" (other Circle deals apply automatically) |
| CVS ExtraCare | https://www.cvs.com/extracare/home | Sends every coupon to your card |
| Wegmans | https://www.wegmans.com/shop/coupons | Clips every digital coupon |

Forked from [pushkatel/offerAdder](https://github.com/pushkatel/offerAdder) (Chase + Amex) and
extended with Target, CVS and Wegmans. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Build and install

```
npm install
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the
`dist` folder. After rebuilding, click the reload icon on the extension's card.

## Use

1. Sign in to the site and open its offers page (the popup links to them).
2. Click the extension icon, then **Add All ... Offers**. Progress is shown on the page, with a
   **Stop** button.
3. **Test mode** limits a run to 5 offers - use it first to check a site still works.
4. **View All Saved Offers** lists everything the extension has added.

## Development

- `npm test` - unit tests (Vitest + jsdom) for the Target and CVS adapters
- `npm run typecheck` - TypeScript only
- Each site is one adapter in `src/sites/`, registered in `src/sites/meta.ts` (URL matching) and
  `src/content.ts` (the script injected into the page). To add a store, add both plus its host to
  `public/manifest.json`.

These sites change their markup often. If a site stops working, its selectors in `src/sites/`
are the first thing to check.

## Privacy and disclaimer

Everything runs in your browser, in your own signed-in session. Saved offers are kept in
`chrome.storage.local`; nothing is sent anywhere. This is an unofficial tool, not affiliated with
any of these companies, and automating clicks may be against a site's terms of use - use it on
your own account at your own risk.
