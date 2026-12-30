# Bibaho Neer — Premium Matrimony Platform starter

A Next.js + Supabase starter for an adults-only Bangladeshi matrimony platform. Includes a premium landing page, initial member routes, and a reviewed v2 database migration.

## What is included
- Premium responsive landing page (maroon / gold / cream visual system)
- Starter login and registration screens (intentionally disabled until Supabase is configured)
- Supabase client bootstrap and environment template
- Core SQL schema with profiles, private contact data, photos, interests, matches, conversations, messages, favourites, plans, payments, subscriptions, reports, verification, notifications, settings and audit logs
- RLS baseline and server-only payment write boundary

## Run locally
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local` and set your Supabase project URL and anon key.
3. Run `npm install` then `npm run dev`.
4. Open `http://localhost:3000`.

## Supabase setup
1. Create a new Supabase project for staging.
2. Review and run `supabase/migrations/001_core_schema.sql` in the SQL editor.
3. Create private Storage buckets: `profile-photos` and `identity-docs`.
4. Add Storage policies separately before enabling uploads. Identity documents must be admin-only; do not expose public URLs.
5. Add the first admin through a trusted server-side process after verifying the account. Never expose the service-role key in the browser.
6. Test RLS with separate normal-member, matched-member, blocked-member and admin accounts.

## Payments (bKash + Nagad + cards)
The UI and schema are prepared for a gateway adapter, but live payment is not enabled. A Bangladesh gateway/aggregator such as SSLCOMMERZ may support multiple payment methods subject to merchant approval and current provider terms. Direct bKash/Nagad merchant integrations may require separate onboarding. Do not collect or store card numbers/CVV. Redirect to the PCI-compliant gateway-hosted checkout.

Before production, implement server-side routes/Edge Functions for: create checkout, verify callback/webhook signature, verify transaction status with provider, enforce amount/currency/plan, idempotently mark payment paid, and create subscription. Never trust a browser success redirect as proof of payment.

## Important production work still required
- Real Supabase Auth (email/phone OTP), server-side session middleware and strict 18+ DOB validation
- Profile edit and search pages, photo upload/moderation, signed URL delivery
- Admin dashboard and audit-log writing
- Real-time chat, message rate limits, abuse controls and block enforcement
- Payment gateway onboarding, sandbox tests, webhook verification and refund workflow
- Terms, privacy policy, consent flows, account deletion/export, retention policy and legal review
- Automated tests for RLS, triggers, age eligibility, payment idempotency and blocking

This is a starter implementation, not a production-ready service. Run the migration only in a new staging project after review. The SQL is a baseline and should receive a security review before handling real identity documents or payments.

## বাংলা ডেমো মোড
- সাইটের ডিফল্ট ভাষা বাংলা এবং বাংলা টাইপোগ্রাফির জন্য Noto Sans Bengali ও Noto Serif Bengali ব্যবহার করা হয়েছে।
- `/login` থেকে “ডেমো হিসেবে প্রবেশ করুন” বাটনে ক্লিক করে `/demo`-তে যান।
- ডেমো ড্যাশবোর্ডে কাল্পনিক নমুনা প্রোফাইল ও ফিচার প্রিভিউ দেখানো হয়। কোনো বাস্তব ব্যক্তিগত তথ্য, সদস্য অ্যাকাউন্ট বা পেমেন্ট ব্যবহার হয় না।
- `/admin` হলো কেবল অ্যাডমিন UI প্রিভিউ; এটি নিরাপদ বাস্তব অ্যাডমিন অথেনটিকেশন নয়।

## Demo portal navigation (v4)

The demo portal now includes working client-side navigation for Home, Search, Favorites, Interests, and Profile. Search supports a text query and district filter. Favorite and interest selections are stored in the browser's localStorage under `bn_saved` and `bn_liked` for this demo only. These are not real accounts, matches, or server-side records. Clear browser storage to reset the demo selections.

Routes: `/demo`, `/search`, `/favorites`, `/matches`, `/profile`.
