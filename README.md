# Impresario Tours & Travels

The website and owner portal for a travel agency in Chennai.

- **Website**: tour pages, landing pages and guides, enquiries, WhatsApp links, an optional AI trip planner.
- **Portal** at `/admin/`: one owner, signed in with a password. Edits everything on the site, follows up enquiries, and sends private quote and trip links.

It is a Next.js static build served by a Cloudflare-style Worker, with a D1 database and R2 file storage. The Worker renders every public page from the latest saved content, so a hidden tour never appears in the page source.

## Run it locally

You need Node 24.

```sh
npm ci
npm test
cp .env.example .dev.vars   # then set SETUP_CODE to any 16 or more characters
npm run build
npm run db:local            # applies every migration in drizzle/ to a local database
npm run dev                 # http://127.0.0.1:5173
```

Run `npm run build` again after changing code. `npm run dev:ui` starts Next.js alone for quick styling work. It shows only the homepage with starter content, and forms and the portal don't work there.

## The owner's first sign-in

1. Make a random setup code, for example with `openssl rand -hex 24`.
2. Add it to the hosting settings as a secret called `SETUP_CODE`.
3. Open `/admin/`, enter the code and choose a password of at least 12 characters.
4. Delete `SETUP_CODE` from the hosting settings.

Nobody can claim the portal without the code, and each code works only once. There is no default password.

**Forgotten password:** set `SETUP_CODE` to a *new* value, open `/admin/`, choose **Forgot your password?** and repeat the steps above. This signs out every device. Tours and enquiries are not affected. Anyone who controls the hosting account can do this, so protect that account with two-step verification.

**If the portal was used with the old ChatGPT sign-in:** follow the same steps. Saved content and enquiries are kept.

## Settings

Set these in the hosting dashboard. `.env.example` lists them too.

| Name | Needed | What it does |
| --- | --- | --- |
| `SETUP_CODE` | First sign-in and password reset | One-time code, 16 characters or more. Secret. |
| `SITE_URL` | In production | Public address, such as `https://www.example.com`. Used in canonical links, share images and the sitemap. |
| `EMAIL_PROVIDER` | For emails | `resend` or `brevo`. |
| `EMAIL_API_KEY` | For emails | The provider's key. Secret. |
| `EMAIL_FROM` | For emails | A sender address you have verified with the provider. |
| `ALERT_TO` | No | Where alerts go until the owner sets an address in the portal. Defaults to the website email. |
| `ANTHROPIC_API_KEY` | For the AI planner | Secret. The planner is hidden without it. |
| `AI_MONTHLY_USD` | No | The site stops calling the AI at this estimated spend per calendar month. Default 10. |
| `AI_DAILY_LIMIT` | No | Most drafts per day across all visitors. Default 50. |
| `AI_MODEL` | No | Overrides the model set in `worker/planner.js`. |
| `PAYMENTS_MODE` | No | Leave empty. `test` shows a practice deposit button. There is no live mode. |

Without email settings, enquiries are still saved in the portal and the portal says alerts are off.

The AI spend cap is this site's own estimate, based on prices in `worker/planner.js`. Set a spend limit in the Claude Console as well. The default model, Claude Opus 5.6, needs an account that allows Anthropic's 30-day data retention.

## Database changes

The schema is in `db/schema.ts` and migrations are in `drizzle/`. Never edit a migration that has been applied. To change the schema, edit the file, run `npm run db:generate`, then `npm run db:local`.

In production, back up the database, apply the new migrations in order, then deploy the code. Migrations 0001 to 0003 only add tables and columns.

Website content is one JSON record. New fields must be optional: `normalise` in `app/content.js` fills them in for older records and `worker/validate.js` checks them on save.

## Hosting

No host has been chosen. The build output is made for Cloudflare Workers. `npm run build` writes:

- `dist/client`: static files
- `dist/server/index.js`: the Worker
- `dist/server/wrangler.json`: a **local** configuration with a placeholder database ID

To deploy on Cloudflare:

1. Create a D1 database and an R2 bucket. Keep the bucket private.
2. Make a production copy of `wrangler.json` with the real names and IDs. Keep `nodejs_compat`, which password hashing needs, and the `run_worker_first` rules, which keep hidden tours out of static files.
3. Apply the migrations, add the settings above, and deploy `dist/client` and `dist/server` together.
4. Use a paid Workers plan. Password checks are deliberately slow and can exceed the free plan's processing limit.

On another host, check these first:

- The Worker, database and storage must behave like Workers, D1 and R2. Static hosting alone does not work.
- Rate limits use the `cf-connecting-ip` header. The host must set it and overwrite any value sent by a visitor. Without it, all visitors share one limit.
- The site needs HTTPS. The sign-in cookie does not work without it, except on localhost.
- `.openai/hosting.json` is kept from the original host. This version hasn't been tried there.

Before pointing the live domain here, list the old site's addresses and add redirects for any that people or search engines still use.

## Privacy and safety

- Quote and trip links contain a 256-bit random token. The pages are not indexed or cached. Anyone with the link can open it, so the owner can turn a link off, replace it or let it expire.
- Trip documents are stored under `private/` in the bucket and served only through a live trip link. Photos in the portal's **Photos** section are public.
- `/privacy/` describes what the code does. If you change what is collected or shared, update `app/site/Privacy.jsx` in the same change. The owner should review it before launch.
- Never commit keys, passwords, database exports or enquiries. This repository is public.

## Deposits

`worker/payments.js` holds the interface for a payment provider. Only a practice provider exists. Adding a real one means implementing its checkout, verifying its signed confirmation on the server, and a security review.

## Where things are

| Path | Contents |
| --- | --- |
| `app/content.js`, `app/pages.js` | Starter tours, contact details and landing pages |
| `app/site/` | Public pages |
| `app/admin/` | Owner portal |
| `worker/` | Server: pages, sign-in, enquiries, email, quotes, trips, planner |
| `scripts/share-images.mjs` | Remakes the JPEG share images in `public/og/` after bundled photos change |
| `tests/` | Runs the real Worker against a temporary database |

Photo credits are in `PHOTOS.md`. Tour itineraries are illustrative until the owner confirms them.
