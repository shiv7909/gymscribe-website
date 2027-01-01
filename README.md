# GymScribe web app

GymScribe in the browser, for gym owners. It uses the same Supabase project as
the mobile app, so both always show the same data.

It also serves the public website (home page, privacy, terms, marketer login), which is plain
HTML in `public/`. So everything runs on one address, gymscribe.in.

This repository is public, so never commit keys or gym data. The `old-website` branch is what
GitHub Pages shows at gymscribe.in until the domain moves to the new host.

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
npm run test:e2e             # needs: npx playwright install chromium. E2E_PORT=3120 if 3100 is taken
```

The browser tests use a stand-in for Supabase (`e2e/fake-supabase.mjs`). It copies
the database's behaviour by hand, so change it when the database functions change.

## Put it online

GitHub Pages can't run this app, because it needs a server. On Netlify (`netlify.toml` has the settings):

1. Import this repository.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Check the site on Netlify's own address first.
4. Add the domain `gymscribe.in` there, then change the domain's DNS records to the ones it shows.

Sign-in uses a 6-digit code, so Supabase's email template must contain `{{ .Token }}`.
The mobile app already depends on this.

## How it is built

- The signed-in pages are ready-made and the same for everyone (`page.tsx`). Their `view.tsx` reads the gym's data in the
  browser, straight from the database, with `src/lib/app-data.ts`. The website's server is in the US and the database is in
  Mumbai, so going through the server made every tap wait. What was read is kept while the app is open
  (`src/components/app-data.tsx`), so tabs, filters and search need no request.
- `src/lib/actions` writes, on the server. After a change, `useRefresh` reads every list again. `ActionForm` does that by itself.
- `src/lib/data` reads on the server, for the few pages that still need it: billing, receipt settings and the website maker.
- A link that only changes what is after the "?" on its own page is a `ShallowLink`, or a `ButtonLink` with `shallow`.
- Every wait uses `src/components/loading.tsx` (`Loading`, and `Waiting`, which also shows errors with "Try again").
  Buttons that are working use `busy`.
- Money, dates and member status are decided by the database functions. Don't
  repeat those rules here.
- Every request runs as the signed-in owner, and row-level security limits it to
  their gym. Never add the secret or `service_role` key to this project.
- Photos are uploaded straight from the browser to the gym's own storage folder.
- Database codes such as `INVALID_PHONE` get their wording in `src/lib/errors.ts`.
- `src/lib/database.types.ts` is generated. After a database change:
  `npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts`

See [MIGRATION.md](MIGRATION.md) for how each mobile screen maps to a page.

## Personal training

Weekly workouts for a member, at `/training`. Only the gym's owner sees them: no message goes to the member, and there are no fees in it.

- `supabase/migrations/20261230000000_personal_training.sql` has the tables and the four functions that change them.
  **Apply it before putting this version online**, or the training pages can't load. The rest of the app works without it.
- `src/lib/training.ts` works out weeks, sessions and ready plans. Weeks run from Monday to Sunday.
- Tests: `supabase/tests/personal_training.test.mjs`, `src/lib/training.test.ts` and `e2e/training.spec.ts`.

## Payments

Owners pay for GymScribe under Settings > GymScribe plan, through Razorpay.

- `supabase/migrations/20261223020000_razorpay_payments.sql` and `supabase/functions/razorpay` do the work.
  Deploy the function with `verify_jwt` off. It checks every caller itself.
- Secrets, set in the Supabase dashboard only: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RAZORPAY_WEBHOOK_SECRET`. With test keys, only gyms listed in `RAZORPAY_TEST_GYMS` can pay.
- Razorpay webhook events: `order.paid`, `payment.captured`, `refund.processed`.
- Tests: `supabase/tests/razorpay_payments.test.mjs` and `e2e/pay.spec.ts`.

## Gym websites

From Website in the menu, or Settings > Your website, an owner answers ten short questions, asked like a chat (`guide.tsx`; the website changes beside them), can add more in the full editor, sees it at `/website/preview`, and then
pays ₹4,999 once. Any gym on a paid GymScribe plan can buy it (`yearly_members` in the database, which kept its old name; `website_offer()` for the price). Gyms on the free trial
can make one and see it, then pay for 12 months and the website together. Once bought, any active plan keeps it on. It goes live by itself, as they made it. The draft saves by itself and only they can see it. The website stays
on while the gym's GymScribe plan is active and for 7 days after.

- `src/lib/website` makes the pages: `content.ts` has the rules for what owners type and lists the 8 templates by the kind of gym, `layout.ts`
  is the one page they all share, `details.ts` its parts, and `samples.ts` the made-up gyms on `/build-your-website`.
- `public/build-your-website/site.css` is the style of that page. Each `<template>/<template>.css` sets colours, letters and corners, and one touch of its own, such as Titan's arches or Bloom's evening purple.
- The template's 3D picture is always at the top, and the gym's photos are under "Gym photos". Each scene's `enter`, `tap` and
  `finish` say how it starts, what a tap does, and how it ends on a slow phone; `--come` in the template's CSS is how the parts of the page come in. `website/templates` has the 3D and the page's own script
  (`npm run build:templates`).
  `CHROME=/usr/bin/google-chrome node website/templates/stills.mjs titan-hero` draws a template's pictures again.
- The owner chooses how visitors reach them: a form, WhatsApp, a call, or all three (`contact` in `content.ts`). The form goes straight from the
  visitor's browser to `send_website_enquiry()` in the database, which checks it and limits how many can be sent. The owner sees the name and
  number at `/enquiries`, which is in the menu once the gym has a website.
  **Apply `supabase/migrations/20270101000000_website_enquiries.sql` before putting this version online**, or the form can't send.
- `src/app/site/[slug]` serves a gym's website, kept for five minutes. `irontemple.gymscribe.in` is sent there by `next.config.ts`.
- `supabase/migrations/20261223040000_gym_websites.sql` has the table, the rules, the price and the photo folder.
- Tests: `supabase/tests/razorpay_payments.test.mjs`, `supabase/tests/website_enquiries.test.mjs`, `e2e/enquiries.spec.ts`, `src/lib/website/website.test.ts`, `e2e/website.spec.ts` and `e2e/buy-website.spec.ts`.

Going live, in this order:

1. Apply the migration, then deploy the `razorpay` function (it needs the new table). Both keep plan payments working as before.
2. Publish the website. Gym websites now work at `gymscribe.in/site/name`.
3. Point `*.gymscribe.in` at Netlify (a wildcard subdomain with its certificate), then set `NEXT_PUBLIC_GYM_SITES_HOST=gymscribe.in`
   in Netlify and publish again. Owners then get `name.gymscribe.in`. The `/site/name` links keep working.

Deleting an account on this website also deletes its website photos. Deleting it from the phone app does not, yet.
