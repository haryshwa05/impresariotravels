# Impresario Tours & Travels

The website and owner portal for a travel agency in Chennai.

- **Website**: tour pages, landing pages and guides, enquiries, WhatsApp links, an optional AI trip planner.
- **Portal** at `/admin/`: one owner, signed in with a password. Edits everything on the site, follows up enquiries, and sends private quote and trip links.

It runs on Vercel, with Supabase for the database and file storage. The server renders every public page from the latest saved content, so a hidden tour never appears in the page source.

## Run it locally

You need Node 24.

```sh
npm ci
npm test
echo "SETUP_CODE=any-16-or-more-characters" > .env.local
npm run build
npm run dev                 # http://127.0.0.1:5173
```

No accounts are needed: `npm run dev` keeps its own database and files in `.local/`. Delete that folder to start again. Run `npm run build` again after changing code. `npm run dev:ui` starts Next.js alone for quick styling work. It shows only the homepage with starter content, and forms and the portal don't work there.

## Put it online

1. **Import the repository in Vercel.** `vercel.json` holds the build settings, so leave the framework and commands alone. The site works straight away with starter content, but can't save anything yet.
2. **Connect Supabase.** In the Vercel project, open **Storage**, choose **Supabase** and create a database in **Mumbai**. Connect it to the project for Production and Preview. This adds the database and storage settings for you.
3. **Add `SETUP_CODE`** under **Settings, Environment Variables** (see the next section), and `SITE_URL` for Production.
4. **Redeploy.** Each build creates or updates the tables and the private `website` storage bucket.

If you connect an existing Supabase project by hand, add `POSTGRES_URL` (the *transaction pooler* address, port 6543), `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.

Production and preview deployments share one database when both are connected to it, so a preview can change live data. Connect a second Supabase project to Preview if you need them apart.

Vercel's Hobby plan is meant for non-commercial sites. Check its fair use rules before running a business on it. Supabase's free plan pauses quiet projects and has no automatic backups, so export the database now and then or use a paid plan. A daily check at `/api/health` keeps the project active.

## The owner's first sign-in

1. Make a random setup code, for example with `openssl rand -hex 24`.
2. Add it in Vercel as an environment variable called `SETUP_CODE`, mark it Sensitive, and redeploy.
3. Open `/admin/`, enter the code and choose a password of at least 12 characters.
4. Delete `SETUP_CODE` from Vercel.

Nobody can claim the portal without the code, and each code works only once. There is no default password.

**Forgotten password:** set `SETUP_CODE` to a *new* value, redeploy, open `/admin/`, choose **Forgot your password?** and repeat the steps above. This signs out every device. Tours and enquiries are not affected. Anyone who controls the hosting account can do this, so protect that account with two-step verification.

## Settings

Set these in Vercel. `.env.example` lists them too. Redeploy after changing one.

| Name | Needed | What it does |
| --- | --- | --- |
| `POSTGRES_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Yes | Added by the Supabase connection. The key and database address are secret. `SUPABASE_SERVICE_ROLE_KEY` also works as the key. |
| `SETUP_CODE` | First sign-in and password reset | One-time code, 16 characters or more. Secret. |
| `SITE_URL` | In production | Public address, such as `https://www.example.com`. Used in canonical links, share images and the sitemap. |
| `EMAIL_PROVIDER` | For emails | `resend` or `brevo`. |
| `EMAIL_API_KEY` | For emails | The provider's key. Secret. |
| `EMAIL_FROM` | For emails | A sender address you have verified with the provider. |
| `ALERT_TO` | No | Where alerts go until the owner sets an address in the portal. Defaults to the website email. |
| `ANTHROPIC_API_KEY` | For the AI planner | Secret. The planner is hidden without it. |
| `AI_MONTHLY_USD` | No | The site stops calling the AI at this estimated spend per calendar month. Default 10. |
| `AI_DAILY_LIMIT` | No | Most drafts per day across all visitors. Default 50. |
| `AI_MODEL` | No | Overrides the model set in `server/planner.js`. |
| `PAYMENTS_MODE` | No | Leave empty. `test` shows a practice deposit button. There is no live mode. |

Without email settings, enquiries are still saved in the portal and the portal says alerts are off.

The AI spend cap is this site's own estimate, based on prices in `server/planner.js`. Set a spend limit in the Claude Console as well. The default model, Claude Opus 5.6, needs an account that allows Anthropic's 30-day data retention.

## Database changes

The schema is in `db/schema.ts` and migrations are in `db/migrations/`. Never edit a migration that has been applied. To change the schema, edit the file and run `npm run db:generate`. The next build applies it. Because a preview build can update the live database, only add tables or columns, and don't remove or rename any that the live site still uses.

Every table has row-level security on with no policies, so Supabase's public API can't read it. Keep that for new tables.

`drizzle/0000_*` is the first version's SQLite migration, kept for reference only.

Website content is one JSON record. New fields must be optional: `normalise` in `app/content.js` fills them in for older records and `server/validate.js` checks them on save.

## How hosting works

`npm run build` writes `.vercel/output`: static files, plus one function that renders pages and answers the API. The function runs in Mumbai.

- Vercel limits request size, so trip documents and videos go straight from the browser to Supabase with signed links. The server then checks each file.
- Rate limits use Vercel's `x-real-ip` header. If you put another proxy in front of Vercel, all visitors would share one limit.
- Database connections are checked against Supabase's own certificates in `server/supabase-ca.js`.

Before pointing the live domain here, use Google Search Console to list old addresses that people still visit, and add redirects.

## Privacy and safety

- Quote and trip links contain a 256-bit random token. The pages are not indexed or cached. Anyone with the link can open it, so the owner can turn a link off, replace it or let it expire.
- Trip documents are stored in a private bucket. A live trip link gives a download address that lasts one minute. Photos in the portal's **Photos** section are public.
- `/privacy/` describes what the code does. If you change what is collected or shared, update `app/site/Privacy.jsx` in the same change. The owner should review it before launch.
- Never commit keys, passwords, database exports or enquiries. This repository is public.

## Deposits

`server/payments.js` holds the interface for a payment provider. Only a practice provider exists. Adding a real one means implementing its checkout, verifying its signed confirmation on the server, and a security review.

## Where things are

| Path | Contents |
| --- | --- |
| `app/content.js`, `app/pages.js` | Starter tours, contact details and landing pages |
| `app/site/` | Public pages |
| `app/admin/` | Owner portal |
| `server/` | Pages, sign-in, enquiries, email, quotes, trips, planner, database and storage |
| `scripts/share-images.mjs` | Remakes the JPEG share images in `public/og/` after bundled photos change |
| `tests/` | Runs the real server against a temporary Postgres database |

Photo credits are in `PHOTOS.md`. Tour itineraries are illustrative until the owner confirms them.
