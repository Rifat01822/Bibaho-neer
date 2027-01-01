'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck, BriefcaseBusiness, CalendarDays, Camera, Check, CheckCircle2, Clock3,
  GraduationCap, MapPin, Pencil, Phone, RotateCcw, ShieldCheck, Trash2, Upload, UserRound, X,
} from 'lucide-react';
import { getMyProfile, saveMyProfile, submitMyProfileForReview, errorText, type ProfileInput } from '@/lib/profiles';
import {
  getMyIdentityAssets, uploadIdentityAsset, removeIdentityAsset, listMyPhotos, type IdentityAsset, type IdentityAssetKind,
} from '@/lib/media';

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
  const [identity, setIdentity] = useState<IdentityAsset | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [preview, setPreview] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    Promise.all([getMyProfile(), getMyIdentityAssets().catch(() => null), listMyPhotos().catch(() => [])])
      .then(([{ profile, metadata }, assets, photos]) => {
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
        setIdentity(assets);
        setPhotoCount(photos.length);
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
      setPreview(true);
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
      setPreview(true);
      onSaved?.();
    } catch (err) {
      setMsg({ text: errorText(err), ok: false });
    } finally {
      setBusy(false);
    }
  }

  const completion = useMemo(() => {
    const checks = [
      form.display_name.trim(),
      form.gender,
      form.birth_date,
      form.district,
      form.division,
      form.education,
      form.profession,
      form.bio,
      form.partner_expectation,
      form.mobile,
      photoCount > 0,
      identity?.frontPath && identity.backPath && identity.selfiePath,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form, photoCount, identity]);

  async function refreshIdentity() {
    setIdentity(await getMyIdentityAssets());
  }

  async function uploadIdentity(file: File, kind: IdentityAssetKind) {
    setBusy(true);
    setMsg(null);
    try {
      await uploadIdentityAsset(file, kind);
      await refreshIdentity();
      setMsg({ text: 'নথি নিরাপদভাবে আপলোড হয়েছে।', ok: true });
    } catch (e) {
      setMsg({ text: errorText(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function removeIdentity(kind: IdentityAssetKind) {
    setBusy(true);
    try {
      await removeIdentityAsset(kind);
      await refreshIdentity();
      setMsg({ text: 'নথির ছবি মুছে ফেলা হয়েছে।', ok: true });
    } catch (e) {
      setMsg({ text: errorText(e), ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg({ text: 'এই ডিভাইসে ক্যামেরা সাপোর্ট নেই।', ok: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 0);
    } catch {
      setMsg({ text: 'ক্যামেরার অনুমতি দিন অথবা অন্য ছবি আপলোড করুন।', ok: false });
    }
  }

  function closeCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }

  async function captureSelfie() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    closeCamera();
    if (!blob) return;
    await uploadIdentity(new File([blob], `selfie-${Date.now()}.jpg`, { type: 'image/jpeg' }), 'selfie');
  }

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  if (loading) return <p className="muted">প্রোফাইল লোড হচ্ছে…</p>;

  const verStatus = identity?.status ?? null;
  const verLabel = verStatus === 'verified' ? 'Approved' : verStatus === 'rejected' ? 'Rejected' : verStatus === 'pending' ? 'Pending' : 'Not submitted';

  if (preview) {
    return (
      <div className="profile-preview-wrap">
        <div className="profile-preview-card card">
          <div className="profile-preview-cover">
            <div className="profile-preview-avatar">{form.display_name ? form.display_name[0] : 'বি'}</div>
            <span className={`verification-badge ${verStatus === 'verified' ? 'approved' : verStatus === 'rejected' ? 'rejected' : 'pending'}`}>
              {verStatus === 'verified' ? <BadgeCheck size={15} /> : verStatus === 'rejected' ? <X size={15} /> : <Clock3 size={15} />}
              {verLabel}
            </span>
          </div>
          <div className="profile-preview-content">
            <div className="profile-preview-title">
              <div>
                <h2>{form.display_name || 'আপনার নাম'} <BadgeCheck size={19} /></h2>
                <p>{form.birth_date ? `${new Date().getFullYear() - new Date(form.birth_date).getFullYear()} বছর` : 'বয়স যোগ করুন'} · {form.gender === 'male' ? 'পুরুষ' : 'মহিলা'}</p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreview(false)}><Pencil size={15} />সম্পাদনা</button>
            </div>
            <div className="profile-preview-grid">
              <span><CalendarDays size={16} /> জন্ম {form.birth_date || '—'}</span>
              <span><BriefcaseBusiness size={16} /> {form.profession || 'পেশা'}</span>
              <span><GraduationCap size={16} /> {form.education || 'শিক্ষা'}</span>
              <span><MapPin size={16} /> {form.district || 'জেলা'}, {form.division}</span>
            </div>
            {form.bio && <p className="profile-preview-bio">{form.bio}</p>}
            {form.partner_expectation && <div className="profile-preview-expectation"><b>জীবনসঙ্গীর কাছে প্রত্যাশা</b><p>{form.partner_expectation}</p></div>}
          </div>
        </div>
      </div>
    );
  }

  const identityCards: { kind: IdentityAssetKind; title: string; sub: string; url: string | null }[] = [
    { kind: 'front', title: 'NID সামনের ছবি', sub: 'সরাসরি নথি আপলোড', url: identity?.frontUrl ?? null },
    { kind: 'back', title: 'NID পেছনের ছবি', sub: 'সরাসরি নথি আপলোড', url: identity?.backUrl ?? null },
  ];

  return (
    <div className="premium-profile-page">
      <div className="profile-progress-card card">
        <div className="profile-progress-copy">
          <span>Profile completion</span>
          <b>{completion}% সম্পূর্ণ</b>
        </div>
        <div className="profile-progress-track"><span style={{ width: `${completion}%` }} /></div>
      </div>

      {status && (
        <div className={`profile-status-banner ${status}`}>
          {status === 'approved' ? <CheckCircle2 size={18} /> : <Clock3 size={18} />}
          <div><b>{STATUS_TEXT[status] ?? status}</b><span>Identity: {verLabel}</span></div>
        </div>
      )}

      <form onSubmit={submit} className="premium-profile-form">
        <section className="profile-form-section card">
          <div className="profile-section-heading"><span><UserRound size={18} /></span><div><h2>ব্যক্তিগত তথ্য</h2><p>আপনার সঠিক তথ্য দিন</p></div></div>
          <div className="form-grid">
            <label className="field-label">নাম<input className="field-input" value={form.display_name} onChange={set('display_name')} required /></label>
            <label className="field-label">লিঙ্গ
              <select className="field-input" value={form.gender} onChange={set('gender')}>
                <option value="female">মহিলা</option><option value="male">পুরুষ</option>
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
        </section>

        <section className="profile-form-section card identity-section">
          <div className="profile-section-heading"><span><ShieldCheck size={18} /></span><div><h2>পরিচয় যাচাই ও নিরাপত্তা</h2><p>নথি ও সেলফি শুধু অ্যাডমিন যাচাইয়ের জন্য</p></div></div>
          <div className="identity-private-note"><ShieldCheck size={16} /><b>Private encrypted area</b><span>পাবলিক প্রোফাইল বা অন্য সদস্য দেখতে পাবেন না</span></div>

          <div className="identity-upload-grid">
            {identityCards.map((item) => (
              <div className="identity-upload-card" key={item.kind}>
                {item.url ? (
                  <div className="identity-preview">
                    <img src={item.url} alt={item.title} />
                    <span className="identity-file-ok"><CheckCircle2 size={14} /> আপলোড হয়েছে</span>
                    <div className="identity-preview-actions">
                      <label><RotateCcw size={14} /> Replace<input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadIdentity(f, item.kind); e.currentTarget.value = ''; }} /></label>
                      <button type="button" onClick={() => void removeIdentity(item.kind)} disabled={busy}><Trash2 size={14} /> Remove</button>
                    </div>
                  </div>
                ) : (
                  <label className="identity-dropzone">
                    <span className="identity-icon"><Upload size={20} /></span>
                    <b>{item.title}</b>
                    <small>{item.sub}</small>
                    <span className="identity-upload-button">ছবি নির্বাচন করুন</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadIdentity(f, item.kind); e.currentTarget.value = ''; }} />
                  </label>
                )}
              </div>
            ))}

            <div className="identity-upload-card selfie-card">
              {identity?.selfieUrl ? (
                <div className="identity-preview selfie-preview">
                  <img src={identity.selfieUrl} alt="Camera selfie" />
                  <span className="identity-file-ok"><CheckCircle2 size={14} /> Selfie ready</span>
                  <div className="identity-preview-actions">
                    <button type="button" onClick={() => void openCamera()} disabled={busy}><Camera size={14} /> Replace</button>
                    <button type="button" onClick={() => void removeIdentity('selfie')} disabled={busy}><Trash2 size={14} /> Remove</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="identity-dropzone" onClick={() => void openCamera()} disabled={busy}>
                  <span className="identity-icon selfie-icon"><Camera size={22} /></span>
                  <b>Camera selfie</b>
                  <small>ডিভাইস ক্যামেরা চালু করুন</small>
                  <span className="identity-upload-button">সেলফি তুলুন</span>
                </button>
              )}
            </div>
          </div>

          <div className={`identity-status-row ${verStatus ?? 'none'}`}>
            {verStatus === 'verified' ? <CheckCircle2 size={18} /> : verStatus === 'rejected' ? <X size={18} /> : <Clock3 size={18} />}
            <b>Identity verification: {verLabel}</b>
          </div>
        </section>

        <button className="btn btn-primary save-profile-button" type="submit" disabled={busy}>
          {busy ? 'সংরক্ষণ হচ্ছে…' : <><Check size={18} />Save Profile</>}
        </button>
        {(status === 'draft' || status === 'rejected' || status === null) && (
          <button className="btn btn-outline submit-review-button" type="button" disabled={busy} onClick={() => void submitForReview()}>
            পর্যালোচনার জন্য জমা দিন
          </button>
        )}
      </form>

      {cameraOpen && (
        <div className="camera-modal" role="dialog" aria-modal="true" aria-label="ক্যামেরা সেলফি">
          <div className="camera-modal-card">
            <div className="camera-modal-head"><b>ক্যামেরা সেলফি</b><button type="button" onClick={closeCamera} aria-label="বন্ধ করুন"><X size={19} /></button></div>
            <video ref={videoRef} autoPlay playsInline muted />
            <div className="camera-modal-actions"><button type="button" className="btn btn-outline" onClick={closeCamera}>বাতিল</button><button type="button" className="btn btn-primary" onClick={() => void captureSelfie()}><Camera size={17} />Capture</button></div>
          </div>
        </div>
      )}

      {msg && <p className={`form-msg${msg.ok ? ' ok' : ''}`}>{msg.text}</p>}
    </div>
  );
}
