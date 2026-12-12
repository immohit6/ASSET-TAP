# AssetTap public website

Static marketing site for AssetTap, an Australian equipment tracking app for hospitals and aged-care facilities. No framework, no runtime dependencies. Pages are built from `src/` into `public/` by a small Python script.

The existing AssetTap app keeps everything real: staff sign-in, equipment actions, permissions, subscriptions and checkout. This site only links into it.

## Pages

| Page | File |
| --- | --- |
| Home (one phone through one shift) | `src/pages/index.html` |
| How it works (Collect, Return, Handover walkthroughs) | `how-it-works.html` |
| For managers (fictional live board, handover checks) | `for-managers.html` |
| For owners (customer organisation owners) | `for-owners.html` |
| Hands-on demo (Hospital or Aged care, Staff or Manager) | `demo.html` |
| Pricing (catalogue-driven, equipment-count finder) | `pricing.html` |
| About, Contact, Thanks, 404 | `about.html`, `contact.html`, `thanks.html`, `404.html` |

There is deliberately no public page for the AssetTap platform-owner console. It stays inside the app.

## Work on it

```bash
npm run build     # or: python3 scripts/build.py
npm test          # pricing logic tests (Node 18+)
npm run serve     # http://localhost:8000
```

Set the production address when building so canonical URLs and the sitemap are right:

```bash
SITE_URL=https://www.your-domain.com.au python3 scripts/build.py
```

Edit pages in `src/pages/`. Each starts with a small front-matter block (`title`, `description`, `nav`, `scripts`). Shared head, header and footer are in `src/partials/`. Styles are in `src/assets/css/site.css` (design tokens at the top).

## Link into the app

Edit `src/assets/config.js`. A link stays hidden until its URL is set.

```js
window.ASSETTAP_CONFIG = {
  staffSignInUrl: '', managerSignInUrl: '', subscribeUrl: '', privacyUrl: '', termsUrl: ''
};
```

## Pricing catalogue

`src/data/pricing.json` is the single source of truth. The site never invents a plan or a price.

- It ships in **enquiry mode** (`"published": false`, no plans). Visitors are asked to enquire, and the equipment-count finder routes them to the contact form.
- To publish, paste the approved catalogue in, set `"published": true`, and rebuild. Only plans with `"status": "approved"` are shown or recommended. Plans `under_review` (for example Plus) are never shown.
- The finder recommends the smallest approved plan whose `equipmentLimit` covers the count (`null` means unlimited). If none fits, it points to a multi-site enquiry.
- "Subscribe" buttons appear only when `purchaseAvailable` is `true` **and** the plan has a `checkoutUrl`. Otherwise the button is "Enquire".

```json
{
  "published": true,
  "version": "2026-01",
  "currency": "AUD",
  "purchaseAvailable": false,
  "gst": { "treatment": "exclusive", "ratePercent": 10 },
  "gstNote": "Prices are in Australian dollars and exclude GST unless stated.",
  "plans": [
    {
      "name": "...", "status": "approved", "equipmentLimit": 50,
      "features": ["..."],
      "monthlyCents": 0, "annualCents": 0, "setupFeeCents": 0,
      "gst": { "treatment": "exclusive", "ratePercent": 10 },
      "checkoutUrl": "https://..."
    }
  ]
}
```

Amounts are whole cents. Monthly and annual totals are shown exactly as given, with both ex-GST and inc-GST amounts. `tests/fixture-catalogue.json` is a fictional fixture used only by the tests and is never shipped.

## Deploy

`public/` is committed, so it can be served as is.

- **Netlify**: connect the repo. `netlify.toml` sets the build, the 404 page and security headers. The contact form uses Netlify Forms (`data-netlify`), so enquiries appear in the Netlify dashboard.
- **Vercel**: import the repo. `vercel.json` sets the output directory and headers. Forms are not processed there, so point the contact form's `action` at a form service first.
- **GitHub Pages or any static host**: publish `public/`. Same note about the form.

## Check before launch

- Replace `www.YOUR-DOMAIN.com.au` (build with `SITE_URL`).
- The four-tile icon in `src/partials` and `assets/favicon.svg` is a faithful redraw. Swap in the approved logo files. The wordmark is Instrument Sans Semibold.
- Fill `config.js` with the real app links.
- Confirm wording I wrote from the product notes: the multi-site rollout steps on `for-owners.html`, and the "Where enabled" items on `for-managers.html`.
- The demo uses a simple rule (due back 8 hours after collecting) and fictional staff. Real due times come from the app.
- The Phone Dock appears only as a hardware concept.
- Add privacy and terms pages (or links) and consider analytics.


---
See **LAUNCH-NOTES.md** for environments, launch blockers and items that need confirmation before going live.
