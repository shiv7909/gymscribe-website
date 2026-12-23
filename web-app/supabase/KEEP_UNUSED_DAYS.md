# Keeping a gym's unused days when it buys on Google Play

Status: **not live**. Written and tested on a throwaway database only. Needs the owner's OK.

## The problem
When a gym buys a plan, our system replaces the gym's end date with Google's end date.
Any trial or paid days still left disappear. Later messages from Google do the same again.

## The fix
Google's date is no longer copied. We add only the days Google has newly sold.
If Google repeats a message, nothing new was sold, so nothing is added.

## Examples
A gym has 20 trial days left (trial ends 30 Jan 2027) and buys 3 months on 10 Jan 2027.
Google's own date is 10 Apr 2027.

| What happens | Today | With the fix |
|---|---|---|
| Buys the plan | 10 Apr (20 days lost) | **30 Apr** |
| Google repeats the message, or the owner taps Restore | 10 Apr | 30 Apr, no extra days |
| Plan renews by itself on 10 Apr for 3 months | 10 Jul | **30 Jul** (the same 20 days, not 20 more) |
| Cancels on 1 Feb | 10 Apr | **30 Apr**, then access stops |
| Gets a refund on 13 Jan | Access stops at once | **2 Feb**: the bought days go, the 20 trial days stay |
| Gets a refund with no other days left | Access stops at once | Access stops at once |
| Switches to 6 months on 10 Feb through Google, whose new date is 25 Aug | 25 Aug | **14 Sep** (Google's date + the same 20 days) |

Your own gym (ends 16 May 2053), buying 3 months on 23 Dec 2026:
today it would drop to 23 Mar 2027. With the fix it becomes **14 Aug 2053**.

## Good to know
- No gym has lost days so far: there are no Google Play purchases yet.
- Buying cannot work yet: the three plans have no Google Play product ID saved in the live database,
  so our server would turn every purchase down. That is separate from this fix.
- The current app shows the buy button only after a gym has expired, so a gym cannot yet buy early.
- Google still charges on its own dates: on purchase day, then every 3, 6 or 12 months.
  The saved days sit at the end and are used after the plan stops.
- If a renewal payment fails, Google can allow a few extra days to pay. As today, the gym keeps those days.
- If a gym buys two separate plans instead of switching, Google charges for both, so both are counted.
- Google can refund an older renewal separately. As today, any refund message ends that plan's
  remaining days, even if a newer renewal was paid. Rare, not changed here.

## Going live (only after the owner says yes)
1. Apply `migrations/20261223000000_google_play_keep_unused_days.sql`.
2. Straight after, deploy `verify-google-play-purchase` with one added line in its
   `apply_google_play_purchase` call, so a plan switch is recognised:

   ```ts
   p_auto_renewing: line.autoRenewingPlan?.autoRenewEnabled ?? null,
   p_linked_purchase_token: sub.linkedPurchaseToken ?? null, // new
   ```

   Start from the version **deployed on Supabase**. The copy in the `gymscribe` folder is older and
   calls a database function that is not the one in use; deploying it would break purchases.
3. `google-play-rtdn` (Google's messages) needs no change.

The old deployed function keeps working between steps 1 and 2. Only a plan switch in that gap would be
counted too generously.

## Tests
`tests/google_play_keep_unused_days.test.mjs`: 24 tests, all passing on 23 Dec 2026, on a copy of the live
functions. The first two show the old behaviour. Not tested: a real Google Play purchase, and two
messages arriving at the very same instant (the code makes them wait for each other, but the
throwaway database has only one connection).
