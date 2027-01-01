'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X, HeartHandshake, MapPin } from 'lucide-react';
import { listIncomingRequests, listMatches, acceptRequest, declineRequest } from '@/lib/matches';
import { errorText, type MemberCard } from '@/lib/profiles';
import MemberPhoto from '@/components/MemberPhoto';

export default function MatchesPanel() {
  const [incoming, setIncoming] = useState<MemberCard[]>([]);
  const [matches, setMatches] = useState<MemberCard[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = () => Promise.all([listIncomingRequests(), listMatches()])
    .then(([i, m]) => { setIncoming(i); setMatches(m); })
    .catch((e) => setMsg(errorText(e)));

  useEffect(() => { refresh(); }, []);

  async function act(id: string, fn: (id: string) => Promise<void>, ok: string) {
    setBusy(id); setMsg('');
    try { await fn(id); setMsg(ok); await refresh(); }
    catch (e) { setMsg(errorText(e)); }
    finally { setBusy(null); }
  }

  const Card = ({ p, children }: { p: MemberCard; children?: React.ReactNode }) => (
    <article className="card person-card">
      <div className="person-art"><MemberPhoto photoId={p.photoId} initials={p.initials} /></div>
      <div className="person-content">
        <h3>{p.name}</h3>
        <p className="person-meta">{p.age} বছর <i>•</i> <MapPin size={14} />{p.place}</p>
        <p className="person-about">{p.about}</p>
        {children}
      </div>
    </article>
  );

  return (
    <>
      <div className="portal-section-head"><h2>নতুন আগ্রহ ({incoming.length})</h2></div>
      {incoming.length === 0 ? <p className="muted" style={{ marginBottom: 24 }}>এখন কোনো নতুন আগ্রহ নেই।</p> : (
        <div className="portal-grid" style={{ marginBottom: 28 }}>
          {incoming.map((p) => (
            <Card key={p.id} p={p}>
              <div className="person-actions">
                <button className="btn btn-primary" disabled={busy === p.id} onClick={() => act(p.id, acceptRequest, 'ম্যাচ তৈরি হয়েছে।')}><Check size={15} /> গ্রহণ</button>
                <button className="btn btn-outline" disabled={busy === p.id} onClick={() => act(p.id, declineRequest, 'আগ্রহ প্রত্যাখ্যান করা হয়েছে।')}><X size={15} /> প্রত্যাখ্যান</button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="portal-section-head"><h2><HeartHandshake size={18} style={{ verticalAlign: '-3px' }} /> পারস্পরিক ম্যাচ ({matches.length})</h2></div>
      {matches.length === 0 ? <p className="muted">দুই পক্ষের আগ্রহ মিললে এখানে ম্যাচ দেখা যাবে।</p> : (
        <div className="portal-grid">
          {matches.map((p) => (
            <Card key={p.id} p={p}>
              <Link href="/messages" className="btn btn-outline btn-sm" style={{ marginTop: 10 }}>বার্তা পাঠান</Link>
            </Card>
          ))}
        </div>
      )}
      {msg && <p className="form-msg" style={{ marginTop: 18 }}>{msg}</p>}
      <p style={{ marginTop: 22, fontSize: 13, display: 'flex', gap: 18 }}><Link href="/messages" className="text-link">বার্তা দেখুন →</Link><Link href="/subscribe" className="text-link">সদস্যপদ দেখুন →</Link></p>
    </>
  );
}
