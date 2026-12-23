# From mobile app to web app

The web app is a second front end for the Supabase backend the Flutter app uses.
Business rules stay in the database functions, and row-level security keeps each
gym's data apart. No database change was needed.

- **From:** Flutter, `flutter_bloc`, `supabase_flutter`
- **To:** Next.js (App Router), TypeScript, Tailwind CSS, `@supabase/ssr`

## Screens to routes

| Mobile screen | Web route | Data |
|---|---|---|
| (none) | `/` | The public website, plain HTML in `public/` |
| `LoginScreen` | `/login` | `signInWithOtp`, `verifyOtp` |
| `OnboardingScreen` | `/onboarding` | `get_my_gym_status`, `create_gym_profile` |
| `DashboardScreen` | `/dashboard` | `get_dashboard_summary`, `get_members_expiring_between` |
| `DashboardRpcListScreen` | `/renewals?view=…` | `get_members_expiring_between`, `get_members_list`, `get_members_with_pending_payments`, `get_inactive_members_with_pending` |
| `MembersListScreen` | `/members?q=&status=&gender=&page=` | `get_members_list` |
| `ActiveInactiveScreen` | `/members?status=…` and the member page | `toggle_member_status` |
| `AddMemberScreen` | `/members/new` | `add_member`, `members` bucket |
| `MemberDetailScreen` | `/members/[id]` | `get_member_details` |
| Pay, renew and make-inactive sheets | `/members/[id]?dialog=pay`, `renew`, `inactive` | `record_member_payment`, `renew_member`, `toggle_member_status` |
| `EditMemberScreen` | `/members/[id]/edit` | `update_member_details` |
| Invoice PDF | `/members/[id]/receipts/[paymentId]` | `get_member_details`, `gym_profiles` |
| `PlansScreen`, `MembershipPlansScreen` | `/plans?edit=<id>` or `new` | `gym_membership_plans` |
| `InsightsScreen` | `/insights` | `get_dashboard_summary`, `get_members_list`, `member_payments` |
| `OwnerProfileScreen` | `/settings` | `gym_profiles`, `delete_account` |
| `InvoiceSettingsScreen` | `/settings/invoice` | `gym_profiles`, `gym_branding` bucket |
| `BillingScreen`, `SubscriptionScreen` | `/settings/billing` | `get_my_gym_status`, `get_app_plans` |
| `WhatsappTemplatesScreen` (sample data) | left out: the backend sends the messages and owners cannot edit them | none |
| `NotificationsScreen` (sample data) | replaced by `/renewals` | real lists |

## State

| Mobile | Web |
|---|---|
| `AuthCubit` | Session cookie, checked in `src/proxy.ts` and again on each page |
| `OnboardingCubit` | Owners without a gym are sent to `/onboarding` |
| `MembersCubit` filters, search, paging | The address |
| `DashboardCubit`, `InsightsCubit`, `ProfileCubit` | Read on the server for each visit |
| Methods that save | Server actions, which refresh the pages |
| Open sheets | `?dialog=` in the address, so the link can be shared |

## Phone features

| Phone | Web |
|---|---|
| Camera and gallery | File picker, which offers the camera on phones. Photos are shrunk first |
| Native PDF | A receipt page made for printing or "Save as PDF" |
| Open WhatsApp | `wa.me` link to the chat. Reminders are sent automatically by the backend |
| Installed app | Web manifest, so it can be added to a home screen |
| Push notifications | The mobile app has none, so there was nothing to convert |
| Google Play billing | Plan status and prices only |

## Layout

| Width | Navigation | Members list |
|---|---|---|
| 320–767px | Top bar and bottom tabs | Cards |
| 768–1023px | Narrow sidebar | Table |
| 1024px and up | Full sidebar | Table with phone and end date |

## Left out

- **Paying for GymScribe on the web.** Needs an account with a payment provider
  such as Razorpay, and a server function that checks payments before extending a plan.
- **Web links that open the Android app.** Needs the app's signing fingerprint in
  `/.well-known/assetlinks.json`, and a matching intent filter in the app.
