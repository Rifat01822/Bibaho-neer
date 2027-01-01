# Bibaho Neer — Premium Matrimony Platform

A Next.js + Supabase application for an adults-only Bangladeshi matrimony platform.

## What is included
- Premium responsive landing page (maroon / gold / cream visual system)
- Supabase email/password registration and login with an 18+ check
- Member profile editing, private profile-photo upload, and identity-document submission
- Approved-profile discovery, favorites, interest requests, mutual matches, and match chat
- Admin review for profiles, photos, and identity verification
- Supabase client bootstrap and environment template
- Core SQL schema with profiles, private contact data, photos, interests, matches, conversations, messages, favourites, plans, payments, subscriptions, reports, verification, notifications, settings and audit logs
- RLS baseline and server-only payment write boundary

## Run locally
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` plus `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project URL and publishable/anon key. Never use a service-role or secret key in a `NEXT_PUBLIC_` variable.
3. Run `npm install` then `npm run dev`.
4. Open `http://localhost:3000`.

## Supabase setup
1. For a brand-new Supabase project only, review and run `supabase/migrations/001_core_schema.sql` once. Do not rerun it on a database where the types/tables already exist.
2. Run `002_profile_submission.sql`, `003_private_storage.sql`, and `004_admin_moderation.sql` in order, each once. Migration 003 creates private buckets and their object policies.
3. Configure Supabase Auth's site URL and redirect allowlist to include the deployed Vercel URL and its `/login` callback.
4. To grant the first admin, find the verified account's UUID in Supabase Auth and run from the SQL Editor: `insert into public.admins (user_id, role) values ('AUTH_USER_UUID', 'admin');`. Never add an admin through client-side code.
5. Add the project URL and publishable/anon key to Vercel Environment Variables as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then redeploy.
6. Test RLS with separate normal-member, matched-member, blocked-member and admin accounts before using real personal data.

## Payments (bKash + Nagad + cards)
The UI and schema are prepared for a gateway adapter, but live payment is not enabled. A Bangladesh gateway/aggregator such as SSLCOMMERZ may support multiple payment methods subject to merchant approval and current provider terms. Direct bKash/Nagad merchant integrations may require separate onboarding. Do not collect or store card numbers/CVV. Redirect to the PCI-compliant gateway-hosted checkout.

Before production, implement server-side routes/Edge Functions for: create checkout, verify callback/webhook signature, verify transaction status with provider, enforce amount/currency/plan, idempotently mark payment paid, and create subscription. Never trust a browser success redirect as proof of payment.

## Important production work still required
- Phone OTP provider and email delivery configuration; email/password auth is implemented, but OTP is not.
- Server-side session middleware, robust age/identity checks, account deletion/export and privacy/legal review.
- Payment gateway merchant onboarding and secure server-side checkout/webhook implementation. No payment succeeds from the client; messaging remains subject to an active subscription.
- Real-time chat, message rate limits, abuse controls, complete block/report workflows and admin audit-log writing.
- RLS/security review and automated integration tests before real users upload identity documents or personal information.
- Terms, privacy policy, consent flows, account deletion/export, retention policy and legal review
- Automated tests for RLS, triggers, age eligibility, payment idempotency and blocking

This is a starter implementation, not a production-ready service. Apply these migrations in a staging project first; do not rerun `001_core_schema.sql` on a project where it has already been applied. The SQL is a baseline and should receive a security review before handling real identity documents or payments.

## বাংলা ডেমো মোড
- সাইটের ডিফল্ট ভাষা বাংলা এবং বাংলা টাইপোগ্রাফির জন্য Noto Sans Bengali ও Noto Serif Bengali ব্যবহার করা হয়েছে।
- `/login` থেকে “ডেমো হিসেবে প্রবেশ করুন” বাটনে ক্লিক করে `/demo`-তে যান।
- ডেমো ড্যাশবোর্ডে কাল্পনিক নমুনা প্রোফাইল ও ফিচার প্রিভিউ দেখানো হয়। কোনো বাস্তব ব্যক্তিগত তথ্য, সদস্য অ্যাকাউন্ট বা পেমেন্ট ব্যবহার হয় না।
- `/admin` requires an account manually assigned in `public.admins`; review actions are protected by database RLS.

## Member and demo portal navigation

The `/demo` route remains fictional and stores its selections in localStorage. `/search`, `/favorites`, `/matches`, `/profile`, and `/messages/[matchId]` use authenticated Supabase data. Only approved, visible profiles are discoverable; profile submission requires admin approval. Photo and identity-document actions need migrations 003 and 004.

Routes: `/demo`, `/search`, `/favorites`, `/matches`, `/profile`.
