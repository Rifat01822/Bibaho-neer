'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import { BadgeCheck, Bookmark, Heart, MapPin, GraduationCap, Search, SlidersHorizontal, Sparkles, UserRound, Crown } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Section = 'demo' | 'search' | 'favorites' | 'matches';
type ProfileRow = {
  user_id: string;
  display_name: string;
  birth_date: string;
  district: string;
  education: string | null;
  profession: string | null;
  bio: string | null;
};
type Profile = {
  id: string;
  name: string;
  age: number;
  place: string;
  study: string;
  job: string;
  initials: string;
  about: string;
};

const demoProfiles: Profile[] = [
  { id: 'p1', name: 'নমুনা প্রোফাইল ০১', age: 26, place: 'ঢাকা', study: 'স্নাতকোত্তর', job: 'শিক্ষকতা', initials: '০১', about: 'পরিবার ও পারস্পরিক সম্মানকে গুরুত্ব দেন।' },
  { id: 'p2', name: 'নমুনা প্রোফাইল ০২', age: 28, place: 'চট্টগ্রাম', study: 'স্নাতক', job: 'ব্যাংকিং', initials: '০২', about: 'সহযোগিতাপূর্ণ ও দায়িত্বশীল জীবনসঙ্গী প্রত্যাশী।' },
  { id: 'p3', name: 'নমুনা প্রোফাইল ০৩', age: 25, place: 'খুলনা', study: 'স্নাতকোত্তর', job: 'আইটি', initials: '০৩', about: 'সহজ-সরল জীবনযাপন ও পারিবারিক মূল্যবোধে বিশ্বাসী।' },
  { id: 'p4', name: 'নমুনা প্রোফাইল ০৪', age: 27, place: 'রাজশাহী', study: 'স্নাতক', job: 'চিকিৎসা', initials: '০৪', about: 'শিক্ষা, সততা ও পারস্পরিক বোঝাপড়াকে প্রাধান্য দেন।' },
];

const bn = (n: number) => String(n).replace(/[0-9]/g, (digit) => '০১২৩৪৫৬৭৮৯'[Number(digit)]);
function ageFromBirthDate(birthDate: string) {
  const birth = new Date(`${birthDate}T00:00:00`);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age -= 1;
  return age;
}
function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.user_id,
    name: row.display_name,
    age: ageFromBirthDate(row.birth_date),
    place: row.district,
    study: row.education || 'তথ্য যোগ করা হয়নি',
    job: row.profession || 'তথ্য যোগ করা হয়নি',
    initials: row.display_name.slice(0, 2),
    about: row.bio || 'এই সদস্য এখনো পরিচিতি লেখেননি।',
  };
}

