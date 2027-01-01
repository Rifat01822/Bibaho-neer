'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';
import { errorText } from '@/lib/profiles';

export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।'); return; }
    if (!supabase) return;
    setBusy(true); setMsg('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMsg(errorText(error)); return; }
    router.push('/profile');
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '70px 0', maxWidth: 540 }}>
        <form onSubmit={submit} className="card auth-card">
          <h1 style={{ fontSize: 30 }}>নতুন পাসওয়ার্ড</h1>
          <p className="muted" style={{ margin: '10px 0 22px' }}>রিসেট লিংক থেকে এলে নতুন পাসওয়ার্ড দিন। লিংকটি না থাকলে আবার অনুরোধ করুন।</p>
          <label className="field-label">নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)<input className="field-input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'পাসওয়ার্ড বদলান'}</button>
          {msg && <p className="form-msg">{msg}</p>}
        </form>
      </main>
    </>
  );
}
