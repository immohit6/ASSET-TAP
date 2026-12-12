# Asset Tap website

Static site: 17 pages, no build step, no dependencies.

```
index.html  product.html  pricing.html  tags.html  solutions.html
integrations.html  security.html  customers.html  docs.html  download.html
about.html  careers.html  contact.html  signup.html  dashboard.html
legal.html  thanks.html  404.html
assets/  styles.css  app.js (home-page demo)  favicon.svg  og.png
```

## Preview locally

```bash
python3 -m http.server 8000
```

## Deploy

- **Netlify**: drag this folder into app.netlify.com/drop, or connect the repo. `netlify.toml` sets the 404 page and security headers. The contact and sign-up forms work on Netlify with no extra setup (`data-netlify`).
- **Vercel**: run `npx vercel` in this folder (or import the repo at vercel.com/new). Framework preset: Other. No build command, output directory `.`. `vercel.json` sets clean URLs and security headers. Vercel serves `404.html` automatically. Forms need a form service there (step 6 below).
- **Cloudflare Pages / GitHub Pages**: publish the folder root. Forms need a form service there too.

## Before you launch

1. Search every file for `[` placeholders, such as `[YOUR PRICE]`, `[CUSTOMER QUOTE]`, `[SALES EMAIL]`, `[ADDRESS]`, `[CONFIRM ...]`, and fill them with real facts.
2. Replace `asset-tap.vercel.app` in every page's `<head>`, `robots.txt` and `sitemap.xml` with your real domain.
3. Write real privacy and terms text in `legal.html`. Have a lawyer review it.
4. Point the download buttons in `download.html` and `index.html` at your App Store and Google Play links.
5. `signup.html` posts to a form and shows `thanks.html`. To use real accounts, change the form `action` to your app's sign-up URL. `dashboard.html` is a static mock, so link "Sign in" to your real web app.
6. Off Netlify, change both forms' `action` to a form service (Formspree, Basin, your API) and remove `data-netlify`.
7. Add analytics and a cookie notice if your region requires them.
8. Replace `assets/og.png` (1200x630) if you want a custom share image.

## Editing

Pages use inline styles for layout, so edit copy directly in each `.html` file. Shared base styles, motion and mobile rules are in `assets/styles.css`. The home page demo data (assets, tabs) is at the top of `assets/app.js`.

## Wiring to the AssetTap app (12 Dec 2026)

- **Sign in and sign up** are links into the app (`assets/links.js`, address in `assets/config.js`). This site never collects a password.
- **Pricing** is read from the app's `GET /api/plans` through the rewrite in `vercel.json`, validated in `assets/pricing.js`. Plan names, prices, setup fees, limits and features come from the app, so they match checkout.
- **Contact form** posts JSON to `/api/enquiry` (rewritten to the app, which stores it). The app needs `ENQUIRY_ALLOWED_ORIGINS` set to this site's exact https address.
- **Before launch:** change `appUrl` and `env` in `assets/config.js`, and both rewrite destinations in `vercel.json`, from the staging app to the production app. Fill every `[PLACEHOLDER]` (run `python3 tests/check.py` to list them) and remove pages or claims that are not true for AssetTap (tags shop, app download, customer quotes, integrations, careers).
- **Checks:** `npm test` runs the pricing tests and the security checks (no password fields, no inline scripts, strict content policy, no insecure links, rewrites present).

## Company details and Terms / Privacy (from the owner portal)
- **Company details** come from the app's `GET /api/company` through the rewrite in `vercel.json`. `assets/company.js` fills the footer line (legal name and ABN), the contact page (email, phone, hours, address) and the Help, Security and Legal email links. Only details the owner ticked "Show on the public website" are returned. If the request fails or a detail is missing, the built-in text stays.
- **Terms and Privacy** come from `GET /api/legal/:doc` (`terms` or `privacy`). `assets/legal.js` rebuilds the structured blocks as text nodes (never HTML) and keeps only https and mailto links. Until the owner publishes a version, the Legal page keeps its built-in "being finalised" text.
- Both scripts use `textContent` only, send no cookies and have no inline script, so the CSP is unchanged. `tests/check.py` fails if either script ever uses `innerHTML`, `eval` or storage.
- Before launch, change the two rewrite destinations (and `/api/plans`, `/api/enquiry`) to the production app.

