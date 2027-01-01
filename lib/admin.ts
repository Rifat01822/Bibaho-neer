import { supabase } from '@/lib/supabase';
import { getCurrentUserId } from '@/lib/profiles';

function client() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই');
  return supabase;
}

// Only admins can read the admins table, so an empty result means "not an admin".
export async function isAdmin(): Promise<boolean> {
  const me = await getCurrentUserId();
  if (!me) return false;
  const { data } = await client().from('admins').select('user_id').eq('user_id', me).maybeSingle();
  return Boolean(data);
}

async function audit(action: string, targetType: string, targetId: string, details: Record<string, unknown> = {}) {
  const sb = client();
  const me = await getCurrentUserId();
  if (!me) return;
  await sb.from('admin_audit_logs').insert({ admin_id: me, action, target_type: targetType, target_id: targetId, details });
}

export type PendingProfile = { user_id: string; display_name: string; district: string; division: string; birth_date: string; education: string | null; profession: string | null; bio: string | null; status: string; verify_status: string };

export async function listPendingProfiles(): Promise<PendingProfile[]> {
  const { data, error } = await client().from('profiles').select('user_id,display_name,district,division,birth_date,education,profession,bio,status,verify_status').eq('status', 'pending').order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function setProfileStatus(userId: string, status: 'approved' | 'rejected' | 'suspended'): Promise<void> {
  const { error } = await client().from('profiles').update({ status }).eq('user_id', userId);
  if (error) throw error;
  await audit('profile_status', 'profile', userId, { status });
}

export type PendingVerification = {
  id: string;
  user_id: string;
  document_path: string;
  document_back_path: string | null;
  selfie_path: string | null;
  created_at: string;
  url: string | null;
  backUrl: string | null;
  selfieUrl: string | null;
};

export async function listPendingVerifications(): Promise<PendingVerification[]> {
  const sb = client();
  const { data, error } = await sb.from('verification_requests').select('id,user_id,document_path,document_back_path,selfie_path,created_at').eq('status', 'pending').order('created_at');
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: Omit<PendingVerification, 'url' | 'backUrl' | 'selfieUrl'>) => {
    const [front, back, selfie] = await Promise.all([
      sb.storage.from('identity-docs').createSignedUrl(row.document_path, 300),
      row.document_back_path ? sb.storage.from('identity-docs').createSignedUrl(row.document_back_path, 300) : Promise.resolve({ data: null }),
      row.selfie_path ? sb.storage.from('identity-docs').createSignedUrl(row.selfie_path, 300) : Promise.resolve({ data: null }),
    ]);
    return { ...row, url: front.data?.signedUrl ?? null, backUrl: back.data?.signedUrl ?? null, selfieUrl: selfie.data?.signedUrl ?? null };
  }));
}

export async function decideVerification(id: string, userId: string, approve: boolean): Promise<void> {
  const sb = client();
  const me = await getCurrentUserId();
  const status = approve ? 'verified' : 'rejected';
  const { error: e1 } = await sb.from('verification_requests').update({ status, reviewer_id: me, reviewed_at: new Date().toISOString() }).eq('id', id);
  if (e1) throw e1;
  const { error: e2 } = await sb.from('profiles').update({ verify_status: status }).eq('user_id', userId);
  if (e2) throw e2;
  await audit('verification', 'verification_request', id, { status });
}

export type PendingPhoto = { id: string; user_id: string; storage_path: string; url: string | null };

export async function listPendingPhotos(): Promise<PendingPhoto[]> {
  const sb = client();
  const { data, error } = await sb.from('profile_photos').select('id,user_id,storage_path').eq('moderation_status', 'pending').order('created_at');
  if (error) throw error;
  return Promise.all((data ?? []).map(async (row: Omit<PendingPhoto, 'url'>) => {
    const { data: signed } = await sb.storage.from('profile-photos').createSignedUrl(row.storage_path, 300);
    return { ...row, url: signed?.signedUrl ?? null };
  }));
}

export async function decidePhoto(id: string, approve: boolean): Promise<void> {
  const { error } = await client().from('profile_photos').update({ moderation_status: approve ? 'approved' : 'rejected' }).eq('id', id);
  if (error) throw error;
  await audit('photo', 'profile_photo', id, { approved: approve });
}
