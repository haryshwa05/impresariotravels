# Impresario Tours & Travels

A Next.js App Router build with four pre-rendered routes, an edge API, a D1 database and R2 media storage. Public pages load with a starter catalogue, then request the latest published content. The initial tour examples and contact details are in app/content.js. The original agency site is [impresariotravels.com](https://www.impresariotravels.com/). See PHOTOS.md for the photography sources.

## Owner setup

1. Keep the deployment private for the initial setup. Open /admin/ while signed into the owner's account and choose **Activate portal**. The first authenticated account to activate owns the only admin seat. Keep the site private until this step is complete.
2. In **Tours**, check the routes and dates, edit the day-by-day suggestions and upload your own photography if desired. Turn off **Show on the website** to hide a tour. Use the order controls to choose which six regular holidays appear first. Starred trips are the homepage slides.
3. To create an adventure, use **Add tour**, select **Adventure Tours**, then set its activity and difficulty. For itineraries use a separate line for each day. Save a tour with visibility off to store it as a draft.
4. In **Website**, review contact details, services, the About section and the adventure introduction. Choose **Save changes**. View the website in a new tab or reload an existing tab to see changes.
5. **Enquiries** receives the form submissions. Staff can follow up using the contact links and move a request from New to Contacted, Quoted and Closed. Refresh to check for new enquiries. This installation does not send automatic email, collect payments or reserve inventory. Saved hearts are private to the visitor's browser.

Before public launch, confirm the sample itineraries and activity levels with local operators, check the price guarantee wording, decide how long to retain enquiries and review the site's privacy notice. Verify the admin account is bound before changing audience or connecting DNS. The six original holiday combinations retain their original trip lengths. Krabi and the five adventures are proposed additions. All day-by-day schedules are illustrative.

## Development

Use Node 24 with npm. Install packages and produce the Next.js static export and Worker using the following commands.

```sh
npm ci
npm test
npm run build
```

For a fresh local database run the migration once, then start the local site. The hosting service applies migrations separately in production.

```sh
node ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_chubby_gunslinger.sql
npm run dev
```

Use npm run dev:ui for frontend-only Next.js iteration. The built preview uses local Wrangler storage. The hosted platform supplies the authenticated user identity. Plain local browsing will not create a hosted login. Tests exercise owner and non-owner requests against disposable SQLite and object storage.

## Deployment notes

- scripts/package.mjs assembles the static assets in dist/client and the Worker module in dist/server. Deploy them together. Hosting the static export alone leaves admin and enquiry APIs unavailable.
- .openai/hosting.json declares the DB and BUCKET bindings. New schema changes use db/schema.ts and npm run db:generate. Keep applied migrations intact.
- The server trusts the platform-injected oai-authenticated-user-id. If moving hosts, replace this integration with a verified identity provider and strip any user-supplied identity headers at the proxy before accepting traffic.
- The client resizes uploads to a maximum 2100-pixel edge and encodes WebP before sending them. Published photo URLs are readable by site visitors. Never upload private or sensitive documents. Hiding a tour is a display control. The original static build will still contain original sample copy and bundled photos.
- The owner ID is scoped to the site. Keep private backups of live database and bucket data before changing hosts. Source control contains neither uploaded media nor enquiry records.
