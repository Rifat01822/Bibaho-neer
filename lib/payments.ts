import { supabase } from '@/lib/supabase';
import { errorText } from '@/lib/profiles';

export type Plan = { id: string; code: string; name: string; price_bdt: number; duration_days: number };

export async function listActivePlans(): Promise<Plan[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('subscription_plans').select('id,code,name,price_bdt,duration_days').eq('is_active', true).order('price_bdt');
  if (error) throw error;
  return data ?? [];
}

// Asks the server to create a pending payment and returns the gateway checkout URL.
export async function startCheckout(planCode: string): Promise<void> {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('লগইন প্রয়োজন');

  const res = await fetch('/api/payments/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ plan: planCode }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.url) throw new Error(body.error ?? 'পেমেন্ট শুরু করা যায়নি');
  window.location.href = body.url;
}

export { errorText };
