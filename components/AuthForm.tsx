'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

type AuthFormProps = { mode: 'login' | 'register' };

const field = {
  display: 'block',
  width: '100%',
  padding: 13,
  border: '1px solid #e5d9d1',
  borderRadius: 10,
  margin: '8px 0 18px',
  background: '#faf8f6',
} as const;

function isAdult(birthDate: string) {
  const date = new Date(`${birthDate}T00:00:00`);
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setFullYear(cutoff.getFullYear() - 18);
  return Number.isFinite(date.getTime()) && date <= cutoff;
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === 'register';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('');
  const [division, setDivision] = useState('');
  const [district, setDistrict] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function ensureProfile(user: User) {
    if (!supabase) return;
    const { data: existing, error: lookupError } = await supabase
      .from('profiles')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return;

    const metadata = user.user_metadata;
    const profile = {
      user_id: user.id,
      display_name: String(metadata.display_name ?? user.email?.split('@')[0] ?? 'সদস্য'),
      gender: metadata.gender,
      birth_date: metadata.birth_date,
      division: metadata.division,
      district: metadata.district,
    };
    const { error: insertError } = await supabase.from('profiles').insert(profile);
    if (insertError) throw insertError;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!supabase) {
      setError('Supabase কনফিগার করা নেই। সাইটের মালিককে Vercel Environment Variables যাচাই করতে বলুন।');
      return;
    }

    if (isRegister && !isAdult(birthDate)) {
      setError('রেজিস্ট্রেশনের জন্য আপনার বয়স কমপক্ষে ১৮ বছর হতে হবে।');
      return;
    }

    setBusy(true);
    try {
      if (isRegister) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: {
              display_name: displayName.trim(),
              birth_date: birthDate,
              gender,
              division: division.trim(),
              district: district.trim(),
            },
          },
        });

        if (signUpError) throw signUpError;

        if (data.session) {
          if (data.user) await ensureProfile(data.user);
          router.push('/profile');
          router.refresh();
        } else {
          setMessage('অ্যাকাউন্ট তৈরি হয়েছে। ইমেইলে Supabase-এর confirmation link দেখুন, তারপর লগইন করুন।');
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) throw signInError;
        if (data.user) await ensureProfile(data.user);
        router.push('/profile');
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'অনুরোধটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: isRegister ? '60px 0' : '70px 0', maxWidth: isRegister ? 600 : 540 }}>
        <div className="card" style={{ padding: 30 }}>
          <div className="eyebrow">{isRegister ? 'নতুন যাত্রার শুরু' : 'আপনাকে আবার স্বাগতম'}</div>
          <h1 style={{ color: 'var(--wine)', fontSize: 32 }}>
            {isRegister ? 'আপনার অ্যাকাউন্ট তৈরি করুন' : 'বিবাহ নীড়ে লগইন'}
          </h1>
          <p className="muted">
            {isRegister
              ? 'ইমেইল ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট তৈরি করুন। রেজিস্ট্রেশনের জন্য বয়স কমপক্ষে ১৮ বছর হতে হবে।'
              : 'আপনার নিবন্ধিত ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।'}
          </p>

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <label>
                  পূর্ণ নাম
                  <input
                    autoComplete="name"
                    required
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    minLength={2}
                    maxLength={60}
                    placeholder="আপনার নাম"
                    style={field}
                  />
                </label>
                <label>
                  জন্মতারিখ
                  <input
                    required
                    type="date"
                    value={birthDate}
                    onChange={(event) => setBirthDate(event.target.value)}
                    style={field}
                  />
                </label>
                <label>
                  লিঙ্গ
                  <select required value={gender} onChange={(event) => setGender(event.target.value)} style={field}>
                    <option value="">নির্বাচন করুন</option>
                    <option value="female">নারী</option>
                    <option value="male">পুরুষ</option>
                  </select>
                </label>
                <label>
                  বিভাগ
                  <input
                    required
                    value={division}
                    onChange={(event) => setDivision(event.target.value)}
                    maxLength={80}
                    placeholder="যেমন: ঢাকা"
                    style={field}
                  />
                </label>
                <label>
                  জেলা
                  <input
                    required
                    value={district}
                    onChange={(event) => setDistrict(event.target.value)}
                    maxLength={80}
                    placeholder="আপনার জেলা"
                    style={field}
                  />
                </label>
              </>
            )}
            <label>
              ইমেইল
              <input
                autoComplete="email"
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="আপনার ইমেইল"
                style={field}
              />
            </label>
            <label>
              পাসওয়ার্ড
              <input
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isRegister ? 'কমপক্ষে ৮ অক্ষর' : 'আপনার পাসওয়ার্ড'}
                style={field}
              />
            </label>

            {error && <p role="alert" style={{ color: '#b42318', marginBottom: 16 }}>{error}</p>}
            {message && <p role="status" style={{ color: '#287653', marginBottom: 16 }}>{message}</p>}
            <button type="submit" disabled={busy} className="btn btn-primary" style={{ width: '100%', opacity: busy ? 0.65 : 1 }}>
              {busy ? 'অপেক্ষা করুন…' : isRegister ? 'অ্যাকাউন্ট তৈরি করুন' : 'লগইন'}
            </button>
          </form>

          {!isRegister && (
            <>
              <div style={{ margin: '22px 0', display: 'flex', alignItems: 'center', gap: 12, color: '#9a8d8d', fontSize: 12 }}>
                <span style={{ height: 1, background: '#eee', flex: 1 }} />অথবা<span style={{ height: 1, background: '#eee', flex: 1 }} />
              </div>
              <Link href="/demo" className="btn btn-primary" style={{ width: '100%', background: 'var(--gold)', color: '#32101e' }}>
                ডেমো হিসেবে প্রবেশ করুন →
              </Link>
              <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
                ডেমোতে নমুনা তথ্য দেখানো হয়। কোনো বাস্তব সদস্য, ব্যক্তিগত তথ্য বা পেমেন্ট যুক্ত নেই।
              </p>
            </>
          )}

          {isRegister && (
            <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
              প্রোফাইলটি প্রথমে draft হিসেবে থাকবে; অনুমোদনের আগে অন্য সদস্যরা এটি দেখতে পারবেন না।
            </p>
          )}
          <p style={{ fontSize: 13, marginTop: 20 }}>
            {isRegister ? 'আগে থেকেই অ্যাকাউন্ট আছে? ' : 'নতুন সদস্য? '}
            <Link href={isRegister ? '/login' : '/register'} style={{ color: 'var(--wine)', fontWeight: 700 }}>
              {isRegister ? 'লগইন করুন' : 'প্রোফাইল তৈরি করুন'}
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
