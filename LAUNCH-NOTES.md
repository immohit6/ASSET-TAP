# AssetTap website: launch notes

## Build and environments

| Command | Result |
|---|---|
| `python3 scripts/build.py` | **Production** build from `config/production.json`. Indexable only when `siteUrl` is set. |
| `ASSETTAP_ENV=staging python3 scripts/build.py` | **Preview** build from `config/staging.json`. Always `noindex`, reads the staging plan catalogue. |
| `npm test` | Production build, pricing and calculator tests, static site checks. |

Every value in `config/<env>.json` can be overridden by an environment variable at build time
(`SITE_URL`, `ASSETTAP_CATALOGUE_URL`, `ASSETTAP_CATALOGUE_KEY`, `ASSETTAP_STAFF_SIGNIN_URL`, `ASSETTAP_MANAGER_SIGNIN_URL`,
`ASSETTAP_SUBSCRIBE_URL`, `ASSETTAP_PRIVACY_URL`, `ASSETTAP_TERMS_URL`, `ASSETTAP_CONTACT_EMAIL`).
Set them in the host's build settings rather than committing production values.

The build refuses to run if a catalogue key looks privileged (`service_role`, `sb_secret_`, or a JWT whose role is not `anon`).
Only the publishable key may ever be used. It can read one view and nothing else.

## Launch blockers

1. **Production has no plan catalogue.** The production database has 10 tables and no `plans`, `plan_versions` or `features`.
   Staging has the catalogue and the `public_plan_catalogue` view. Until the app's own release process brings the catalogue and
   the same view to production, the production site correctly stays in enquiry mode. The website cannot do this itself.
2. **Domain.** Set `siteUrl` (or `SITE_URL`). Until then canonical URLs, social previews and the sitemap are omitted and every page is `noindex`.
3. **Sign-in links.** Set `staffSignInUrl` and `managerSignInUrl`. The nav "Sign in" link stays hidden until one is set.
4. **Form delivery.** The enquiry form posts to Netlify Forms. On Vercel or any other host it will show "could not send".
   Either host on Netlify, or point the form at another handler. Set `contactEmail` for a visible email fallback.
   After the first deploy, send one test enquiry yourself and confirm it arrives (this has not been done).
5. **Legal text.** `privacy.html` covers this website only and was written from what the code actually does. Have it reviewed.
   There is no terms page: set `termsUrl` to the app's terms, or the link stays hidden.
6. **Approved logo files.** The four-tile icon is redrawn as SVG from the brief. Replace with the approved artwork if it differs.

## Needs your confirmation (claims on the Security page)

Verified from the live databases and project settings, but please confirm before you rely on them publicly:

- Primary database region is Sydney (`ap-southeast-2`, via Supabase) for production and staging. This is the project setting. It says nothing about other processors (hosting, email, form handling).
- Row-level security is enabled on every table (10 of 10 in production).
- Production has two portal roles, `owner` and `manager`. Staging has nine, which are not yet in production, so they are not mentioned.
- Staff PINs are stored in a `pin_hash` column. The hashing algorithm was not inspected.
- Sign-in attempts are recorded (`pin_attempts`). Whether and how lock-out works was not verified, so the page only says failures "can be detected".
- Collections and returns record time, equipment, staff member and kiosk. Administrative actions go to `audit_log`.
- Equipment and handover notes are free text, so the page asks customers not to enter resident or patient details.

Deliberately **not** claimed, because nothing verifiable was found: backups and recovery, retention periods, certifications,
penetration testing, MFA, passkeys, subprocessors, uptime. The page invites procurement questions instead.
Staging has MFA, passkey and retention tables. Confirm what is live in production before adding any of them.

## Assumptions made (please check)

- Plan limits apply **per facility** (the catalogue marks plans `per_facility`). The finder asks for "items at each facility".
- Setup fees are shown per the catalogue and excluded from multi-facility totals, which are labelled indicative.
- Plus is excluded from the staging view while its price is under review (`p.key <> 'business'` in the view).
  Remove that line in the view when it is approved.
- Demo rule: items are due back 8 hours after collection.
- Rollout steps on the owners page are written from your brief, not from a documented process.
- Calculator formulas are on the page. Defaults are labelled examples.

## What was tested

Unit tests (pricing validation, GST, timeouts, calculator), static checks (links, anchors, titles, descriptions, placeholders,
privileged keys), and browser tests on every page at 1440, 820 and 390 px: navigation, every demo workflow, all pricing states,
the contact form, the calculator, keyboard navigation, axe-core WCAG 2.2 AA (0 violations), and layout shift.
Not tested: a real form delivery, the production catalogue, Safari/Firefox (Chromium only), real-network Core Web Vitals.


## Wiring to the AssetTap app (12 Dec 2026)

- **Pricing** is read from the app's `GET /api/plans` through a Vercel rewrite in `vercel.json`, so the browser only talks to this site (`connect-src 'self'`). Prices, order, setup fees and "unlimited" come from the app, so they match checkout. Checkout buttons appear only when the app says the plan can be bought and only for live mode (or test mode on a staging build).
- **Enquiry form** posts JSON to `/api/enquiry`, rewritten to the app, which stores it in the database (owner console list). Netlify Forms is no longer used. The app needs `ENQUIRY_ALLOWED_ORIGINS` set to this site's exact https address, otherwise it answers 503.
- **Before launch** change both rewrite destinations in `vercel.json` from the staging app to the production app. A production build with `SITE_URL` set refuses to run while a destination still contains "staging".
- **Preview project:** set `ASSETTAP_ENV=staging` in its Vercel settings so it reads the staging config (noindex, staging sign-in and sign-up links).
- **Security:** content policy is `script-src 'self'` (no inline scripts), `connect-src 'self'`; every link setting must be https; static checks fail the build if the policy is loosened or an inline script appears.
- Blocker 4 (form delivery) is replaced by: confirm one real enquiry reaches the owner console list on staging. E-mail notification waits for the provider (AU-04).
