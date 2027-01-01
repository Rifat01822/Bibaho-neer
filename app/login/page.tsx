'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) { setMsg('লগইন সেটআপ এখনো সম্পন্ন হয়নি। ডেমো মোড ব্যবহার করুন।'); return; }
    setBusy(true); setMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setMsg('লগইন ব্যর্থ হয়েছে। ইমেইল বা পাসওয়ার্ড যাচাই করুন। ইমেইল নিশ্চিত না থাকলে আগে সেটি নিশ্চিত করুন।');
      return;
    }
    router.push('/profile');
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '70px 0', maxWidth: 540 }}>
        <form onSubmit={submit} className="card auth-card">
          <p className="eyebrow">আপনাকে আবার স্বাগতম</p>
          <h1 style={{ fontSize: 32, margin: '6px 0 10px' }}>বিবাহ নীড়ে লগইন</h1>
          <p className="muted" style={{ marginBottom: 24 }}>আপনার ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।</p>

          <label className="field-label">ইমেইল<input className="field-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="field-label">পাসওয়ার্ড<input className="field-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>

          <p style={{ textAlign: 'right', margin: '-8px 0 18px', fontSize: 13 }}><Link href="/forgot-password" style={{ color: 'var(--wine)', fontWeight: 700 }}>পাসওয়ার্ড ভুলে গেছেন?</Link></p>
          <button className="btn btn-primary" type="submit" disabled={busy || !isSupabaseConfigured} style={{ width: '100%' }}>
            {busy ? 'লগইন হচ্ছে…' : 'লগইন করুন'}
          </button>
          {msg && <p className="form-msg">{msg}</p>}

          <div style={{ margin: '24px 0', display: 'flex', alignItems: 'center', gap: 12, color: '#9a8d8d', fontSize: 12 }}>
            <span style={{ height: 1, background: '#eee', flex: 1 }} />অথবা<span style={{ height: 1, background: '#eee', flex: 1 }} />
          </div>
          <Link href="/demo" className="btn btn-outline" style={{ width: '100%' }}>ডেমো হিসেবে ঘুরে দেখুন</Link>
          <p style={{ fontSize: 13, marginTop: 20 }}>
            নতুন সদস্য? <Link href="/register" style={{ color: 'var(--wine)', fontWeight: 700 }}>অ্যাকাউন্ট তৈরি করুন</Link>
          </p>
        </form>
      </main>
    </>
  );
}
