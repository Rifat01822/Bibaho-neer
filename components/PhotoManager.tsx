'use client';
import { useEffect, useState } from 'react';
import { Trash2, Upload, ShieldCheck, FileCheck2 } from 'lucide-react';
import { listMyPhotos, uploadPhoto, deletePhoto, uploadIdDocument, myVerificationStatus, type Photo } from '@/lib/media';
import { errorText } from '@/lib/profiles';

const MOD_TEXT: Record<string, string> = { pending: 'যাচাইয়ের অপেক্ষায়', approved: 'অনুমোদিত', rejected: 'অনুমোদন হয়নি' };
const VER_TEXT: Record<string, string> = { pending: 'পর্যালোচনাধীন', verified: 'যাচাইকৃত', rejected: 'গ্রহণযোগ্য হয়নি' };

export default function PhotoManager() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [verStatus, setVerStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const refresh = () => Promise.all([listMyPhotos(), myVerificationStatus()])
    .then(([p, v]) => { setPhotos(p); setVerStatus(v); })
    .catch((e) => setMsg({ text: errorText(e), ok: false }));

  useEffect(() => { refresh(); }, []);

  async function run(task: () => Promise<void>, okText: string) {
    setBusy(true); setMsg(null);
    try { await task(); setMsg({ text: okText, ok: true }); await refresh(); }
    catch (e) { setMsg({ text: errorText(e), ok: false }); }
    finally { setBusy(false); }
  }

  return (
    <section className="card auth-card" style={{ maxWidth: 760, marginTop: 22 }}>
      <h2 style={{ fontSize: 22, color: 'var(--wine)', margin: '0 0 6px' }}>ছবি</h2>
      <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>সর্বোচ্চ ৫টি ছবি। প্রতিটি ছবি অনুমোদনের পরে প্রোফাইলে দেখা যাবে।</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))', gap: 12 }}>
        {photos.map((p) => (
          <div key={p.id} style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--line)', background: '#f6efe7', aspectRatio: '3/4' }}>
            {p.url && <img src={p.url} alt="আপনার ছবি" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
            <span className="pill" style={{ position: 'absolute', left: 6, bottom: 6, fontSize: 11 }}>{MOD_TEXT[p.moderation_status] ?? p.moderation_status}</span>
            <button className="icon-action" aria-label="ছবি মুছুন" onClick={() => run(() => deletePhoto(p.id, p.storage_path), 'ছবি মুছে ফেলা হয়েছে।')}
              style={{ position: 'absolute', right: 6, top: 6, width: 32, height: 32 }} disabled={busy}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {photos.length < 5 && (
          <label className="btn btn-outline" style={{ aspectRatio: '3/4', flexDirection: 'column', cursor: busy ? 'wait' : 'pointer' }}>
            <Upload size={20} />
            <span style={{ fontSize: 13 }}>ছবি যোগ করুন</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) run(() => uploadPhoto(f), 'ছবি যোগ হয়েছে। যাচাইয়ের পরে দেখা যাবে।'); e.currentTarget.value = ''; }} />
          </label>
        )}
      </div>

      <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '26px 0' }} />

      <h3 style={{ fontSize: 18, color: 'var(--wine)', display: 'flex', alignItems: 'center', gap: 8 }}><ShieldCheck size={18} /> পরিচয় যাচাই</h3>
      <p className="muted" style={{ fontSize: 14, margin: '6px 0 14px' }}>
        জাতীয় পরিচয়পত্র বা জন্ম নিবন্ধনের কপি দিন। এটি শুধু অ্যাডমিন দেখবেন, প্রকাশ্যে দেখানো হবে না।
        {verStatus && <> · অবস্থা: <b>{VER_TEXT[verStatus] ?? verStatus}</b></>}
      </p>
      <label className="btn btn-outline" style={{ cursor: busy ? 'wait' : 'pointer' }}>
        <FileCheck2 size={16} /> নথি আপলোড করুন
        <input type="file" accept="image/jpeg,image/png,application/pdf" hidden disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) run(() => uploadIdDocument(f), 'নথি জমা হয়েছে। পর্যালোচনার পরে জানানো হবে।'); e.currentTarget.value = ''; }} />
      </label>

      {msg && <p className={`form-msg${msg.ok ? ' ok' : ''}`}>{msg.text}</p>}
    </section>
  );
}
