'use client';
import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, PhoneIncoming, Mic } from 'lucide-react';
import { VoiceCallSession, type CallState } from '@/lib/call';
import { errorText } from '@/lib/profiles';

export default function VoiceCall({ conversationId, allowed }: { conversationId: string; allowed: boolean }) {
  const [state, setState] = useState<CallState>('idle');
  const [note, setNote] = useState('');
  const sessionRef = useRef<VoiceCallSession | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const session = new VoiceCallSession(
      conversationId,
      (s, message) => { setState(s); setNote(message ?? ''); },
      (stream) => {
        if (audioRef.current) { audioRef.current.srcObject = stream; void audioRef.current.play().catch(() => {}); }
      },
    );
    sessionRef.current = session;
    session.connect().catch((e) => setNote(errorText(e)));
    return () => { void session.disconnect(); sessionRef.current = null; };
  }, [conversationId]);

  const box: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '0 0 14px' };

  return (
    <div className="card" style={{ padding: 14, marginBottom: 14 }}>
      <div style={box}>
        {state === 'idle' && (
          <button className="btn btn-primary btn-sm" disabled={!allowed} onClick={() => sessionRef.current?.invite()}>
            <Phone size={15} /> অডিও কল
          </button>
        )}
        {state === 'calling' && (<><span className="pill">কল করা হচ্ছে…</span><button className="btn btn-outline btn-sm" onClick={() => sessionRef.current?.hangup()}><PhoneOff size={15} /> বাতিল</button></>)}
        {state === 'incoming' && (<>
          <span className="pill"><PhoneIncoming size={14} /> ইনকামিং কল</span>
          <button className="btn btn-primary btn-sm" onClick={() => sessionRef.current?.accept()}><Phone size={15} /> ধরুন</button>
          <button className="btn btn-outline btn-sm" onClick={() => sessionRef.current?.decline()}><PhoneOff size={15} /> প্রত্যাখ্যান</button>
        </>)}
        {state === 'connecting' && (<><span className="pill">সংযুক্ত হচ্ছে…</span><button className="btn btn-outline btn-sm" onClick={() => sessionRef.current?.hangup()}><PhoneOff size={15} /> শেষ করুন</button></>)}
        {state === 'in-call' && (<><span className="pill"><Mic size={14} /> কথা বলা চলছে</span><button className="btn btn-outline btn-sm" onClick={() => sessionRef.current?.hangup()}><PhoneOff size={15} /> শেষ করুন</button></>)}
        {!allowed && state === 'idle' && <span className="muted" style={{ fontSize: 13 }}>কল করতে সক্রিয় সদস্যপদ প্রয়োজন।</span>}
      </div>
      {note && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{note}</p>}
      <audio ref={audioRef} autoPlay playsInline />
    </div>
  );
}
