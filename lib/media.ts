import { supabase } from '@/lib/supabase';
import { errorText } from '@/lib/profiles';

const MAX_PHOTOS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ID_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

function client() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  return supabase;
}

async function uid(): Promise<string> {
  const { data } = await client().auth.getUser();
  if (!data.user) throw new Error('লগইন প্রয়োজন');
  return data.user.id;
}

function safeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
}

export type Photo = { id: string; storage_path: string; moderation_status: string; is_primary: boolean; url: string | null };

export async function listMyPhotos(): Promise<Photo[]> {
  const sb = client();
  const { data, error } = await sb.from('profile_photos').select('id,storage_path,moderation_status,is_primary').order('created_at');
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: Omit<Photo, 'url'>) => {
    const { data: signed } = await sb.storage.from('profile-photos').createSignedUrl(row.storage_path, 3600);
    return { ...row, url: signed?.signedUrl ?? null };
  }));
}

export async function uploadPhoto(file: File): Promise<void> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('শুধু JPG, PNG বা WebP ছবি দিন।');
  if (file.size > MAX_BYTES) throw new Error('ছবির আকার ৫ MB-এর বেশি হতে পারবে না।');
  const sb = client();
  const owner = await uid();
  const { count } = await sb.from('profile_photos').select('id', { count: 'exact', head: true });
  if ((count ?? 0) >= MAX_PHOTOS) throw new Error(`সর্বোচ্চ ${MAX_PHOTOS}টি ছবি যোগ করা যাবে।`);

  const path = `${owner}/${Date.now()}-${safeName(file.name)}`;
  const { error: upErr } = await sb.storage.from('profile-photos').upload(path, file, { contentType: file.type });
  if (upErr) throw upErr;
  const { error } = await sb.from('profile_photos').insert({ user_id: owner, storage_path: path, is_primary: (count ?? 0) === 0 });
  if (error) { await sb.storage.from('profile-photos').remove([path]); throw error; }
}

export async function deletePhoto(id: string, path: string): Promise<void> {
  const sb = client();
  const { error } = await sb.from('profile_photos').delete().eq('id', id);
  if (error) throw error;
  await sb.storage.from('profile-photos').remove([path]);
}

export async function uploadIdDocument(file: File): Promise<void> {
  if (!ID_TYPES.includes(file.type)) throw new Error('শুধু JPG, PNG বা PDF ফাইল দিন।');
  if (file.size > MAX_BYTES) throw new Error('ফাইলের আকার ৫ MB-এর বেশি হতে পারবে না।');
  const sb = client();
  const owner = await uid();
  const path = `${owner}/${Date.now()}-${safeName(file.name)}`;
  const { error: upErr } = await sb.storage.from('identity-docs').upload(path, file, { contentType: file.type });
  if (upErr) throw upErr;
  const { error } = await sb.from('verification_requests').insert({ user_id: owner, document_path: path, status: 'pending' });
  if (error) { await sb.storage.from('identity-docs').remove([path]); throw error; }
}

export async function myVerificationStatus(): Promise<string | null> {
  const { data, error } = await client().from('verification_requests').select('status,created_at').order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0]?.status ?? null;
}

export { errorText };
