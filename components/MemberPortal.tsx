'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import ProfileEditor from '@/components/ProfileEditor';
import PhotoManager from '@/components/PhotoManager';
import MemberPhoto from '@/components/MemberPhoto';
import MatchesPanel from '@/components/MatchesPanel';
import { BadgeCheck, Bookmark, Heart, MapPin, GraduationCap, Search, SlidersHorizontal, Sparkles, ShieldCheck, Crown, LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  getCurrentUserId, searchMembers, fetchMembersByIds, listSentInterestIds, sendInterest, cancelInterest,
  listFavoriteIds, addFavorite, removeFavorite, signOut, errorText, type MemberCard,
} from '@/lib/profiles';

// Demo data: used only when the visitor is not signed in or Supabase is not configured.
const demoProfiles: MemberCard[] = [
  { id: 'p1', name: 'নমুনা প্রোফাইল ০১', age: 26, place: 'ঢাকা', study: 'স্নাতকোত্তর', job: 'শিক্ষকতা', initials: '০১', about: 'পরিবার ও পারস্পরিক সম্মানকে গুরুত্ব দেন।' },
  { id: 'p2', name: 'নমুনা প্রোফাইল ০২', age: 28, place: 'চট্টগ্রাম', study: 'স্নাতক', job: 'ব্যাংকিং', initials: '০২', about: 'সহযোগিতাপূর্ণ ও দায়িত্বশীল জীবনসঙ্গী প্রত্যাশী।' },
  { id: 'p3', name: 'নমুনা প্রোফাইল ০৩', age: 25, place: 'খুলনা', study: 'স্নাতকোত্তর', job: 'আইটি', initials: '০৩', about: 'সহজ-সরল জীবনযাপন ও পারিবারিক মূল্যবোধে বিশ্বাসী।' },
  { id: 'p4', name: 'নমুনা প্রোফাইল ০৪', age: 27, place: 'রাজশাহী', study: 'স্নাতক', job: 'চিকিৎসা', initials: '০৪', about: 'শিক্ষা, সততা ও পারস্পরিক বোঝাপড়াকে প্রাধান্য দেন।' },
];

const bn = (n: number) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
const DISTRICTS = ['ঢাকা', 'চট্টগ্রাম', 'খুলনা', 'রাজশাহী'];

type Section = 'demo' | 'search' | 'favorites' | 'matches' | 'profile';

