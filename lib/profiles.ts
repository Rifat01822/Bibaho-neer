import { supabase } from '@/lib/supabase';

export type Gender = 'male' | 'female';

export type MemberCard = {
  id: string;
  name: string;
  age: number;
  place: string;
  study: string;
  job: string;
  initials: string;
  about: string;
  photoId?: string | null;
};

export type ProfileInput = {
  display_name: string;
  gender: Gender;
  birth_date: string;
  division: string;
  district: string;
  upazila?: string;
  education?: string;
  profession?: string;
  bio?: string;
  partner_expectation?: string;
  mobile: string;
};

export type OwnProfile = ProfileInput & { status: string; verify_status: string };

function client() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  return supabase;
}

export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'অজানা ত্রুটি হয়েছে';
}

export function ageFrom(birth: string): number {
  const b = new Date(birth);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

export function initialsOf(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0] ?? '').slice(0, 2).join('').toUpperCase();
}

const PROFILE_COLUMNS =
  'user_id,display_name,gender,birth_date,division,district,upazila,education,profession,bio,partner_expectation,status,verify_status';

function toCard(row: Record<string, string | null>): MemberCard {
  const name = row.display_name ?? '';
  return {
    id: row.user_id ?? '',
    name,
    age: ageFrom(row.birth_date ?? ''),
    place: row.district ?? '',
    study: row.education ?? '',
    job: row.profession ?? '',
    initials: initialsOf(name),
    about: row.bio ?? '',
  };
}

export async function getCurrentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// Approved, visible profiles only. Blocked users are excluded by RLS.
// Adds each card's primary approved photo id. RLS only returns photos the viewer may see.
async function attachPhotos(cards: MemberCard[]): Promise<MemberCard[]> {
  if (cards.length === 0) return cards;
  const { data } = await client()
    .from('profile_photos').select('id,user_id,is_primary').in('user_id', cards.map((c) => c.id))
    .eq('moderation_status', 'approved').order('is_primary', { ascending: false });
  const firstPhoto = new Map<string, string>();
  for (const row of (data ?? []) as { id: string; user_id: string }[]) {
    if (!firstPhoto.has(row.user_id)) firstPhoto.set(row.user_id, row.id);
  }
  return cards.map((c) => ({ ...c, photoId: firstPhoto.get(c.id) ?? null }));
}

export async function searchMembers(district?: string): Promise<MemberCard[]> {
  let q = client().from('profiles').select(PROFILE_COLUMNS).eq('status', 'approved').eq('is_visible', true).limit(60);
  if (district) q = q.eq('district', district);
  const { data, error } = await q;
  if (error) throw error;
  return attachPhotos((data ?? []).map(toCard));
}

export async function fetchMembersByIds(ids: string[]): Promise<MemberCard[]> {
  if (ids.length === 0) return [];
  const { data, error } = await client().from('profiles').select(PROFILE_COLUMNS).in('user_id', ids);
  if (error) throw error;
  return attachPhotos((data ?? []).map(toCard));
}

export async function listSentInterestIds(): Promise<string[]> {
  const { data, error } = await client().from('interests').select('to_id');
  if (error) throw error;
  return (data ?? []).map((r: { to_id: string }) => r.to_id);
}

export async function sendInterest(toId: string): Promise<void> {
  const uid = await getCurrentUserId();
  if (!uid) throw new Error('লগইন প্রয়োজন');
  const { error } = await client().from('interests').insert({ from_id: uid, to_id: toId });
  if (error && error.code !== '23505') throw error; // 23505 = already sent
}

export async function cancelInterest(toId: string): Promise<void> {
  const uid = await getCurrentUserId();
  if (!uid) throw new Error('লগইন প্রয়োজন');
  const { error } = await client().from('interests').delete().eq('from_id', uid).eq('to_id', toId);
  if (error) throw error;
}

export async function listFavoriteIds(): Promise<string[]> {
  const { data, error } = await client().from('favorites').select('profile_id');
  if (error) throw error;
  return (data ?? []).map((r: { profile_id: string }) => r.profile_id);
}

export async function addFavorite(profileId: string): Promise<void> {
  const uid = await getCurrentUserId();
  if (!uid) throw new Error('লগইন প্রয়োজন');
  const { error } = await client().from('favorites').insert({ user_id: uid, profile_id: profileId });
  if (error && error.code !== '23505') throw error;
}

export async function removeFavorite(profileId: string): Promise<void> {
  const uid = await getCurrentUserId();
  if (!uid) throw new Error('লগইন প্রয়োজন');
  const { error } = await client().from('favorites').delete().eq('user_id', uid).eq('profile_id', profileId);
  if (error) throw error;
}

// Returns the member's own profile with its status, or null if they have not created one yet.
export async function getMyProfile(): Promise<{ profile: OwnProfile | null; metadata: Record<string, string> }> {
  const sb = client();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  const metadata = (user?.user_metadata ?? {}) as Record<string, string>;
  if (!user) return { profile: null, metadata };

  const { data, error } = await sb.from('profiles').select('*').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!data) return { profile: null, metadata };

  const { data: priv } = await sb.from('profile_private').select('mobile').eq('user_id', user.id).maybeSingle();
  return {
    metadata,
    profile: {
      display_name: data.display_name,
      gender: data.gender,
      birth_date: data.birth_date,
      division: data.division,
      district: data.district,
      upazila: data.upazila ?? '',
      education: data.education ?? '',
      profession: data.profession ?? '',
      bio: data.bio ?? '',
      partner_expectation: data.partner_expectation ?? '',
      mobile: priv?.mobile ?? '',
      status: data.status,
      verify_status: data.verify_status,
    },
  };
}

export async function saveMyProfile(input: ProfileInput): Promise<void> {
  const sb = client();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) throw new Error('লগইন প্রয়োজন');

  const { error: e1 } = await sb.from('profiles').upsert(
    {
      user_id: user.id,
      display_name: input.display_name,
      gender: input.gender,
      birth_date: input.birth_date,
      division: input.division,
      district: input.district,
      upazila: input.upazila || null,
      education: input.education || null,
      profession: input.profession || null,
      bio: input.bio || null,
      partner_expectation: input.partner_expectation || null,
    },
    { onConflict: 'user_id' },
  );
  if (e1) throw e1;

  const { error: e2 } = await sb.from('profile_private').upsert({ user_id: user.id, mobile: input.mobile }, { onConflict: 'user_id' });
  if (e2) throw e2;
}

export async function submitMyProfileForReview(): Promise<void> {
  const sb = client();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) throw new Error('লগইন প্রয়োজন');
  const { error } = await sb
    .from('profiles')
    .update({ status: 'pending' })
    .eq('user_id', user.id)
    .in('status', ['draft', 'rejected']);
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (supabase) await supabase.auth.signOut();
}