export default function MemberPortal({ section }: { section: Section }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [threads, setThreads] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('সব জেলা');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const isDemo = section === 'demo';

  useEffect(() => {
    let active = true;
    async function load() {
      if (isDemo) {
        try {
          if (active) {
            setSaved(JSON.parse(localStorage.getItem('bn_saved') || '[]'));
            setLiked(JSON.parse(localStorage.getItem('bn_liked') || '[]'));
          }
        } catch {
          if (active) setError('এই browser-এর demo পছন্দগুলো পড়া যায়নি।');
        }
        if (active) {
          setProfiles(demoProfiles);
          setReady(true);
        }
        return;
      }

      if (!supabase) {
        if (active) {
          setError('Supabase configuration পাওয়া যায়নি।');
          setReady(true);
        }
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError) {
        setError(authError.message);
        setReady(true);
        return;
      }
      if (!authData.user) {
        setReady(true);
        return;
      }
      setUserId(authData.user.id);

      let profileIds: string[] | null = null;
      if (section === 'favorites') {
        const { data, error: favoriteError } = await supabase.from('favorites').select('profile_id').eq('user_id', authData.user.id);
        if (favoriteError) {
          setError(favoriteError.message);
          setReady(true);
          return;
        }
        profileIds = (data ?? []).map((row) => row.profile_id);
        setSaved(profileIds);
      } else if (section === 'matches') {
        const { data, error: matchesError } = await supabase
          .from('matches')
          .select('id,user_a,user_b')
          .or(`user_a.eq.${authData.user.id},user_b.eq.${authData.user.id}`);
        if (matchesError) {
          setError(matchesError.message);
          setReady(true);
          return;
        }
        const matches = data ?? [];
        profileIds = matches.map((match) => match.user_a === authData.user.id ? match.user_b : match.user_a);
        setThreads(Object.fromEntries(matches.map((match) => [
          match.user_a === authData.user.id ? match.user_b : match.user_a,
          match.id,
        ])));
      } else {
        const { data, error: interestError } = await supabase.from('interests').select('to_id').eq('from_id', authData.user.id);
        if (interestError) {
          setError(interestError.message);
          setReady(true);
          return;
        }
        setLiked((data ?? []).map((row) => row.to_id));
      }

      if (profileIds?.length === 0) {
        setProfiles([]);
        setReady(true);
        return;
      }

      let profileQuery = supabase
        .from('profiles')
        .select('user_id,display_name,birth_date,district,education,profession,bio')
        .eq('status', 'approved')
        .eq('is_visible', true);
      if (profileIds) profileQuery = profileQuery.in('user_id', profileIds);
      else profileQuery = profileQuery.neq('user_id', authData.user.id);

      const { data: rows, error: profilesError } = await profileQuery.limit(100);
      if (!active) return;
      if (profilesError) setError(profilesError.message);
      else setProfiles((rows ?? []).map((row) => mapProfile(row as ProfileRow)));
      setReady(true);
    }

    void load();
    return () => { active = false; };
  }, [isDemo, section]);

  const filtered = useMemo(
    () => profiles.filter((profile) =>
      (profile.name.includes(query) || profile.job.includes(query) || profile.study.includes(query) || profile.place.includes(query)) &&
      (place === 'সব জেলা' || profile.place === place),
    ),
    [profiles, query, place],
  );
  const shown = section === 'favorites' || section === 'matches' ? filtered : filtered;
  const title = { demo: 'আপনার ড্যাশবোর্ড', search: 'জীবনসঙ্গী খুঁজুন', favorites: 'আপনার পছন্দের তালিকা', matches: 'আপনার ম্যাচ' }[section];
  const description = {
    demo: 'নমুনা প্রোফাইল ও ফিচারগুলো ঘুরে দেখুন।',
    search: 'অনুমোদিত সদস্যদের প্রোফাইল খুঁজুন।',
    favorites: 'আপনার সংরক্ষিত অনুমোদিত প্রোফাইল এখানে দেখুন।',
    matches: 'পারস্পরিক আগ্রহ থেকে তৈরি হওয়া ম্যাচগুলো এখানে দেখুন।',
  }[section];

  async function toggleFavorite(id: string) {
    if (isDemo) {
      const next = saved.includes(id) ? saved.filter((value) => value !== id) : [...saved, id];
      localStorage.setItem('bn_saved', JSON.stringify(next));
      setSaved(next);
      return;
    }
    if (!supabase || !userId) return;
    setBusyId(id);
    setError('');
    if (saved.includes(id)) {
      const { error: deleteError } = await supabase.from('favorites').delete().eq('user_id', userId).eq('profile_id', id);
      if (deleteError) setError(deleteError.message);
      else setSaved((current) => current.filter((value) => value !== id));
    } else {
      const { error: insertError } = await supabase.from('favorites').insert({ user_id: userId, profile_id: id });
      if (insertError) setError(insertError.message);
      else setSaved((current) => [...current, id]);
    }
    setBusyId('');
  }

  async function sendInterest(id: string) {
    if (isDemo) {
      const next = liked.includes(id) ? liked.filter((value) => value !== id) : [...liked, id];
      localStorage.setItem('bn_liked', JSON.stringify(next));
      setLiked(next);
      return;
    }
    if (!supabase || !userId || liked.includes(id)) return;
    setBusyId(id);
    setError('');
    const { error: interestError } = await supabase.from('interests').insert({ from_id: userId, to_id: id, kind: 'interest' });
    if (interestError) setError(interestError.message);
    else setLiked((current) => [...current, id]);
    setBusyId('');
  }

  const districts = [...new Set(profiles.map((profile) => profile.place))];

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '30px 0 100px', minHeight: '75vh' }}>
        <div className="portal-hero">
          <div>
            <div className="eyebrow">বিবাহ নীড় • সদস্য এলাকা</div>
            <h1 style={{ color: 'var(--wine)', fontSize: 32, margin: '5px 0' }}>{title}</h1>
            <p className="muted" style={{ margin: 0 }}>{description}</p>
          </div>
          <span className="pill">{isDemo ? 'ডেমো মোড' : 'বাস্তব সদস্য এলাকা'}</span>
        </div>

        {isDemo && <div className="demo-note">এটি নিরাপদ ডেমো। সব প্রোফাইল কাল্পনিক; পছন্দ ও আগ্রহ এই browser-এ সাময়িকভাবে থাকে।</div>}
        {!isDemo && !userId && ready && (
          <div className="empty-state">
            <h3>সদস্য হিসেবে লগইন করুন</h3>
            <p>বাস্তব প্রোফাইল দেখতে বা আগ্রহ জানাতে লগইন প্রয়োজন।</p>
            <Link href="/login" className="btn btn-primary">লগইন</Link>
          </div>
        )}
        {error && <p role="alert" style={{ color: '#b42318', margin: '16px 0' }}>{error}</p>}

        {section === 'demo' && (
          <div className="stats-grid">
            {[
              { label: 'সংরক্ষিত প্রোফাইল', value: bn(saved.length), icon: <Bookmark/> },
              { label: 'আগ্রহ দেখানো', value: bn(liked.length), icon: <Heart/> },
              { label: 'নমুনা প্রোফাইল', value: bn(demoProfiles.length), icon: <UserRound/> },
              { label: 'সদস্যপদ', value: 'ডেমো', icon: <Crown/> },
            ].map((item) => <div className="card stat-card" key={item.label}><span>{item.icon}</span><small>{item.label}</small><b>{item.value}</b></div>)}
          </div>
        )}

        {section === 'search' && (
          <div className="search-tools">
            <label className="search-box"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="নাম, জেলা, পেশা বা শিক্ষা দিয়ে খুঁজুন"/></label>
            <label className="select-box"><SlidersHorizontal size={17}/><select value={place} onChange={(event) => setPlace(event.target.value)}><option>সব জেলা</option>{districts.map((district) => <option key={district}>{district}</option>)}</select></label>
          </div>
        )}

        {(section === 'demo' || section === 'search' || section === 'favorites' || section === 'matches') && (
          <>
            <div className="portal-section-head">
              <h2>{section === 'favorites' ? 'সংরক্ষিত প্রোফাইল' : section === 'matches' ? 'পারস্পরিক ম্যাচ' : 'প্রোফাইল'}</h2>
              {section !== 'search' && <Link href="/search" className="text-link">সব প্রোফাইল দেখুন →</Link>}
              {section === 'search' && ready && <span className="muted">{bn(shown.length)}টি ফলাফল</span>}
            </div>
            {!ready ? <p className="muted">প্রোফাইল লোড হচ্ছে…</p> : shown.length ? (
              <div className="portal-grid">
                {shown.map((profile) => (
                  <article className="card person-card" key={profile.id}>
                    <div className="person-art"><span className="person-monogram">{profile.initials}</span><span className="verified"><BadgeCheck size={14}/> যাচাইকৃত সদস্য</span></div>
                    <div className="person-content">
                      <h3>{profile.name}</h3>
                      <p className="person-meta">{bn(profile.age)} বছর <i>•</i> <MapPin size={14}/>{profile.place}</p>
                      <p className="person-meta"><GraduationCap size={15}/>{profile.study} <i>•</i> {profile.job}</p>
                      <p className="person-about">{profile.about}</p>
                      <div className="person-actions">
                        <button disabled={busyId === profile.id || liked.includes(profile.id)} className={`btn ${liked.includes(profile.id) ? 'btn-primary' : 'btn-outline'}`} onClick={() => void sendInterest(profile.id)}>
                          <Heart size={15} fill={liked.includes(profile.id) ? 'currentColor' : 'none'}/>{liked.includes(profile.id) ? 'আগ্রহ পাঠানো হয়েছে' : 'আগ্রহ'}
                        </button>
                        <button disabled={busyId === profile.id} className={`icon-action ${saved.includes(profile.id) ? 'chosen' : ''}`} onClick={() => void toggleFavorite(profile.id)} aria-label="সংরক্ষণ">
                          <Bookmark size={17} fill={saved.includes(profile.id) ? 'currentColor' : 'none'}/>
                        </button>
                        {section === 'matches' && threads[profile.id] && (
                          <Link className="btn btn-outline" href={`/messages/${threads[profile.id]}`}>বার্তা</Link>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state"><Sparkles size={28}/><h3>{section === 'matches' ? 'এখনো কোনো ম্যাচ হয়নি' : 'এখনো কোনো প্রোফাইল নেই'}</h3><p>{isDemo ? 'প্রোফাইল সংরক্ষণ বা আগ্রহ দেখালে এখানে দেখা যাবে।' : 'পরবর্তীতে আবার দেখুন; নতুন অনুমোদিত প্রোফাইল এখানে দেখা যাবে।'}</p><Link href="/search" className="btn btn-primary">প্রোফাইল খুঁজুন</Link></div>
            )}
          </>
        )}
        {section === 'demo' && (
          <div className="quick-links">
            <Link href="/search" className="card quick-card"><Search/><div><b>উন্নত সার্চ</b><small>জেলা ও পেশা অনুযায়ী খুঁজুন</small></div></Link>
            <Link href="/favorites" className="card quick-card"><Bookmark/><div><b>পছন্দের তালিকা</b><small>{bn(saved.length)}টি সংরক্ষিত প্রোফাইল</small></div></Link>
            <Link href="/matches" className="card quick-card"><Heart/><div><b>আগ্রহের তালিকা</b><small>{bn(liked.length)}টি আগ্রহ দেখানো প্রোফাইল</small></div></Link>
          </div>
        )}
      </main>
    </>
  );
}
