'use client';
import { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    // Same message whether or not the account exists, so emails cannot be probed.
    await supabase?.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false); setSent(true);
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '70px 0', maxWidth: 540 }}>
        <form onSubmit={submit} className="card auth-card">
          <h1 style={{ fontSize: 30 }}>পাসওয়ার্ড ভুলে গেছেন?</h1>
          <p className="muted" style={{ margin: '10px 0 22px' }}>আপনার ইমেইল দিন, সেখানে পাসওয়ার্ড রিসেটের লিংক পাঠানো হবে।</p>
          {!sent ? (
            <>
              <label className="field-label">ইমেইল<input className="field-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'পাঠানো হচ্ছে…' : 'রিসেট লিংক পাঠান'}</button>
            </>
          ) : <p className="form-msg ok">যদি এই ইমেইলে অ্যাকাউন্ট থাকে, তবে একটি রিসেট লিংক পাঠানো হয়েছে।</p>}
          <p style={{ fontSize: 13, marginTop: 20 }}><Link href="/login" style={{ color: 'var(--wine)', fontWeight: 700 }}>লগইনে ফিরুন</Link></p>
        </form>
      </main>
    </>
  );
}
