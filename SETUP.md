# Bibaho Neer: setup

## 1. Supabase
1. Create a project (use a staging project first).
2. **Existing project warning:** if you already ran the earlier Bibaho Neer schema/migrations, do not run this ZIP's migration files on that database. This ZIP has a different migration set; applying it may conflict with existing tables and policies. Keep the current database unchanged until a migration plan is prepared and tested on a staging copy.
3. **Fresh staging project only:** review and run the migrations in order: `001_core_schema.sql`, `002_security_and_storage.sql`, `003_admin_photos_plans.sql`, `004_chat_realtime.sql`, `005_voice_call_channels.sql`.
4. Authentication → Providers → Email: enabled. Turn "Confirm email" on or off as you prefer.
5. Authentication → URL Configuration: add your site URL and `/reset-password` to the redirect list.

## 2. Environment variables (Vercel and `.env.local`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: public.
- `SUPABASE_SERVICE_ROLE_KEY`: server only. Never prefix with `NEXT_PUBLIC_`.
- `APP_URL`: your deployed https URL (SSLCommerz redirects and IPN use it).
- `PAYMENT_MODE`: `sandbox` until merchant approval, then `live`.
- `PAYMENT_STORE_ID`, `PAYMENT_STORE_PASSWORD`: from SSLCommerz.

Payments remain unavailable until the merchant credentials and sandbox/live setup are configured and tested.

## 3. Make your first admin
Insert the admin's auth user id with the service role (SQL Editor):
`insert into public.admins(user_id, role) values ('<uuid>', 'admin');`

## 4. Activate plans
The plans are seeded with price 0 and inactive. Set real prices, then:
`update public.subscription_plans set is_active = true, price_bdt = 499 where code = 'monthly';`

## 5. Approve members
New profiles start as `draft`. Submit them (status `pending`) from the profile page, then approve in `/admin`.

## Existing database
After preparing a staging-upgrade migration for the v14 source, run `006_profile_submission.sql` on databases that use the v14 profile moderation trigger. This migration only allows members to move `draft` or `rejected` profiles to `pending`; members cannot set `approved` or `verify_status`.

To keep chat and audio calls free for matched users, run `007_free_chat_and_calls.sql` after migrations 004 and 005. It removes the subscription requirement but retains match-membership and block checks.

## Audio calls
- Run migration 005. It only allows the two members of a match to join a `call:<conversation id>` channel.
- Calls use the browser's WebRTC with a public STUN server. Some mobile networks will fail. Tell users to switch to Wi-Fi or another network if a call does not connect. A TURN server would fix this but has a cost.
- Test: two accounts on two different networks (mobile data and Wi-Fi). Call, accept, talk, hang up. Also test decline, no answer, and busy.

## Checks before go-live
- Supabase → Database → Replication: confirm `messages` is in the `supabase_realtime` publication (migration 004 adds it).
- Test with two accounts: register, complete profiles, approve both, send interest both ways, open /messages, send a message.
- Run one SSLCommerz sandbox payment and confirm the subscription activates via the IPN, not the redirect.
- Photos: upload, approve in /admin, then check they appear on another member's card.

## Known limits
- Member photos are served through `/api/photos/url`, which uses RLS to decide visibility. Expect extra load on large lists.
- Chat has no read receipts, no block action in the UI yet, and no email notifications.
- Audio calls have no call log yet and no TURN relay, so some networks will fail to connect.
- Plan prices are placeholders until you set them.
