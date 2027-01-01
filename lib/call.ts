'use client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type CallState = 'idle' | 'calling' | 'incoming' | 'connecting' | 'in-call';

type Signal =
  | { kind: 'invite' }
  | { kind: 'accept' }
  | { kind: 'decline' }
  | { kind: 'end' }
  | { kind: 'offer'; sdp: string }
  | { kind: 'answer'; sdp: string }
  | { kind: 'ice'; candidate: RTCIceCandidateInit };

// Public STUN server only. Some mobile or restricted networks need a TURN relay, which is not included.
const RTC_CONFIG: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const RING_TIMEOUT_MS = 40_000;

// One-to-one audio call between the two members of a match. Signalling goes over a private realtime channel.
export class VoiceCallSession {
  private channel: RealtimeChannel | null = null;
  private pc: RTCPeerConnection | null = null;
  private stream: MediaStream | null = null;
  private pendingIce: RTCIceCandidateInit[] = [];
  private ringTimer: ReturnType<typeof setTimeout> | null = null;
  private state: CallState = 'idle';

  constructor(
    private conversationId: string,
    private onState: (state: CallState, message?: string) => void,
    private onRemoteStream: (stream: MediaStream) => void,
  ) {}

  async connect(): Promise<void> {
    if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
    const channel = supabase.channel(`call:${this.conversationId}`, { config: { private: true, broadcast: { self: false } } });
    channel.on('broadcast', { event: 'signal' }, ({ payload }) => { void this.handle(payload as Signal); });
    await new Promise<void>((resolve, reject) => {
      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') resolve();
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(err ?? new Error('কল সংযোগ করা যায়নি'));
      });
    });
    this.channel = channel;
  }

  async disconnect(): Promise<void> {
    this.finish();
    if (this.channel && supabase) await supabase.removeChannel(this.channel);
    this.channel = null;
  }

  invite(): void {
    if (this.state !== 'idle') return;
    this.setState('calling');
    this.send({ kind: 'invite' });
    this.ringTimer = setTimeout(() => {
      if (this.state === 'calling') { this.send({ kind: 'end' }); this.finish('কেউ উত্তর দেননি।'); }
    }, RING_TIMEOUT_MS);
  }

  // Callee side: prepare the microphone first, then tell the caller to send an offer.
  async accept(): Promise<void> {
    if (this.state !== 'incoming') return;
    try {
      await this.prepareMedia();
      this.send({ kind: 'accept' });
      this.setState('connecting');
    } catch (e) {
      this.send({ kind: 'decline' });
      this.finish(micError(e));
    }
  }

  decline(): void { this.send({ kind: 'decline' }); this.finish(); }
  hangup(): void { this.send({ kind: 'end' }); this.finish(); }

  private async handle(s: Signal): Promise<void> {
    try {
      switch (s.kind) {
        case 'invite':
          if (this.state === 'idle') this.setState('incoming');
          else this.send({ kind: 'decline' }); // busy
          return;

        case 'accept':
          if (this.state !== 'calling') return;
          this.clearRing();
          await this.prepareMedia();
          this.setState('connecting');
          {
            const offer = await this.pc!.createOffer();
            await this.pc!.setLocalDescription(offer);
            this.send({ kind: 'offer', sdp: offer.sdp ?? '' });
          }
          return;

        case 'offer':
          if (this.state !== 'connecting' || !this.pc) return;
          await this.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp });
          await this.flushIce();
          {
            const answer = await this.pc.createAnswer();
            await this.pc.setLocalDescription(answer);
            this.send({ kind: 'answer', sdp: answer.sdp ?? '' });
          }
          return;

        case 'answer':
          if (!this.pc) return;
          await this.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp });
          await this.flushIce();
          return;

        case 'ice':
          if (!this.pc) return;
          if (this.pc.remoteDescription) await this.pc.addIceCandidate(s.candidate);
          else this.pendingIce.push(s.candidate);
          return;

        case 'decline':
          if (this.state === 'calling') this.finish('কল প্রত্যাখ্যান করা হয়েছে।');
          return;

        case 'end':
          this.finish('কল শেষ হয়েছে।');
          return;
      }
    } catch {
      this.finish('সংযোগে সমস্যা হয়েছে। এই নেটওয়ার্কে কল সম্ভব নাও হতে পারে।');
    }
  }

  private async prepareMedia(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    this.stream.getTracks().forEach((t) => pc.addTrack(t, this.stream as MediaStream));
    pc.onicecandidate = (e) => { if (e.candidate) this.send({ kind: 'ice', candidate: e.candidate.toJSON() }); };
    pc.ontrack = (e) => this.onRemoteStream(e.streams[0]);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') this.setState('in-call');
      if (pc.connectionState === 'failed') { this.send({ kind: 'end' }); this.finish('সংযোগ হয়নি। এই নেটওয়ার্কে কল সম্ভব নাও হতে পারে।'); }
    };
  }

  private async flushIce(): Promise<void> {
    for (const c of this.pendingIce) await this.pc?.addIceCandidate(c);
    this.pendingIce = [];
  }

  private send(signal: Signal): void {
    void this.channel?.send({ type: 'broadcast', event: 'signal', payload: signal });
  }

  private clearRing(): void {
    if (this.ringTimer) { clearTimeout(this.ringTimer); this.ringTimer = null; }
  }

  private finish(message?: string): void {
    this.clearRing();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.pc?.close();
    this.pc = null;
    this.pendingIce = [];
    this.setState('idle', message);
  }

  private setState(state: CallState, message?: string): void {
    this.state = state;
    this.onState(state, message);
  }
}

function micError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError') return 'মাইক্রোফোনের অনুমতি দিন, তারপর আবার চেষ্টা করুন।';
  if (name === 'NotFoundError') return 'মাইক্রোফোন পাওয়া যায়নি।';
  return 'মাইক্রোফোন চালু করা যায়নি।';
}
