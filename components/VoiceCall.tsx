'use client';
import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, PhoneIncoming, Mic, Bell } from 'lucide-react';
import { VoiceCallSession, type CallState } from '@/lib/call';
import { errorText } from '@/lib/profiles';

export default function VoiceCall({ conversationId, allowed }: { conversationId: string; allowed: boolean }) {
  const [state, setState] = useState<CallState>('idle');
  const [note, setNote] = useState('');
  const [soundReady, setSoundReady] = useState(false);
  const sessionRef = useRef<VoiceCallSession | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const ringtoneContextRef = useRef<AudioContext | null>(null);
  const ringtoneTimerRef = useRef<number | null>(null);

  async function enableRingtone() {
    try {
      const context = ringtoneContextRef.current ?? new AudioContext();
      ringtoneContextRef.current = context;
      if (context.state !== 'running') await context.resume();
      setSoundReady(context.state === 'running');
      if (context.state !== 'running') setNote('রিংটোন চালু করতে ফোনের sound permission বা browser setting দেখুন।');
    } catch {
      setNote('এই browser-এ রিংটোন চালু করা যায়নি।');
    }
  }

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

  useEffect(() => {
    const context = ringtoneContextRef.current;
    if (!soundReady || context?.state !== 'running' || (state !== 'calling' && state !== 'incoming')) return;

    const playBurst = () => {
      const startAt = context.currentTime;
      for (const offset of [0, 0.48]) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = state === 'incoming' ? 660 : 480;
        gain.gain.setValueAtTime(0.001, startAt + offset);
        gain.gain.exponentialRampToValueAtTime(0.12, startAt + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + offset + 0.32);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(startAt + offset);
        oscillator.stop(startAt + offset + 0.34);
      }
    };

    playBurst();
    ringtoneTimerRef.current = window.setInterval(playBurst, 2600);
    return () => {
      if (ringtoneTimerRef.current !== null) {
        window.clearInterval(ringtoneTimerRef.current);
        ringtoneTimerRef.current = null;
      }
    };
  }, [soundReady, state]);

  useEffect(() => () => {
    if (ringtoneTimerRef.current !== null) window.clearInterval(ringtoneTimerRef.current);
    void ringtoneContextRef.current?.close();
  }, []);

  const box: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '0 0 14px' };

  return (
    <div className="card" style={{ padding: 14, marginBottom: 14 }}>
      <div style={box}>
        {state === 'idle' && (
          <button className="btn btn-primary btn-sm" disabled={!allowed} onClick={() => { void enableRingtone(); sessionRef.current?.invite(); }}>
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
        {!soundReady && (
          <button className="btn btn-outline btn-sm" type="button" onClick={() => void enableRingtone()}>
            <Bell size={15} /> রিংটোন চালু করুন
          </button>
        )}
        {soundReady && <span className="pill"><Bell size={14} /> রিংটোন চালু</span>}
      </div>
      {note && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{note}</p>}
      <audio ref={audioRef} autoPlay playsInline />
    </div>
  );
}
