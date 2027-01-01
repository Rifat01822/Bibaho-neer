'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import { supabase } from '@/lib/supabase';

type Profile = {
  user_id: string;
  display_name: string;
  gender: 'male' | 'female';
  birth_date: string;
  division: string;
  district: string;
  education: string | null;
  profession: string | null;
  bio: string | null;
  partner_expectation: string | null;
  status: string;
};
type Photo = {
  id: string;
  storage_path: string;
  is_primary: boolean;
  moderation_status: string;
  preview_url: string;
};

const field = {
  display: 'block',
  width: '100%',
  padding: 12,
  border: '1px solid #e5d9d1',
  borderRadius: 10,
  margin: '7px 0 16px',
  background: '#faf8f6',
} as const;

export default function ProfileEditor() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [verificationUploading, setVerificationUploading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!supabase) {
        setError('Supabase configuration পাওয়া যায়নি।');
        setLoading(false);
        return;
      }

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        if (active) {
          setError('প্রোফাইল দেখতে আগে লগইন করুন।');
          setLoading(false);
        }
        return;
      }

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('user_id,display_name,gender,birth_date,division,district,education,profession,bio,partner_expectation,status')
        .eq('user_id', userData.user.id)
        .maybeSingle();

      if (!active) return;
      if (profileError) setError(profileError.message);
      else if (data) {
        setProfile(data as Profile);
        await loadPhotos(userData.user.id);
      }
      else setError('প্রোফাইল তৈরি হয়নি। লগআউট করে আবার লগইন করুন।');
      setLoading(false);
    }

    void loadProfile().catch((caught: unknown) => {
      if (active) {
        setError(caught instanceof Error ? caught.message : 'প্রোফাইল লোড করা যায়নি।');
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  async function loadPhotos(userId: string) {
    if (!supabase) return;
    const client = supabase;
    const { data, error: photosError } = await client
      .from('profile_photos')
      .select('id,storage_path,is_primary,moderation_status')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (photosError) {
      setError(photosError.message);
      return;
    }
    const withUrls = await Promise.all((data ?? []).map(async (photo) => {
      const { data: signed, error: urlError } = await client.storage
        .from('profile-photos')
        .createSignedUrl(photo.storage_path, 60 * 10);
      return { photo, signedUrl: signed?.signedUrl ?? '', urlError };
    }));
    const failed = withUrls.find((result) => result.urlError);
    if (failed?.urlError) setError(failed.urlError.message);
    setPhotos(withUrls.map(({ photo, signedUrl }) => ({ ...photo, preview_url: signedUrl })));
  }

  async function uploadPhoto(file: File) {
    if (!supabase || !profile) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setError('ছবি হতে হবে এবং সর্বোচ্চ ৫ MB হতে পারবে।');
      return;
    }
    setUploading(true);
    setError('');
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${profile.user_id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('profile-photos').upload(path, file, { upsert: false });
    if (uploadError) {
      setError(uploadError.message);
      setUploading(false);
      return;
    }
    const makePrimary = photos.length === 0;
    const { error: insertError } = await supabase.from('profile_photos').insert({
      user_id: profile.user_id,
      storage_path: path,
      is_primary: makePrimary,
      moderation_status: 'pending',
    });
    if (insertError) {
      const { error: cleanupError } = await supabase.storage.from('profile-photos').remove([path]);
      setError(cleanupError ? `${insertError.message}; uploaded file cleanup failed: ${cleanupError.message}` : insertError.message);
    } else {
      await loadPhotos(profile.user_id);
      setMessage('ছবি আপলোড হয়েছে এবং অনুমোদনের অপেক্ষায় আছে।');
    }
    setUploading(false);
  }

  async function setPrimaryPhoto(photoId: string) {
    if (!supabase || !profile) return;
    setError('');
    const { error: clearError } = await supabase.from('profile_photos').update({ is_primary: false }).eq('user_id', profile.user_id);
    if (clearError) {
      setError(clearError.message);
      return;
    }
    const { error: updateError } = await supabase.from('profile_photos').update({ is_primary: true }).eq('id', photoId).eq('user_id', profile.user_id);
    if (updateError) setError(updateError.message);
    else await loadPhotos(profile.user_id);
  }

  async function uploadIdentityDocument(file: File) {
    if (!supabase || !profile) return;
    if (!(file.type === 'application/pdf' || file.type.startsWith('image/')) || file.size > 8 * 1024 * 1024) {
      setError('পরিচয়পত্র PDF বা ছবি হতে হবে এবং সর্বোচ্চ ৮ MB হতে পারবে।');
      return;
    }
    setVerificationUploading(true);
    setError('');
    const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const path = `${profile.user_id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('identity-docs').upload(path, file, { upsert: false });
    if (uploadError) {
      setError(uploadError.message);
      setVerificationUploading(false);
      return;
    }
    const { error: requestError } = await supabase.from('verification_requests').insert({
      user_id: profile.user_id,
      document_path: path,
      status: 'pending',
    });
    if (requestError) {
      const { error: cleanupError } = await supabase.storage.from('identity-docs').remove([path]);
      setError(cleanupError ? `${requestError.message}; uploaded document cleanup failed: ${cleanupError.message}` : requestError.message);
    } else {
      setMessage('পরিচয়পত্র জমা হয়েছে; অ্যাডমিন পর্যালোচনা করবেন।');
    }
    setVerificationUploading(false);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !profile) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: saveError } = await supabase
      .from('profiles')
      .update({
        display_name: profile.display_name.trim(),
        division: profile.division.trim(),
        district: profile.district.trim(),
        education: profile.education?.trim() || null,
        profession: profile.profession?.trim() || null,
        bio: profile.bio?.trim() || null,
        partner_expectation: profile.partner_expectation?.trim() || null,
      })
      .eq('user_id', profile.user_id);
    setBusy(false);
    if (saveError) setError(saveError.message);
    else {
      setMessage('প্রোফাইল সেভ হয়েছে।');
      router.refresh();
    }
  }

  async function submitForReview() {
    if (!supabase || !profile) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: submitError } = await supabase
      .from('profiles')
      .update({ status: 'pending' })
      .eq('user_id', profile.user_id);
    setBusy(false);
    if (submitError) {
      setError(`${submitError.message} Supabase-এ 002_profile_submission.sql migration চালানো হয়েছে কি যাচাই করুন।`);
    } else {
      setProfile({ ...profile, status: 'pending' });
      setMessage('প্রোফাইলটি পর্যালোচনার জন্য জমা হয়েছে।');
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    else {
      router.push('/login');
      router.refresh();
    }
  }

  function change<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => current ? { ...current, [key]: value } : current);
  }

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '30px 0 100px', maxWidth: 760, minHeight: '75vh' }}>
        <div className="card" style={{ padding: 28 }}>
          <div className="eyebrow">সদস্য এলাকা</div>
          <h1 style={{ color: 'var(--wine)', fontSize: 32, margin: '5px 0' }}>আমার প্রোফাইল</h1>
          {loading && <p className="muted">প্রোফাইল লোড হচ্ছে…</p>}
          {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
          {message && <p role="status" style={{ color: '#287653' }}>{message}</p>}
          {profile && (
            <>
              <p className="muted">অবস্থা: {profile.status === 'approved' ? 'অনুমোদিত' : 'পর্যালোচনার অপেক্ষায়'}। অনুমোদনের আগে অন্য সদস্যরা প্রোফাইলটি দেখতে পারবেন না।</p>
              <form onSubmit={saveProfile}>
                <label>পূর্ণ নাম<input required minLength={2} maxLength={60} value={profile.display_name} onChange={(event) => change('display_name', event.target.value)} style={field}/></label>
                <label>বিভাগ<input required value={profile.division} onChange={(event) => change('division', event.target.value)} style={field}/></label>
                <label>জেলা<input required value={profile.district} onChange={(event) => change('district', event.target.value)} style={field}/></label>
                <label>শিক্ষা<input value={profile.education ?? ''} onChange={(event) => change('education', event.target.value)} style={field}/></label>
                <label>পেশা<input value={profile.profession ?? ''} onChange={(event) => change('profession', event.target.value)} style={field}/></label>
                <label>নিজের সম্পর্কে<textarea maxLength={600} rows={4} value={profile.bio ?? ''} onChange={(event) => change('bio', event.target.value)} style={field}/></label>
                <label>যেমন জীবনসঙ্গী প্রত্যাশা করেন<textarea maxLength={600} rows={4} value={profile.partner_expectation ?? ''} onChange={(event) => change('partner_expectation', event.target.value)} style={field}/></label>
                <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'সেভ হচ্ছে…' : 'প্রোফাইল সেভ করুন'}</button>
                {(profile.status === 'draft' || profile.status === 'rejected') && (
                  <button className="btn btn-outline" type="button" disabled={busy} onClick={() => void submitForReview()} style={{ marginLeft: 10 }}>
                    পর্যালোচনায় জমা দিন
                  </button>
                )}
              </form>
              <section style={{ marginTop: 28 }}>
                <h2 style={{ color: 'var(--wine)' }}>প্রোফাইল ছবি</h2>
                <p className="muted">ছবি private storage-এ থাকবে এবং অনুমোদনের আগে অন্যরা দেখতে পাবেন না। PNG/JPG, সর্বোচ্চ ৫ MB।</p>
                <label>
                  ছবি নির্বাচন করুন
                  <input type="file" accept="image/*" disabled={uploading} onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadPhoto(file);
                    event.currentTarget.value = '';
                  }} style={field}/>
                </label>
                {uploading && <p className="muted">ছবি আপলোড হচ্ছে…</p>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {photos.map((photo) => (
                    <div className="card" key={photo.id} style={{ padding: 10, width: 150 }}>
                      <img src={photo.preview_url} alt="আপনার প্রোফাইল ছবি" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }}/>
                      <small className="muted">{photo.moderation_status === 'approved' ? 'অনুমোদিত' : 'পর্যালোচনায়'}</small>
                      {!photo.is_primary && <button type="button" className="btn btn-outline" onClick={() => void setPrimaryPhoto(photo.id)} style={{ width: '100%', marginTop: 8 }}>প্রধান ছবি করুন</button>}
                    </div>
                  ))}
                </div>
              </section>
              <section style={{ marginTop: 28 }}>
                <h2 style={{ color: 'var(--wine)' }}>পরিচয় যাচাই</h2>
                <p className="muted">শুধু PDF/ছবি আপলোড করুন। ফাইলটি private থাকবে এবং কেবল অ্যাডমিন দেখতে পারবেন; NID নম্বর আলাদা করে সংরক্ষণ হয় না।</p>
                <label>
                  পরিচয়পত্র নির্বাচন করুন
                  <input type="file" accept="image/*,application/pdf" disabled={verificationUploading} onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadIdentityDocument(file);
                    event.currentTarget.value = '';
                  }} style={field}/>
                </label>
                {verificationUploading && <p className="muted">ফাইল আপলোড হচ্ছে…</p>}
              </section>
            </>
          )}
          <button type="button" className="btn btn-outline" onClick={signOut} style={{ marginTop: 16 }}>লগআউট</button>
        </div>
      </main>
    </>
  );
}
