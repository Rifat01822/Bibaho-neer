import { serviceClient } from '@/lib/server/supabase-admin';
import { validateByValId } from '@/lib/server/sslcommerz';

export const runtime = 'nodejs';

// SSLCommerz posts here after each payment attempt. Activation happens only after server-side validation.
export async function POST(req: Request) {
  const form = await req.formData();
  const tranId = String(form.get('tran_id') ?? '');
  const valId = String(form.get('val_id') ?? '');
  const status = String(form.get('status') ?? '');
  if (!tranId) return new Response('missing tran_id', { status: 400 });

  const sb = serviceClient();
  const { data: payment } = await sb.from('payments').select('id,user_id,plan_id,amount_bdt,status').eq('provider_transaction_id', tranId).maybeSingle();
  if (!payment) return new Response('unknown transaction', { status: 404 });

  // Idempotency: the same notification can arrive more than once.
  const eventKey = `${tranId}:${valId || status}`;
  const { error: evErr } = await sb.from('payment_webhooks').insert({ provider: 'sslcommerz', event_key: eventKey, payload: Object.fromEntries(form.entries()) });
  if (evErr) return new Response('duplicate', { status: 200 });

  if (status !== 'VALID' && status !== 'VALIDATED') {
    if (status === 'FAILED' || status === 'CANCELLED') await sb.from('payments').update({ status: status === 'FAILED' ? 'failed' : 'cancelled' }).eq('id', payment.id);
    return new Response('ok', { status: 200 });
  }
  if (payment.status === 'paid') return new Response('already processed', { status: 200 });

  const check = await validateByValId(valId);
  const validOk = (check.status === 'VALID' || check.status === 'VALIDATED') && check.tran_id === tranId && check.currency === 'BDT'
    && Number(check.amount) === Number(payment.amount_bdt);
  await sb.from('payment_webhooks').update({ signature_valid: validOk, processed_at: new Date().toISOString() }).eq('event_key', eventKey);
  if (!validOk) return new Response('validation failed', { status: 400 });

  const { data: plan } = await sb.from('subscription_plans').select('duration_days').eq('id', payment.plan_id).single();
  const starts = new Date();
  const ends = new Date(starts.getTime() + (plan?.duration_days ?? 30) * 86400000);
  await sb.from('payments').update({ status: 'paid', paid_at: starts.toISOString(), provider_transaction_id: tranId }).eq('id', payment.id);
  await sb.from('subscriptions').insert({ user_id: payment.user_id, plan_id: payment.plan_id, starts_at: starts.toISOString(), ends_at: ends.toISOString(), active: true, provider_ref: tranId });
  return new Response('ok', { status: 200 });
}
