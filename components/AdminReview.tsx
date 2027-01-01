'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';

type PendingProfile = {
  user_id: string;
  display_name: string;
  gender: string;
  birth_date: string;
  district: string;
  division: string;
  bio: string | null;
  created_at: string;
};
type PendingPhoto = {
  id: string;
  user_id: string;
  storage_path: string;
  preview_url: string;
};
type PendingVerification = {
  id: string;
  user_id: string;
  document_path: string;
  preview_url: string;
};

export default function AdminReview() {
  const [profiles, setProfiles] = useState<PendingProfile[]>([]);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [verifications, setVerifications] = useState<PendingVerification[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setError('Supabase configuration পাওয়া যায়নি।');
        setLoading(false);
        return;
      }
      const client = supabase;
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError || !auth.user) {
        setError(authError?.message || 'অ্যাডমিন হিসেবে লগইন করুন।');
        setLoading(false);
        return;
      }
      const { data: admin, error: adminError } = await client
        .from('admins')
        .select('user_id')
        .eq('user_id', auth.user.id)
        .maybeSingle();
      if (adminError) {
        setError(adminError.message);
        setLoading(false);
        return;
      }
      if (!admin) {
        setLoading(false);
        return;
      }
      const { data, error: profileError } = await client
        .from('profiles')
        .select('user_id,display_name,gender,birth_date,district,division,bio,created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(100);
      if (!active) return;
      if (profileError) setError(profileError.message);
      else {
        setIsAdmin(true);
        setProfiles(data ?? []);
      }
      const { data: photoRows, error: photosError } = await client
        .from('profile_photos')
        .select('id,user_id,storage_path')
        .eq('moderation_status', 'pending')
        .limit(100);
      if (photosError) setError(photosError.message);
      else {
        const signedPhotos = await Promise.all((photoRows ?? []).map(async (photo) => {
          const { data: signed, error: signedError } = await client.storage
            .from('profile-photos')
            .createSignedUrl(photo.storage_path, 60 * 10);
          return { photo, previewUrl: signed?.signedUrl ?? '', signedError };
        }));
        const failed = signedPhotos.find((item) => item.signedError);
        if (failed?.signedError) setError(failed.signedError.message);
        setPhotos(signedPhotos.map(({ photo, previewUrl }) => ({ ...photo, preview_url: previewUrl })));
      }
      const { data: verificationRows, error: verificationError } = await client
        .from('verification_requests')
        .select('id,user_id,document_path')
        .eq('status', 'pending')
        .limit(100);
      if (verificationError) setError(verificationError.message);
      else {
        const signedDocuments = await Promise.all((verificationRows ?? []).map(async (request) => {
          const { data: signed, error: signedError } = await client.storage
            .from('identity-docs')
            .createSignedUrl(request.document_path, 60 * 10);
          return { request, previewUrl: signed?.signedUrl ?? '', signedError };
        }));
        const failed = signedDocuments.find((item) => item.signedError);
        if (failed?.signedError) setError(failed.signedError.message);
        setVerifications(signedDocuments.map(({ request, previewUrl }) => ({ ...request, preview_url: previewUrl })));
      }
      setLoading(false);
    }
    void load().catch((caught: unknown) => {
      if (active) {
        setError(caught instanceof Error ? caught.message : 'অ্যাডমিন তথ্য লোড করা যায়নি।');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  async function review(userId: string, status: 'approved' | 'rejected') {
    if (!supabase) return;
    setBusyId(userId);
    setError('');
    const { error: updateError } = await supabase.from('profiles').update({ status }).eq('user_id', userId);
    if (updateError) setError(updateError.message);
    else setProfiles((current) => current.filter((profile) => profile.user_id !== userId));
    setBusyId('');
  }

  async function reviewPhoto(photo: PendingPhoto, status: 'approved' | 'rejected') {
    if (!supabase) return;
    setBusyId(photo.id);
    setError('');
    const { error: updateError } = await supabase.from('profile_photos').update({ moderation_status: status }).eq('id', photo.id);
    if (updateError) setError(updateError.message);
    else setPhotos((current) => current.filter((item) => item.id !== photo.id));
    setBusyId('');
  }

  async function reviewVerification(request: PendingVerification, status: 'verified' | 'rejected') {
    if (!supabase) return;
    setBusyId(request.id);
    setError('');
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setError('অ্যাডমিন session পাওয়া যায়নি। আবার লগইন করুন।');
      setBusyId('');
      return;
    }
    const { error: requestError } = await supabase.from('verification_requests').update({
      status,
      reviewer_id: auth.user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', request.id);
    if (requestError) {
      setError(requestError.message);
      setBusyId('');
      return;
    }
    const { error: profileError } = await supabase.from('profiles').update({ verify_status: status }).eq('user_id', request.user_id);
    if (profileError) setError(profileError.message);
    else setVerifications((current) => current.filter((item) => item.id !== request.id));
    setBusyId('');
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '40px 0 100px', maxWidth: 900, minHeight: '75vh' }}>
        <div className="eyebrow">অ্যাডমিন প্যানেল</div>
        <h1 style={{ color: 'var(--wine)', fontSize: 36 }}>প্রোফাইল পর্যালোচনা</h1>
        {loading && <p className="muted">লোড হচ্ছে…</p>}
        {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
        {!loading && !error && !isAdmin && <div className="card" style={{ padding: 22 }}><p>এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই। প্রজেক্টের মালিককে SQL Editor থেকে আপনার account UUID `admins` টেবিলে যোগ করতে হবে।</p></div>}
        {isAdmin && (profiles.length ? profiles.map((profile) => (
          <article className="card" key={profile.user_id} style={{ padding: 22, marginTop: 16 }}>
            <h2 style={{ color: 'var(--wine)', marginTop: 0 }}>{profile.display_name}</h2>
            <p>{profile.gender === 'female' ? 'নারী' : 'পুরুষ'} · {new Date(profile.birth_date).toLocaleDateString('bn-BD')} · {profile.division}, {profile.district}</p>
            <p className="muted">{profile.bio || 'পরিচিতি দেওয়া হয়নি'}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-primary" disabled={busyId === profile.user_id} onClick={() => void review(profile.user_id, 'approved')}>অনুমোদন</button>
              <button className="btn btn-outline" disabled={busyId === profile.user_id} onClick={() => void review(profile.user_id, 'rejected')}>প্রত্যাখ্যান</button>
            </div>
          </article>
        )) : null)}
        {isAdmin && (
          <>
            <h2 style={{ color: 'var(--wine)', marginTop: 32 }}>ছবির পর্যালোচনা</h2>
            {photos.length === 0 && <p className="muted">পর্যালোচনার জন্য ছবি নেই।</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
              {photos.map((photo) => (
                <article className="card" key={photo.id} style={{ padding: 14, width: 220 }}>
                  <img src={photo.preview_url} alt="পর্যালোচনার জন্য জমা ছবি" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }}/>
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button className="btn btn-primary" disabled={busyId === photo.id} onClick={() => void reviewPhoto(photo, 'approved')}>অনুমোদন</button>
                    <button className="btn btn-outline" disabled={busyId === photo.id} onClick={() => void reviewPhoto(photo, 'rejected')}>প্রত্যাখ্যান</button>
                  </div>
                </article>
              ))}
            </div>
            <h2 style={{ color: 'var(--wine)', marginTop: 32 }}>পরিচয় যাচাই</h2>
            {verifications.length === 0 && <p className="muted">যাচাইয়ের জন্য পরিচয়পত্র নেই।</p>}
            <div style={{ display: 'grid', gap: 12 }}>
              {verifications.map((request) => (
                <article className="card" key={request.id} style={{ padding: 16 }}>
                  <a href={request.preview_url} target="_blank" rel="noreferrer">গোপন নথি দেখুন (নতুন ট্যাবে)</a>
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button className="btn btn-primary" disabled={busyId === request.id} onClick={() => void reviewVerification(request, 'verified')}>যাচাই সম্পন্ন</button>
                    <button className="btn btn-outline" disabled={busyId === request.id} onClick={() => void reviewVerification(request, 'rejected')}>প্রত্যাখ্যান</button>
                  </div>
                </article>
              ))}
            </div>
            {profiles.length === 0 && <p className="muted" style={{ marginTop: 24 }}>পর্যালোচনার জন্য কোনো প্রোফাইল অপেক্ষায় নেই।</p>}
          </>
        )}
      </main>
    </>
  );
}
