import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { serviceClient, userFromToken } from '@/lib/server/supabase-admin';

export const runtime = 'nodejs';

// Returns a short-lived link for one photo, but only if the caller can already read that row under RLS.
// RLS allows approved photos of visible, non-blocked members, and the owner's own photos.
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const user = token ? await userFromToken(token) : null;
  if (!user) return NextResponse.json({ error: 'লগইন প্রয়োজন' }, { status: 401 });

  const { photoId } = await req.json().catch(() => ({ photoId: '' }));
  if (!photoId) return NextResponse.json({ error: 'ছবি পাওয়া যায়নি' }, { status: 400 });

  const asUser = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL as string, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, {
    auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: row } = await asUser.from('profile_photos').select('storage_path').eq('id', photoId).maybeSingle();
  if (!row) return NextResponse.json({ error: 'ছবি পাওয়া যায়নি' }, { status: 404 });

  const { data: signed, error } = await serviceClient().storage.from('profile-photos').createSignedUrl(row.storage_path, 600);
  if (error || !signed) return NextResponse.json({ error: 'লিংক তৈরি হয়নি' }, { status: 500 });
  return NextResponse.json({ url: signed.signedUrl });
}
