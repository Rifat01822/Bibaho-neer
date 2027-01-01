'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { errorText } from '@/lib/profiles';

export default function Register() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', gender: 'female', birth_date: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) { setMsg({ text: 'রেজিস্ট্রেশন সেটআপ এখনো সম্পন্ন হয়নি।', ok: false }); return; }
    if (form.password.length < 8) { setMsg({ text: 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।', ok: false }); return; }
    const eighteen = new Date(); eighteen.setFullYear(eighteen.getFullYear() - 18);
    if (!form.birth_date || new Date(form.birth_date) > eighteen) {
      setMsg({ text: 'শুধু ১৮ বছর বা তার বেশি বয়সীরা অ্যাকাউন্ট তৈরি করতে পারবেন।', ok: false }); return;
    }

    setBusy(true); setMsg(null);
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: { display_name: form.name.trim(), gender: form.gender, birth_date: form.birth_date },
        emailRedirectTo: `${window.location.origin}/profile`,
      },
    });
    setBusy(false);
    if (error) { setMsg({ text: errorText(error), ok: false }); return; }

    if (data.session) {
      router.push('/profile'); // email confirmation is off: go straight to the profile form
    } else {
      setMsg({ text: 'আপনার ইমেইলে একটি নিশ্চিতকরণ লিংক পাঠানো হয়েছে। নিশ্চিত করার পর লগইন করে প্রোফাইল সম্পূর্ণ করুন।', ok: true });
    }
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '60px 0', maxWidth: 600 }}>
        <form onSubmit={submit} className="card auth-card">
          <p className="eyebrow">নতুন যাত্রার শুরু</p>
          <h1 style={{ fontSize: 32, margin: '6px 0 10px' }}>আপনার অ্যাকাউন্ট তৈরি করুন</h1>
          <p className="muted" style={{ marginBottom: 24 }}>বিবাহ নীড় শুধুমাত্র ১৮ বছর বা তার বেশি বয়সীদের জন্য।</p>

          <div className="form-grid">
            <label className="field-label">নাম<input className="field-input" value={form.name} onChange={set('name')} required /></label>
            <label className="field-label">লিঙ্গ
              <select className="field-input" value={form.gender} onChange={set('gender')}>
                <option value="female">মহিলা</option>
                <option value="male">পুরুষ</option>
              </select>
            </label>
          </div>
          <label className="field-label">ইমেইল<input className="field-input" type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></label>
          <label className="field-label">পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)<input className="field-input" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={set('password')} required /></label>
          <label className="field-label">জন্মতারিখ<input className="field-input" type="date" value={form.birth_date} onChange={set('birth_date')} required /></label>

          <button className="btn btn-primary" type="submit" disabled={busy || !isSupabaseConfigured} style={{ width: '100%' }}>
            {busy ? 'অ্যাকাউন্ট তৈরি হচ্ছে…' : 'অ্যাকাউন্ট তৈরি করুন'}
          </button>
          {msg && <p className={`form-msg${msg.ok ? ' ok' : ''}`}>{msg.text}</p>}
          <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>জন্মতারিখ শুধু ১৮+ যাচাইয়ের জন্য; এটি প্রকাশ্যে দেখানো হবে না।</p>
          <p style={{ fontSize: 13, marginTop: 20 }}>
            আগে থেকেই অ্যাকাউন্ট আছে? <Link href="/login" style={{ color: 'var(--wine)', fontWeight: 700 }}>লগইন করুন</Link>
          </p>
        </form>
      </main>
    </>
  );
}
