'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { getMyProfile, saveMyProfile, submitMyProfileForReview, errorText, type ProfileInput } from '@/lib/profiles';

const DIVISIONS = ['ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'সিলেট', 'রংপুর', 'ময়মনসিংহ'];
const EDUCATION = ['এসএসসি', 'এইচএসসি', 'স্নাতক', 'স্নাতকোত্তর', 'অন্যান্য'];

const empty: ProfileInput = {
  display_name: '', gender: 'female', birth_date: '', division: 'ঢাকা', district: '',
  upazila: '', education: 'স্নাতক', profession: '', bio: '', partner_expectation: '', mobile: '',
};

const STATUS_TEXT: Record<string, string> = {
  draft: 'খসড়া — সংরক্ষিত, এখনো জমা হয়নি',
  pending: 'পর্যালোচনার অপেক্ষায়',
  approved: 'অনুমোদিত — প্রোফাইল দেখা যাচ্ছে',
  rejected: 'অনুমোদন হয়নি — তথ্য আপডেট করে আবার দেখুন',
  suspended: 'স্থগিত — সহায়তার জন্য যোগাযোগ করুন',
};

export default function ProfileEditor({ onSaved }: { onSaved?: () => void }) {
  const [form, setForm] = useState<ProfileInput>(empty);
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    getMyProfile()
      .then(({ profile, metadata }) => {
        if (profile) {
          setForm(profile);
          setStatus(profile.status);
        } else {
          // Prefill from what was entered at registration
          setForm((f) => ({
            ...f,
            display_name: metadata.display_name ?? '',
            gender: (metadata.gender as ProfileInput['gender']) ?? f.gender,
            birth_date: metadata.birth_date ?? '',
          }));
        }
      })
      .catch((e) => setMsg({ text: errorText(e), ok: false }))
      .finally(() => setLoading(false));
  }, []);

  const set = (k: keyof ProfileInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate(): string | null {
    if (form.display_name.trim().length < 2) return 'নাম কমপক্ষে ২ অক্ষরের হতে হবে।';
    if (!form.birth_date) return 'জন্মতারিখ দিন।';
    const b = new Date(form.birth_date);
    const eighteen = new Date(); eighteen.setFullYear(eighteen.getFullYear() - 18);
    if (b > eighteen) return 'শুধু ১৮ বছর বা তার বেশি বয়সীরা প্রোফাইল তৈরি করতে পারবেন।';
    if (!form.district.trim()) return 'জেলা লিখুন।';
    if (!/^01[0-9]{9}$/.test(form.mobile)) return 'মোবাইল নম্বর ১১ সংখ্যার হতে হবে (যেমন 01XXXXXXXXX)।';
    return null;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) { setMsg({ text: problem, ok: false }); return; }
    setBusy(true); setMsg(null);
    try {
      await saveMyProfile(form);
      setStatus(status ?? 'draft');
      setMsg({ text: 'প্রোফাইল সংরক্ষিত হয়েছে।', ok: true });
      onSaved?.();
    } catch (err) {
      setMsg({ text: errorText(err), ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function submitForReview() {
    const problem = validate();
    if (problem) { setMsg({ text: problem, ok: false }); return; }
    setBusy(true); setMsg(null);
    try {
      await saveMyProfile(form);
      await submitMyProfileForReview();
      setStatus('pending');
      setMsg({ text: 'প্রোফাইল পর্যালোচনার জন্য জমা হয়েছে।', ok: true });
      onSaved?.();
    } catch (err) {
      setMsg({ text: errorText(err), ok: false });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted">প্রোফাইল লোড হচ্ছে…</p>;

  return (
    <form onSubmit={submit} className="card auth-card" style={{ maxWidth: 760 }}>
      {status && (
        <p className="pill" style={{ marginBottom: 16 }}>
          {status === 'approved' ? <CheckCircle2 size={14} /> : <Clock size={14} />} {STATUS_TEXT[status] ?? status}
        </p>
      )}
      <div className="form-grid">
        <label className="field-label">নাম<input className="field-input" value={form.display_name} onChange={set('display_name')} required /></label>
        <label className="field-label">লিঙ্গ
          <select className="field-input" value={form.gender} onChange={set('gender')}>
            <option value="female">মহিলা</option>
            <option value="male">পুরুষ</option>
          </select>
        </label>
        <label className="field-label">জন্মতারিখ<input className="field-input" type="date" value={form.birth_date} onChange={set('birth_date')} required /></label>
        <label className="field-label">মোবাইল (শুধু আপনার জন্য)<input className="field-input" inputMode="numeric" placeholder="01XXXXXXXXX" value={form.mobile} onChange={set('mobile')} required /></label>
        <label className="field-label">বিভাগ
          <select className="field-input" value={form.division} onChange={set('division')}>
            {DIVISIONS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="field-label">জেলা<input className="field-input" value={form.district} onChange={set('district')} required /></label>
        <label className="field-label">শিক্ষা
          <select className="field-input" value={form.education} onChange={set('education')}>
            {EDUCATION.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <label className="field-label">পেশা<input className="field-input" value={form.profession} onChange={set('profession')} /></label>
      </div>
      <label className="field-label">নিজের সম্পর্কে<textarea className="field-input" maxLength={600} value={form.bio} onChange={set('bio')} /></label>
      <label className="field-label">জীবনসঙ্গীর কাছে প্রত্যাশা<textarea className="field-input" maxLength={600} value={form.partner_expectation} onChange={set('partner_expectation')} /></label>

      <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: '100%' }}>
        {busy ? 'সংরক্ষণ হচ্ছে…' : 'প্রোফাইল সংরক্ষণ করুন'}
      </button>
      {(status === 'draft' || status === 'rejected' || status === null) && (
        <button className="btn btn-outline" type="button" disabled={busy} onClick={() => void submitForReview()} style={{ width: '100%', marginTop: 10 }}>
          পর্যালোচনার জন্য জমা দিন
        </button>
      )}
      {msg && <p className={`form-msg${msg.ok ? ' ok' : ''}`}>{msg.text}</p>}
      <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
        মোবাইল নম্বর ও জন্মতারিখ প্রকাশ্যে দেখানো হবে না। প্রোফাইল অনুমোদনের পরেই অন্য সদস্যরা দেখতে পারবেন।
      </p>
    </form>
  );
}
