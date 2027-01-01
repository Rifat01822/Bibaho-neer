import { supabase } from '@/lib/supabase';
import { fetchMembersByIds, getCurrentUserId, errorText } from '@/lib/profiles';

function client() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  return supabase;
}

export type Convo = { id: string; partnerId: string; partnerName: string; last_message_at: string | null };
export type Message = { id: string; sender_id: string; body: string; created_at: string };

type MatchRef = { user_a: string; user_b: string } | { user_a: string; user_b: string }[] | null;
const partnerOf = (match: MatchRef, me: string): string | null => {
  const m = Array.isArray(match) ? match[0] : match;
  if (!m) return null;
  return m.user_a === me ? m.user_b : m.user_a;
};

export async function listConversations(): Promise<Convo[]> {
  const me = await getCurrentUserId();
  if (!me) return [];
  const { data, error } = await client()
    .from('conversations')
    .select('id,last_message_at,match:matches(user_a,user_b)')
    .order('last_message_at', { ascending: false, nullsFirst: false });
  if (error) throw error;
  const rows = (data ?? []).map((r: { id: string; last_message_at: string | null; match: MatchRef }) => ({
    id: r.id, last_message_at: r.last_message_at, partnerId: partnerOf(r.match, me) ?? '',
  }));
  const people = await fetchMembersByIds(rows.map((r) => r.partnerId).filter(Boolean));
  const names = new Map(people.map((p) => [p.id, p.name]));
  return rows.map((r) => ({ ...r, partnerName: names.get(r.partnerId) ?? 'সদস্য' }));
}

export async function getConversation(id: string): Promise<Convo | null> {
  const me = await getCurrentUserId();
  if (!me) return null;
  const { data, error } = await client().from('conversations').select('id,last_message_at,match:matches(user_a,user_b)').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const partnerId = partnerOf(data.match as MatchRef, me) ?? '';
  const [person] = await fetchMembersByIds([partnerId]);
  return { id: data.id, last_message_at: data.last_message_at, partnerId, partnerName: person?.name ?? 'সদস্য' };
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await client().from('messages').select('id,sender_id,body,created_at').eq('conversation_id', conversationId).order('created_at').limit(200);
  if (error) throw error;
  return data ?? [];
}

// Sending is free for matched members; RLS still enforces match membership and blocks.
export async function sendMessage(conversationId: string, body: string): Promise<Message> {
  const me = await getCurrentUserId();
  if (!me) throw new Error('লগইন প্রয়োজন');
  const text = body.trim();
  if (!text) throw new Error('বার্তা খালি রাখা যাবে না।');
  const { data, error } = await client().from('messages').insert({ conversation_id: conversationId, sender_id: me, body: text }).select('id,sender_id,body,created_at').single();
  if (error) {
    if (error.code === '42501') throw new Error('শুধু ম্যাচের সদস্যরা বার্তা পাঠাতে পারবেন; ব্লক করা থাকলে বার্তা যাবে না।');
    throw error;
  }
  return data;
}

export function subscribeMessages(conversationId: string, onInsert: (m: Message) => void): () => void {
  const sb = client();
  const channel = sb.channel(`messages:${conversationId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
      (payload) => onInsert(payload.new as Message))
    .subscribe();
  return () => { sb.removeChannel(channel); };
}

export async function hasActiveMembership(): Promise<boolean> {
  const me = await getCurrentUserId();
  if (!me) return false;
  const { data } = await client().from('subscriptions').select('id').eq('user_id', me).eq('active', true).gt('ends_at', new Date().toISOString()).limit(1);
  return (data?.length ?? 0) > 0;
}

export { errorText };
