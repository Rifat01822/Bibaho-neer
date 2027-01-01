'use client';
import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import { listActivePlans, startCheckout, type Plan } from '@/lib/payments';
import { errorText } from '@/lib/profiles';

export default function SubscribePage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    listActivePlans().then(setPlans).catch((e) => setMsg(errorText(e)));
  }, []);

  async function buy(code: string) {
    setBusy(code); setMsg('');
    try { await startCheckout(code); }
    catch (e) { setMsg(errorText(e)); setBusy(null); }
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '48px 0 100px' }}>
        <p className="eyebrow">সদস্যপদ</p>
        <h1 style={{ color: 'var(--wine)', fontSize: 36, margin: '6px 0 10px' }}>আপনার জন্য সঠিক প্যাকেজ</h1>
        <p className="muted" style={{ marginBottom: 28 }}>পেমেন্ট নিরাপদ গেটওয়ের মাধ্যমে হবে। সফল হলে সদস্যপদ স্বয়ংক্রিয়ভাবে সক্রিয় হবে।</p>

        {plans.length === 0 ? (
          <div className="card auth-card" style={{ maxWidth: 560 }}>
            <p className="muted">এখন কোনো প্যাকেজ চালু নেই। শীঘ্রই আবার দেখুন।</p>
          </div>
        ) : (
          <div className="plans" style={{ margin: 0 }}>
            {plans.map((p, i) => (
              <article key={p.id} className={`card plan${i === 1 ? ' plan-featured' : ''}`}>
                <h3>{p.name}</h3>
                <p style={{ fontFamily: 'Noto Serif Bengali', fontSize: 28, color: i === 1 ? 'var(--gold-soft)' : 'var(--wine)', margin: '8px 0' }}>৳ {p.price_bdt}</p>
                <p>{p.duration_days} দিনের সদস্যপদ</p>
                <button className={`btn ${i === 1 ? 'btn-gold' : 'btn-primary'}`} disabled={busy !== null} onClick={() => buy(p.code)}>
                  {busy === p.code ? 'সংযোগ হচ্ছে…' : 'এই প্যাকেজ কিনুন'}
                </button>
              </article>
            ))}
          </div>
        )}
        {msg && <p className="form-msg" style={{ marginTop: 20 }}>{msg}</p>}
      </main>
    </>
  );
}
