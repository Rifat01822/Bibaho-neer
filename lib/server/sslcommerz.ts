import 'server-only';

// PAYMENT_MODE=sandbox uses the SSLCommerz test servers. Switch to "live" only after merchant approval.
function base() {
  return process.env.PAYMENT_MODE === 'live' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
}

export function creds() {
  return { store_id: process.env.PAYMENT_STORE_ID as string, store_passwd: process.env.PAYMENT_STORE_PASSWORD as string };
}

export async function initSession(fields: Record<string, string>): Promise<{ GatewayPageURL?: string; sessionkey?: string; status?: string; failedreason?: string }> {
  const form = new URLSearchParams({ ...creds(), ...fields });
  const res = await fetch(`${base()}/gwprocess/v4/api.php`, { method: 'POST', body: form });
  return res.json();
}

// Server-to-server check. Never trust the browser redirect or the raw IPN body alone.
export async function validateByValId(valId: string): Promise<Record<string, string>> {
  const qs = new URLSearchParams({ val_id: valId, ...creds(), format: 'json' });
  const res = await fetch(`${base()}/validator/api/validationserverAPI.php?${qs}`);
  return res.json();
}
