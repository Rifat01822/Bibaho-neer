'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import { listConversations, type Convo } from '@/lib/chat';
import { errorText } from '@/lib/profiles';

export default function MessagesPage() {
  const [convos, setConvos] = useState<Convo[] | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    listConversations()
      .then(setConvos)
      .catch((e) => setMsg(errorText(e)));
  }, []);

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '40px 0 100px', maxWidth: 760 }}>
        <p className="eyebrow">বার্তা</p>
        <h1 style={{ color: 'var(--wine)', fontSize: 34, margin: '6px 0 22px' }}>আপনার কথোপকথন</h1>
        {msg && <p className="form-msg">{msg}</p>}
        {convos === null ? <p className="muted">লোড হচ্ছে…</p> : convos.length === 0 ? (
          <p className="muted">এখনো কোনো ম্যাচ নেই। দুই পক্ষের আগ্রহ মিললে এখানে কথোপকথন দেখা যাবে।</p>
        ) : (
          <div className="chat-list">
            {convos.map((c) => (
              <Link key={c.id} href={`/messages/${c.id}`} className="card chat-row">
                <b style={{ color: 'var(--wine)' }}>{c.partnerName}</b>
                <span className="muted" style={{ fontSize: 13 }}>{c.last_message_at ? new Date(c.last_message_at).toLocaleDateString('bn-BD') : 'নতুন'}</span>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
