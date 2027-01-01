import { supabase } from '@/lib/supabase';
import { fetchMembersByIds, getCurrentUserId, sendInterest, type MemberCard } from '@/lib/profiles';

function client() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  return supabase;
}

// People who sent you an interest that you have not answered yet.
export async function listIncomingRequests(): Promise<MemberCard[]> {
  const me = await getCurrentUserId();
  if (!me) return [];
  const { data, error } = await client().from('interests').select('from_id').eq('to_id', me).eq('status', 'pending');
  if (error) throw error;
  return fetchMembersByIds((data ?? []).map((r: { from_id: string }) => r.from_id));
}

// Mutual matches (both sides expressed interest).
export async function listMatches(): Promise<MemberCard[]> {
  const me = await getCurrentUserId();
  if (!me) return [];
  const { data, error } = await client().from('matches').select('user_a,user_b');
  if (error) throw error;
  const partners = (data ?? []).map((m: { user_a: string; user_b: string }) => (m.user_a === me ? m.user_b : m.user_a));
  return fetchMembersByIds(partners);
}

// Accepting means sending your own interest back. The database trigger then creates the match.
export async function acceptRequest(fromId: string): Promise<void> {
  await sendInterest(fromId);
}

export async function declineRequest(fromId: string): Promise<void> {
  const me = await getCurrentUserId();
  if (!me) throw new Error('লগইন প্রয়োজন');
  const { error } = await client().from('interests').update({ status: 'declined' }).eq('from_id', fromId).eq('to_id', me);
  if (error) throw error;
}
