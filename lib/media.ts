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

export type IdentityAssetKind = 'front' | 'back' | 'selfie';

export type IdentityAsset = {
  id: string | null;
  status: string | null;
  frontPath: string | null;
  backPath: string | null;
  selfiePath: string | null;
  frontUrl: string | null;
  backUrl: string | null;
  selfieUrl: string | null;
};

async function signIdentityUrl(sb: ReturnType<typeof client>, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await sb.storage.from('identity-docs').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function getMyIdentityAssets(): Promise<IdentityAsset> {
  const sb = client();
  const owner = await uid();
  const { data, error } = await sb
    .from('verification_requests')
    .select('id,status,document_path,document_back_path,selfie_path')
    .eq('user_id', owner)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { id: null, status: null, frontPath: null, backPath: null, selfiePath: null, frontUrl: null, backUrl: null, selfieUrl: null };
  const [frontUrl, backUrl, selfieUrl] = await Promise.all([
    signIdentityUrl(sb, data.document_path),
    signIdentityUrl(sb, data.document_back_path),
    signIdentityUrl(sb, data.selfie_path),
  ]);
  return {
    id: data.id,
    status: data.status,
    frontPath: data.document_path,
    backPath: data.document_back_path,
    selfiePath: data.selfie_path,
    frontUrl,
    backUrl,
    selfieUrl,
  };
}

export async function uploadIdentityAsset(file: File, kind: IdentityAssetKind): Promise<void> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('শুধু JPG, PNG বা WebP ছবি দিন।');
  if (file.size > MAX_BYTES) throw new Error('ফাইলের আকার ৫ MB-এর বেশি হতে পারবে না।');
  const sb = client();
  const owner = await uid();
  const path = `${owner}/identity/${kind}-${Date.now()}-${safeName(file.name)}`;
  const { error: upErr } = await sb.storage.from('identity-docs').upload(path, file, { contentType: file.type });
  if (upErr) throw upErr;

  const current = await getMyIdentityAssets();
  const column = kind === 'front' ? 'document_path' : kind === 'back' ? 'document_back_path' : 'selfie_path';
  const oldPath = kind === 'front' ? current.frontPath : kind === 'back' ? current.backPath : current.selfiePath;

  if (current.id) {
    const update: Record<string, unknown> = { [column]: path, status: 'pending' };
    const { error } = await sb.from('verification_requests').update(update).eq('id', current.id).eq('user_id', owner);
    if (error) { await sb.storage.from('identity-docs').remove([path]); throw error; }
  } else {
    const insert: Record<string, unknown> = {
      user_id: owner,
      status: 'pending',
    };
    if (kind === 'front') insert.document_path = path;
    if (kind === 'back') insert.document_back_path = path;
    if (kind === 'selfie') insert.selfie_path = path;
    const { error } = await sb.from('verification_requests').insert(insert);
    if (error) { await sb.storage.from('identity-docs').remove([path]); throw error; }
  }
  if (oldPath) await sb.storage.from('identity-docs').remove([oldPath]);
}

export async function removeIdentityAsset(kind: IdentityAssetKind): Promise<void> {
  const sb = client();
  const owner = await uid();
  const current = await getMyIdentityAssets();
  if (!current.id) return;
  const column = kind === 'front' ? 'document_path' : kind === 'back' ? 'document_back_path' : 'selfie_path';
  const path = kind === 'front' ? current.frontPath : kind === 'back' ? current.backPath : current.selfiePath;
  if (!path) return;
  const { error } = await sb.from('verification_requests').update({ [column]: null }).eq('id', current.id).eq('user_id', owner);
  if (error) throw error;
  await sb.storage.from('identity-docs').remove([path]);
}

export async function myVerificationStatus(): Promise<string | null> {
  const { data, error } = await client().from('verification_requests').select('status,created_at').order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0]?.status ?? null;
}

export { errorText };
