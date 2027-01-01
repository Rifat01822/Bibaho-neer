import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { serviceClient, userFromToken } from '@/lib/server/supabase-admin';
import { initSession } from '@/lib/server/sslcommerz';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const user = token ? await userFromToken(token) : null;
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });

  const { plan: planCode } = await req.json().catch(() => ({ plan: '' }));
  const sb = serviceClient();

  const { data: plan } = await sb.from('subscription_plans').select('id,price_bdt,name').eq('code', planCode).eq('is_active', true).maybeSingle();
  if (!plan) return NextResponse.json({ error: 'এই প্যাকেজটি এখন পাওয়া যাচ্ছে না' }, { status: 400 });

  const { data: profile } = await sb.from('profiles').select('display_name,district').eq('user_id', user.id).maybeSingle();
  const { data: priv } = await sb.from('profile_private').select('mobile').eq('user_id', user.id).maybeSingle();
  if (!profile || !priv) return NextResponse.json({ error: 'আগে আপনার প্রোফাইল সম্পূর্ণ করুন' }, { status: 400 });

  const tranId = `BN-${randomUUID()}`;
  const { error: insErr } = await sb.from('payments').insert({
    user_id: user.id, plan_id: plan.id, amount_bdt: plan.price_bdt, currency: 'BDT', provider: 'sslcommerz',
    status: 'initiated', provider_transaction_id: tranId, idempotency_key: tranId,
  });
  if (insErr) return NextResponse.json({ error: 'পেমেন্ট রেকর্ড তৈরি হয়নি' }, { status: 500 });

  const appUrl = process.env.APP_URL as string;
  const session = await initSession({
    total_amount: String(plan.price_bdt), currency: 'BDT', tran_id: tranId,
    success_url: `${appUrl}/subscribe/result?status=success`,
    fail_url: `${appUrl}/subscribe/result?status=fail`,
    cancel_url: `${appUrl}/subscribe/result?status=cancel`,
    ipn_url: `${appUrl}/api/payments/ipn`,
    cus_name: profile.display_name, cus_email: user.email ?? 'noreply@example.com', cus_add1: profile.district,
    cus_city: profile.district, cus_country: 'Bangladesh', cus_phone: priv.mobile,
    product_name: plan.name, product_category: 'Membership', product_profile: 'non-physical-goods', shipping_method: 'NO',
  });

  if (session.status !== 'SUCCESS' || !session.GatewayPageURL) {
    await sb.from('payments').update({ status: 'failed' }).eq('provider_transaction_id', tranId);
    return NextResponse.json({ error: 'পেমেন্ট গেটওয়ে সংযোগ করা যায়নি' }, { status: 502 });
  }
  await sb.from('payments').update({ status: 'pending', gateway_session_id: session.sessionkey ?? null }).eq('provider_transaction_id', tranId);
  return NextResponse.json({ url: session.GatewayPageURL });
}
