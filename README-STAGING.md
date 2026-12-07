# CCU staging site: local review package (NOT created, NOT published)

Status: local files only. No repository, host, DNS record, deployment or Supabase change has been made. Production untouched.

## Contents (12 files, 241 KB)
- `index.html`, `staging-test.js`, `staging-test.css`: the dedicated staging test page (new code, not the production shell)
- `critical-care-universe/auth/config.js`: points at ccu-staging (`thxwbxibircmllyowvzl`), marked `environment: "staging"`. Public anon key only (role=anon, verified).
- `critical-care-universe/auth/vendor/supabase.js` + licence: the Supabase client
- `CNAME` (`staging.criticalcareuniverse.in`), `robots.txt` (Disallow all), `404.html`, `.nojekyll`
- `verify-staging-package.mjs`: read-only checker

## What the test page does
1. Staging sign-in / sign-out (email + password; no sign-up). Shows email-verified state; the server's `email_not_verified` refusal is surfaced.
2. Sandbox checkout: one-time order or auto-renew subscription, with separate terms and auto-renew consent boxes (versions 2026-12-06 / autorenew-2026-12-06). No price is sent; the server sets Rs 580.
3. Status: get-entitlement, get-payment-status (summary and the chosen order), verify-payment result, cancel-auto-renew.
4. Admin panel (read-only): appears only if `admin-access` accepts the account (server `ADMIN_EMAILS`). Only `get_config` and `transactions` are ever called; shows `environment` so a `Test` row can be confirmed. No revoke, reconcile or config-change buttons.
5. Always-visible STAGING / TEST MODE banner and `[STAGING TEST]` in the checkout description.
Only six of the seven Phase A functions are called by the page. `payment-webhook` is called by Razorpay; the page shows its effect (order status) and cannot show the delivery log (use the Razorpay test dashboard).

## Built-in refusals
- Runs only if config.js points at ccu-staging AND says staging AND the host is `staging.criticalcareuniverse.in` (or localhost for local tests).
- Refuses to open checkout unless the server returns a `rzp_test_` key (the server and database independently refuse a live key on staging).
- Strict Content-Security-Policy and no-referrer; all server text rendered with textContent.

## Local test result (not a real payment)
22/22 browser checks passed in Chrome against mocked Supabase and a stubbed Razorpay: guards, sign-in/out, consent gating, request bodies, live-key refusal, unverified email, admin read-only, no page errors. Not tested: the real Razorpay checkout under the CSP, real Supabase auth, CORS against the deployed functions. Those can only be proven by the approved staging steps.

Deliberately NOT included: premium assets, premium-manifest.json, protected-assets.json, the service worker and gateway files, the production shell (gate.js, access.js, startup.js), simulators, media, any production configuration or project ref.

## Separate host (hard rule)
Create a NEW repository (suggested name `ccu-staging-site`) and enable GitHub Pages on it with custom domain `staging.criticalcareuniverse.in`. Do NOT add these files to `ards-interactive-simulator` or its Pages deployment. Do not use a `*.github.io/<project>` URL: it shares an origin with the production Pages site.

## DNS record (at your registrar for criticalcareuniverse.in)
| Type | Host/Name | Value | TTL |
|---|---|---|---|
| CNAME | `staging` | `apoorvabeats-cyber.github.io` | 3600 |

- Only add this one record. Do not edit the apex A/AAAA records or the existing `www` record.
- Some registrars want the full name `staging.criticalcareuniverse.in.`; follow their field format.
- Before publishing, verify the domain in your GitHub account settings (Pages > Add a domain, a TXT record) to prevent subdomain takeover.
- After DNS resolves, GitHub issues the certificate; then tick "Enforce HTTPS".
- If you choose another host (Cloudflare Pages, Netlify), the CNAME value changes. Tell me before creating the record.

## Exact staging ALLOWED_ORIGINS value
`https://staging.criticalcareuniverse.in`
No trailing slash, no path, no wildcard, and no production origin in the staging secret.

## Noindex limits
GitHub Pages cannot send an `X-Robots-Tag` header. Protection here is `robots.txt` plus meta noindex. Neither is access control: the URL is obscure, not private. Nothing sensitive is on the site.

## Still separate approvals
34-file commit; creating the staging repo/host; the DNS record; Phase A deployment; staging secrets (you enter them); Gate 1; sandbox payments.
