'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';

type Message = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export default function ChatRoom() {
  const params = useParams<{ matchId: string }>();
  const matchId = params.matchId;
  const [userId, setUserId] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async (conversation: string) => {
    if (!supabase) return;
    const { data, error: messageError } = await supabase
      .from('messages')
      .select('id,sender_id,body,created_at')
      .eq('conversation_id', conversation)
      .order('created_at', { ascending: true })
      .limit(200);
    if (messageError) setError(messageError.message);
    else setMessages(data ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setError('Supabase configuration পাওয়া যায়নি।');
        setLoading(false);
        return;
      }
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        setError(authError?.message || 'বার্তা দেখতে লগইন করুন।');
        setLoading(false);
        return;
      }
      const { data: conversation, error: conversationError } = await supabase
        .from('conversations')
        .select('id')
        .eq('match_id', matchId)
        .maybeSingle();
      if (!active) return;
      if (conversationError || !conversation) {
        setError(conversationError?.message || 'এই ম্যাচের কথোপকথন পাওয়া যায়নি।');
        setLoading(false);
        return;
      }
      setUserId(auth.user.id);
      setConversationId(conversation.id);
      await loadMessages(conversation.id);
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [matchId, loadMessages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !conversationId || !userId || !body.trim()) return;
    setBusy(true);
    setError('');
    const { error: sendError } = await supabase.from('messages').insert({
      conversation_id: conversationId,
      sender_id: userId,
      body: body.trim(),
    });
    if (sendError) {
      setError(sendError.message.includes('row-level security')
        ? 'বার্তা পাঠাতে সক্রিয় সদস্যপদ প্রয়োজন। আগে পেমেন্ট/সদস্যপদ চালু করতে হবে।'
        : sendError.message);
    } else {
      setBody('');
      await loadMessages(conversationId);
    }
    setBusy(false);
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '30px 0 100px', maxWidth: 760, minHeight: '75vh' }}>
        <div className="card" style={{ padding: 24 }}>
          <div className="eyebrow">পারস্পরিক ম্যাচ</div>
          <h1 style={{ color: 'var(--wine)', fontSize: 30, margin: '6px 0' }}>কথোপকথন</h1>
          <p className="muted">নিরাপদ ও সম্মানজনকভাবে কথা বলুন। বার্তা পাঠাতে সক্রিয় সদস্যপদ প্রয়োজন।</p>
          <Link href="/matches" className="text-link">← ম্যাচে ফিরে যান</Link>
          {loading && <p className="muted">বার্তা লোড হচ্ছে…</p>}
          {error && <p role="alert" style={{ color: '#b42318', marginTop: 16 }}>{error}</p>}
          <div aria-live="polite" style={{ display: 'grid', gap: 10, margin: '20px 0' }}>
            {messages.map((message) => (
              <div key={message.id} className="card" style={{ padding: 12, justifySelf: message.sender_id === userId ? 'end' : 'start', maxWidth: '85%' }}>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{message.body}</p>
                <small className="muted">{new Date(message.created_at).toLocaleString('bn-BD')}</small>
              </div>
            ))}
            {!loading && messages.length === 0 && <p className="muted">এখনো কোনো বার্তা নেই।</p>}
          </div>
          <form onSubmit={sendMessage}>
            <label>
              বার্তা
              <textarea required maxLength={2000} rows={3} value={body} onChange={(event) => setBody(event.target.value)} style={{ ...fieldStyle, width: '100%', display: 'block' }} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || loading || !conversationId}>
              {busy ? 'পাঠানো হচ্ছে…' : 'বার্তা পাঠান'}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}

const fieldStyle = {
  padding: 12,
  border: '1px solid #e5d9d1',
  borderRadius: 10,
  margin: '7px 0 16px',
  background: '#faf8f6',
} as const;
