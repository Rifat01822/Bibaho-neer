# Bibaho Neer — Premium Matrimony Platform

A Next.js + Supabase application for an adults-only Bangladeshi matrimony platform.

## What is included
- Premium responsive landing page (maroon / gold / cream visual system)
- Email/password authentication, profile editing, photo moderation and private identity-document review
- Approved member discovery, favorites, mutual interests, messaging and match audio-call UI
- Admin moderation, subscription checkout routes and payment IPN handling (provider setup required)
- Supabase client bootstrap and environment template
- Core SQL schema with profiles, private contact data, photos, interests, matches, conversations, messages, favourites, plans, payments, subscriptions, reports, verification, notifications, settings and audit logs
- RLS baseline and server-only payment write boundary

## Run locally
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local` and set the Supabase URL and publishable/anon key. Keep service-role and payment credentials server-only.
3. Run `npm install` then `npm run dev`.
4. Open `http://localhost:3000`.

## Supabase setup
1. Follow `SETUP.md`. **Do not run the ZIP's migrations on a Supabase project that already has the earlier Bibaho Neer schema installed.** The migration sets differ; use a staging copy and prepare a reviewed upgrade migration first.
2. For a fresh staging project only, review and run the ZIP migrations in order.
3. Test RLS with separate normal-member, matched-member, blocked-member and admin accounts before using real personal data.

## Payments (bKash + Nagad + cards)
Payment routes are included, but live payment is not enabled until SSLCOMMERZ merchant credentials, environment variables, and end-to-end sandbox testing are configured. A Bangladesh gateway/aggregator may support multiple methods subject to merchant approval and current provider terms. Do not collect or store card numbers/CVV; use the gateway-hosted checkout.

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

## Demo portal navigation

The `/demo` route uses fictional sample profiles. Authenticated member routes use Supabase data.

Routes: `/demo`, `/search`, `/favorites`, `/matches`, `/profile`.
