'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { isAdmin, listPendingProfiles, setProfileStatus, listPendingVerifications, decideVerification, listPendingPhotos, decidePhoto, type PendingProfile, type PendingVerification, type PendingPhoto } from '@/lib/admin';
import { errorText } from '@/lib/profiles';

export default function AdminPanel() {
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [profiles, setProfiles] = useState<PendingProfile[]>([]);
  const [verifications, setVerifications] = useState<PendingVerification[]>([]);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const [p, v, ph] = await Promise.all([listPendingProfiles(), listPendingVerifications(), listPendingPhotos()]);
    setProfiles(p); setVerifications(v); setPhotos(ph);
  };

  useEffect(() => {
    isAdmin()
      .then(async (ok) => { if (!ok) { setState('denied'); return; } setState('ok'); await refresh(); })
      .catch((e) => { setMsg(errorText(e)); setState('denied'); });
  }, []);

  async function act(task: () => Promise<void>, ok: string) {
    setBusy(true); setMsg('');
    try { await task(); setMsg(ok); await refresh(); }
    catch (e) { setMsg(errorText(e)); }
    finally { setBusy(false); }
  }

  if (state === 'loading') return <p className="muted">যাচাই হচ্ছে…</p>;
  if (state === 'denied') return (
    <div className="card auth-card" style={{ maxWidth: 560 }}>
      <h2 style={{ color: 'var(--wine)' }}>প্রবেশাধিকার নেই</h2>
      <p className="muted">এই পাতা শুধু অনুমোদিত অ্যাডমিনদের জন্য।</p>
      <Link href="/login" className="btn btn-outline" style={{ marginTop: 14 }}>লগইন</Link>
    </div>
  );

  const Row = ({ children }: { children: React.ReactNode }) => (
    <div className="card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>{children}</div>
  );

  return (
    <div style={{ display: 'grid', gap: 28 }}>
      {msg && <p className="form-msg">{msg}</p>}

      <section>
        <h2 style={{ color: 'var(--wine)', fontSize: 22 }}>প্রোফাইল অনুমোদন ({profiles.length})</h2>
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          {profiles.length === 0 && <p className="muted">কোনো অপেক্ষমাণ প্রোফাইল নেই।</p>}
          {profiles.map((p) => (
            <Row key={p.user_id}>
              <div>
                <b>{p.display_name}</b>
                <div className="muted" style={{ fontSize: 13 }}>{p.district}, {p.division} · জন্ম {p.birth_date} · {p.education ?? '—'} · {p.profession ?? '—'}</div>
                {p.bio && <div className="muted" style={{ fontSize: 13 }}>{p.bio}</div>}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => setProfileStatus(p.user_id, 'approved'), 'প্রোফাইল অনুমোদিত হয়েছে।')}>অনুমোদন</button>
                <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(() => setProfileStatus(p.user_id, 'rejected'), 'প্রোফাইল প্রত্যাখ্যাত হয়েছে।')}>প্রত্যাখ্যান</button>
              </div>
            </Row>
          ))}
        </div>
      </section>

      <section>
        <h2 style={{ color: 'var(--wine)', fontSize: 22 }}>পরিচয় যাচাই ({verifications.length})</h2>
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          {verifications.length === 0 && <p className="muted">কোনো অপেক্ষমাণ নথি নেই।</p>}
          {verifications.map((v) => (
            <Row key={v.id}>
              <div style={{ flex: '1 1 420px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(100px,1fr))', gap: 8 }}>
                  {[
                    ['NID সামনের ছবি', v.url],
                    ['NID পেছনের ছবি', v.backUrl],
                    ['ক্যামেরা সেলফি', v.selfieUrl],
                  ].map(([label, url]) => (
                    <div key={String(label)}>
                      {url ? <a href={String(url)} target="_blank" rel="noreferrer"><img src={String(url)} alt={String(label)} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} /></a> : <div style={{ height: 140, borderRadius: 10, border: '1px dashed var(--line)', display: 'grid', placeItems: 'center', color: 'var(--muted)', fontSize: 12 }}>ছবি নেই</div>}
                      <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>{String(label)}</div>
                    </div>
                  ))}
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>{new Date(v.created_at).toLocaleString('bn-BD')}</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => decideVerification(v.id, v.user_id, true), 'যাচাই সম্পন্ন হয়েছে।')}>যাচাইকৃত</button>
                <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(() => decideVerification(v.id, v.user_id, false), 'নথি প্রত্যাখ্যাত হয়েছে।')}>প্রত্যাখ্যান</button>
              </div>
            </Row>
          ))}
        </div>
      </section>

      <section>
        <h2 style={{ color: 'var(--wine)', fontSize: 22 }}>ছবি মডারেশন ({photos.length})</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 12, marginTop: 12 }}>
          {photos.length === 0 && <p className="muted">কোনো অপেক্ষমাণ ছবি নেই।</p>}
          {photos.map((ph) => (
            <div key={ph.id} className="card" style={{ padding: 10 }}>
              {ph.url && <img src={ph.url} alt="মডারেশনের ছবি" style={{ width: '100%', borderRadius: 12, aspectRatio: '3/4', objectFit: 'cover' }} />}
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => decidePhoto(ph.id, true), 'ছবি অনুমোদিত।')}>ঠিক আছে</button>
                <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(() => decidePhoto(ph.id, false), 'ছবি প্রত্যাখ্যাত।')}>বাতিল</button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