export default function MemberPortal({ section }: { section: Section }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('সব জেলা');
  const [remote, setRemote] = useState<MemberCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const live = Boolean(userId);

  // Track sign-in state. Without Supabase config this stays null, which means demo mode.
  useEffect(() => {
    if (!supabase) { setAuthChecked(true); return; }
    let cancelled = false;
    getCurrentUserId().then((id) => { if (!cancelled) { setUserId(id); setAuthChecked(true); } });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, []);

  // Demo mode keeps its own choices in this browser only.
  useEffect(() => {
    if (!authChecked || live) return;
    try {
      setSaved(JSON.parse(localStorage.getItem('bn_saved') || '[]'));
      setLiked(JSON.parse(localStorage.getItem('bn_liked') || '[]'));
    } catch { /* ignore corrupt storage */ }
  }, [authChecked, live]);

  // Live mode: load interests, favourites and the relevant member list from the database.
  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setLoading(true); setError('');
    (async () => {
      try {
        const [sent, favs] = await Promise.all([listSentInterestIds(), listFavoriteIds()]);
        if (cancelled) return;
        setLiked(sent); setSaved(favs);

        let list: MemberCard[];
        if (section === 'favorites') list = await fetchMembersByIds(favs);
        else if (section === 'matches') list = await fetchMembersByIds(sent);
        else if (section === 'search' || section === 'demo') list = await searchMembers(place === 'সব জেলা' ? undefined : place);
        else list = [];
        if (!cancelled) setRemote(list);
      } catch (e) {
        if (!cancelled) setError(errorText(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [live, section, place, reloadKey]);

  const toggleLocal = (key: 'bn_saved' | 'bn_liked', id: string, setter: typeof setSaved) =>
    setter((old) => {
      const next = old.includes(id) ? old.filter((x) => x !== id) : [...old, id];
      localStorage.setItem(key, JSON.stringify(next));
      return next;
    });

  async function save(id: string) {
    if (!live) return toggleLocal('bn_saved', id, setSaved);
    setError('');
    try {
      if (saved.includes(id)) { await removeFavorite(id); setSaved((s) => s.filter((x) => x !== id)); }
      else { await addFavorite(id); setSaved((s) => [...s, id]); }
    } catch (e) { setError(errorText(e)); }
  }

  async function like(id: string) {
    if (!live) return toggleLocal('bn_liked', id, setLiked);
    setError('');
    try {
      if (liked.includes(id)) { await cancelInterest(id); setLiked((s) => s.filter((x) => x !== id)); }
      else { await sendInterest(id); setLiked((s) => [...s, id]); }
    } catch (e) { setError(errorText(e)); }
  }

  const demoFiltered = useMemo(
    () => demoProfiles.filter((p) =>
      (p.name.includes(query) || p.job.includes(query) || p.study.includes(query) || p.place.includes(query)) &&
      (place === 'সব জেলা' || p.place === place)),
    [query, place],
  );
  const liveFiltered = useMemo(
    () => remote.filter((p) =>
      (p.name.includes(query) || p.job.includes(query) || p.study.includes(query) || p.place.includes(query))),
    [remote, query],
  );

  const shown: MemberCard[] = !live
    ? (section === 'favorites' ? demoProfiles.filter((p) => saved.includes(p.id))
      : section === 'matches' ? demoProfiles.filter((p) => liked.includes(p.id))
      : demoFiltered)
    : (section === 'favorites' || section === 'matches' ? remote : liveFiltered);

  const title = { demo: 'আপনার ড্যাশবোর্ড', search: 'জীবনসঙ্গী খুঁজুন', favorites: 'আপনার পছন্দের তালিকা', matches: 'আপনার আগ্রহের তালিকা', profile: live ? 'আমার প্রোফাইল' : 'আমার ডেমো প্রোফাইল' }[section];
  const desc = {
    demo: live ? 'আপনার অ্যাকাউন্টের সারসংক্ষেপ ও প্রস্তাবিত প্রোফাইল।' : 'নমুনা প্রোফাইল ও ফিচারগুলো ঘুরে দেখুন।',
    search: live ? 'জেলা ও পেশা অনুযায়ী অনুমোদিত সদস্যদের খুঁজুন।' : 'পছন্দ ও প্রয়োজন অনুযায়ী নমুনা প্রোফাইল খুঁজুন।',
    favorites: 'আপনি যেসব প্রোফাইল সংরক্ষণ করেছেন সেগুলো এখানে পাবেন।',
    matches: 'আপনি যেসব প্রোফাইলে আগ্রহ দেখিয়েছেন সেগুলো এখানে পাবেন।',
    profile: live ? 'আপনার তথ্য সম্পাদনা ও অনুমোদনের অবস্থা দেখুন।' : 'এটি একটি কাল্পনিক ডেমো সদস্য প্রোফাইল।',
  }[section];

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '30px 0 100px', minHeight: '75vh' }}>
        <div className="portal-hero">
          <div>
            <div className="eyebrow">বিবাহ নীড় • সদস্য এলাকা</div>
            <h1 style={{ color: 'var(--wine)', fontSize: 32, margin: '5px 0' }}>{title}</h1>
            <p className="muted" style={{ margin: 0 }}>{desc}</p>
          </div>
          <span className="pill">{live ? 'লগইন করা' : 'ডেমো মোড'}</span>
        </div>

        {!live && authChecked && (
          <div className="demo-note">
            এটি নিরাপদ ডেমো। সব প্রোফাইল ও তথ্য কাল্পনিক; আপনার পছন্দ ও আগ্রহ এই ব্রাউজারেই সাময়িকভাবে সংরক্ষিত হয়।{' '}
            <Link href="/login" style={{ color: 'var(--wine)', fontWeight: 700 }}>লগইন করুন</Link>
          </div>
        )}
        {error && <div className="form-msg" style={{ marginBottom: 18 }}>{error}</div>}

        {section === 'profile' && (live ? (
          <>
            <ProfileEditor />
            <PhotoManager />
            <button className="btn btn-outline" onClick={async () => { await signOut(); setReloadKey((k) => k + 1); }} style={{ marginTop: 18 }}>
              <LogOut size={16} /> লগআউট
            </button>
          </>
        ) : (
          <div className="card profile-panel">
            <div className="profile-avatar">BN</div>
            <div>
              <span className="pill"><BadgeCheck size={14} /> ডেমো সদস্য</span>
              <h2 style={{ color: 'var(--wine)', margin: '10px 0 3px' }}>ডেমো সদস্য</h2>
              <p className="muted">বাংলাদেশ · সদস্য প্রিভিউ</p>
              <div className="profile-facts"><span><ShieldCheck size={16} /> যাচাইয়ের প্রিভিউ</span><span><Crown size={16} /> ফ্রি ডেমো</span></div>
              <Link href="/login" className="btn btn-outline">লগইন পেজ দেখুন</Link>
            </div>
          </div>
        ))}

        {section === 'demo' && (
          <div className="stats-grid">
            {[
              { label: 'সংরক্ষিত প্রোফাইল', value: bn(saved.length), icon: <Bookmark /> },
              { label: 'আগ্রহ দেখানো', value: bn(liked.length), icon: <Heart /> },
              { label: live ? 'অনুমোদিত সদস্য' : 'নমুনা প্রোফাইল', value: bn(live ? remote.length : demoProfiles.length), icon: <Sparkles /> },
              { label: 'সদস্যপদ', value: live ? 'সক্রিয়' : 'ডেমো', icon: <Crown /> },
            ].map((x) => (
              <div className="card stat-card" key={x.label}><span>{x.icon}</span><small>{x.label}</small><b>{x.value}</b></div>
            ))}
          </div>
        )}

        {section === 'search' && (
          <div className="search-tools">
            <label className="search-box">
              <Search size={18} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="নাম, জেলা, পেশা বা শিক্ষা দিয়ে খুঁজুন" />
            </label>
            <label className="select-box">
              <SlidersHorizontal size={17} />
              <select value={place} onChange={(e) => setPlace(e.target.value)}>
                <option>সব জেলা</option>
                {DISTRICTS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
          </div>
        )}

        {section === 'matches' && live ? <MatchesPanel /> : null}

        {section !== 'profile' && !(section === 'matches' && live) && (
          <>
            <div className="portal-section-head">
              <h2>{section === 'favorites' ? 'সংরক্ষিত প্রোফাইল' : section === 'matches' ? 'আগ্রহ দেখানো প্রোফাইল' : section === 'search' ? 'ফলাফল' : 'প্রস্তাবিত প্রোফাইল'}</h2>
              {section !== 'search'
                ? <Link href="/search" className="text-link">সব প্রোফাইল দেখুন →</Link>
                : <span className="muted">{bn(shown.length)}টি ফলাফল</span>}
            </div>

            {loading ? <p className="muted">লোড হচ্ছে…</p> : shown.length ? (
              <div className="portal-grid">
                {shown.map((p) => (
                  <article className="card person-card" key={p.id}>
                    <div className="person-art">
                      <MemberPhoto photoId={p.photoId} initials={p.initials} />
                      {!live && <span className="verified"><BadgeCheck size={14} /> যাচাইকৃত ডেমো</span>}
                    </div>
                    <div className="person-content">
                      <h3>{p.name}</h3>
                      <p className="person-meta">{bn(p.age)} বছর <i>•</i> <MapPin size={14} />{p.place}</p>
                      <p className="person-meta"><GraduationCap size={15} />{p.study} <i>•</i> {p.job}</p>
                      <p className="person-about">{p.about}</p>
                      <div className="person-actions">
                        <button className={`btn ${liked.includes(p.id) ? 'btn-primary' : 'btn-outline'}`} onClick={() => like(p.id)}>
                          <Heart size={15} fill={liked.includes(p.id) ? 'currentColor' : 'none'} />
                          {liked.includes(p.id) ? 'আগ্রহ পাঠানো হয়েছে' : 'আগ্রহ'}
                        </button>
                        <button className={`icon-action ${saved.includes(p.id) ? 'chosen' : ''}`} onClick={() => save(p.id)} aria-label="সংরক্ষণ">
                          <Bookmark size={17} fill={saved.includes(p.id) ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Sparkles size={28} />
                <h3>{live ? 'এখনো কোনো প্রোফাইল নেই' : 'এখনো কোনো প্রোফাইল নেই'}</h3>
                <p>{live ? 'নতুন সদস্য অনুমোদিত হলে এখানে দেখা যাবে।' : 'প্রোফাইল সংরক্ষণ বা আগ্রহ দেখালে এখানে দেখা যাবে।'}</p>
                <Link href="/search" className="btn btn-primary">প্রোফাইল খুঁজুন</Link>
              </div>
            )}
          </>
        )}

        {section === 'demo' && (
          <div className="quick-links">
            <Link href="/search" className="card quick-card"><Search /><div><b>উন্নত সার্চ</b><small>জেলা ও পেশা অনুযায়ী খুঁজুন</small></div></Link>
            <Link href="/favorites" className="card quick-card"><Bookmark /><div><b>পছন্দের তালিকা</b><small>{bn(saved.length)}টি সংরক্ষিত প্রোফাইল</small></div></Link>
            <Link href="/matches" className="card quick-card"><Heart /><div><b>আগ্রহের তালিকা</b><small>{bn(liked.length)}টি আগ্রহ পাঠানো</small></div></Link>
          </div>
        )}
      </main>
    </>
  );
}
