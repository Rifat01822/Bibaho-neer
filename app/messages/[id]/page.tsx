'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SendHorizontal, Smile } from 'lucide-react';
import Header from '@/components/Header';
import VoiceCall from '@/components/VoiceCall';
import { getConversation, listMessages, sendMessage, subscribeMessages, type Convo, type Message } from '@/lib/chat';
import { getCurrentUserId, errorText } from '@/lib/profiles';

export default function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  const [convo, setConvo] = useState<Convo | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const emojis = ['😀', '😊', '😍', '🥰', '😘', '❤️', '💙', '💐', '🌸', '✨', '🤍', '👍', '🙏', '😂', '😉', '🌹'];

  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const [c, uid, list] = await Promise.all([getConversation(id), getCurrentUserId(), listMessages(id)]);
        setConvo(c); setMe(uid); setMessages(list);
        unsub = subscribeMessages(id, (m) => setMessages((old) => (old.some((x) => x.id === m.id) ? old : [...old, m])));
      } catch (e) { setMsg(errorText(e)); }
    })();
    return () => { unsub?.(); };
  }, [id]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const m = await sendMessage(id, text);
      setMessages((old) => (old.some((x) => x.id === m.id) ? old : [...old, m]));
      setText('');
    } catch (err) { setMsg(errorText(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '30px 0 100px', maxWidth: 760 }}>
        <Link href="/messages" className="text-link">← সব কথোপকথন</Link>
        <h1 style={{ color: 'var(--wine)', fontSize: 28, margin: '10px 0 16px' }}>{convo?.partnerName ?? 'কথোপকথন'}</h1>
        {convo && <VoiceCall conversationId={id} allowed />}

        <div className="thread">
          {messages.length === 0 && <p className="muted" style={{ margin: 'auto', textAlign: 'center' }}>প্রথম বার্তা পাঠিয়ে শুরু করুন।</p>}
          {messages.map((m) => (
            <div key={m.id} className={`bubble ${m.sender_id === me ? 'me' : 'them'}`}>
              {m.body}
              <small>{new Date(m.created_at).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}</small>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <form onSubmit={send} className="compose">
          <div className="compose-input-wrap">
            <input className="field-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="বার্তা লিখুন…" disabled={busy} />
            <button className="emoji-toggle" type="button" aria-label="ইমোজি বাছুন" aria-expanded={emojiOpen} onClick={() => setEmojiOpen((open) => !open)} disabled={busy}>
              <Smile size={20} />
            </button>
            {emojiOpen && (
              <div className="emoji-picker" role="group" aria-label="ইমোজি">
                {emojis.map((emoji) => (
                  <button key={emoji} type="button" aria-label={`${emoji} যোগ করুন`} onClick={() => { setText((current) => `${current}${emoji}`); setEmojiOpen(false); }}>
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="messenger-send" type="submit" disabled={busy || !text.trim()} aria-label="বার্তা পাঠান">
            <SendHorizontal size={20} />
          </button>
        </form>
        {msg && <p className="form-msg" style={{ marginTop: 14 }}>{msg}</p>}
      </main>
    </>
  );
}
