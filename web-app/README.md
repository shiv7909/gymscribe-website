# GymScribe web app

GymScribe in the browser, for gym owners. It uses the same Supabase project as
the mobile app, so both always show the same data.

It also serves the public website (home page, privacy, terms, marketer login), which is plain
HTML in `public/`. So everything runs on one address, gymscribe.in.

This folder lives in the public `gymscribe-website` repository, so never commit keys or gym data.
The HTML files outside this folder are what GitHub Pages shows until the domain moves here.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000, real data
npm run demo                 # http://localhost:3200, made-up data, code 123456
```

**`npm run dev` works on real gyms.** Adding or renewing a member there can send
them a real WhatsApp message. Use `npm run demo` to try things out.

## Check it

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e             # needs: npx playwright install chromium
```

The browser tests use a stand-in for Supabase (`e2e/fake-supabase.mjs`). It copies
the database's behaviour by hand, so change it when the database functions change.

## Put it online

GitHub Pages can't run this app, because it needs a server. On Vercel, or any host
that runs Next.js:

1. Import the `gymscribe-website` repository and set the root directory to `web-app`.
2. Add the three variables from `.env.example`. Use Node.js 22 or later.
3. Set `NEXT_PUBLIC_SITE_URL` to `https://gymscribe.in`. Check the site on the host's own address first.
4. Add the domain `gymscribe.in` at the host, then change the domain's DNS records to the ones it shows.

Sign-in uses a 6-digit code, so Supabase's email template must contain `{{ .Token }}`.
The mobile app already depends on this.

## How it is built

- `src/lib/data` reads, on the server. `src/lib/actions` writes.
- Money, dates and member status are decided by the database functions. Don't
  repeat those rules here.
- Every request runs as the signed-in owner, and row-level security limits it to
  their gym. Never add the secret or `service_role` key to this project.
- Photos are uploaded straight from the browser to the gym's own storage folder.
- Database codes such as `INVALID_PHONE` get their wording in `src/lib/errors.ts`.
- `src/lib/database.types.ts` is generated. After a database change:
  `npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts`

See [MIGRATION.md](MIGRATION.md) for how each mobile screen maps to a page.

## Payments

Owners pay for GymScribe under Settings > GymScribe plan, through Razorpay.

- `supabase/migrations/20261223020000_razorpay_payments.sql` and `supabase/functions/razorpay` do the work.
  Deploy the function with `verify_jwt` off. It checks every caller itself.
- Secrets, set in the Supabase dashboard only: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET`. With test keys, only gyms listed in `RAZORPAY_TEST_GYMS` can pay.
- Razorpay webhook events: `order.paid`, `payment.captured`, `refund.processed`.
- Tests: `supabase/tests/razorpay_payments.test.mjs` and `e2e/pay.spec.ts`.
