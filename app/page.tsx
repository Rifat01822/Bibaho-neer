import Link from 'next/link';
import { ArrowRight, BadgeCheck, HeartHandshake, LockKeyhole, Search, ShieldCheck, Sparkles } from 'lucide-react';
import Header from '@/components/Header';

const features = [
  { icon: <Search size={22} />, title: 'স্মার্ট সার্চ', text: 'এলাকা, শিক্ষা, পেশা ও পছন্দ অনুযায়ী প্রোফাইল খুঁজুন।' },
  { icon: <BadgeCheck size={22} />, title: 'প্রোফাইল যাচাই', text: 'যাচাই ও মডারেশন প্রক্রিয়ার মাধ্যমে আস্থা বাড়ান।' },
  { icon: <HeartHandshake size={22} />, title: 'পারস্পরিক ম্যাচ', text: 'দুই পক্ষের আগ্রহ মিললে যোগাযোগের সুযোগ তৈরি হয়।' },
  { icon: <LockKeyhole size={22} />, title: 'ব্যক্তিগত তথ্যের সুরক্ষা', text: 'যোগাযোগের তথ্য নিয়ন্ত্রণে রাখুন এবং নিরাপদ থাকুন।' },
];

const steps = [
  { title: 'প্রোফাইল তৈরি', text: 'সঠিক তথ্য ও পছন্দ দিয়ে প্রোফাইল সাজান।' },
  { title: 'যাচাই সম্পন্ন', text: 'প্রোফাইল পর্যালোচনার জন্য জমা দিন।' },
  { title: 'প্রোফাইল খুঁজুন', text: 'উপযুক্ত প্রাপ্তবয়স্ক সদস্যদের প্রোফাইল দেখুন।' },
  { title: 'পারস্পরিক আগ্রহ', text: 'দুই পক্ষের সম্মতি হলে যোগাযোগ করুন।' },
];

const plans = [
  { name: 'সাপ্তাহিক', text: 'স্বল্প সময়ের জন্য শুরু', featured: false },
  { name: 'মাসিক', text: 'আরও সময় নিয়ে খোঁজার সুযোগ', featured: true },
  { name: 'বার্ষিক', text: 'দীর্ঘমেয়াদি সদস্যপদ', featured: false },
];

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">বিশ্বাসের সঙ্গে নতুন পরিচয়ের শুরু</p>
              <h1>আপনার জীবনের গল্পে আসুক সুন্দর এক অধ্যায়।</h1>
              <p className="lead">
                বাংলাদেশের প্রাপ্তবয়স্কদের জন্য একটি আধুনিক, যত্নশীল ও গোপনীয়তাকে গুরুত্ব দেওয়া ম্যাট্রিমনি প্ল্যাটফর্ম।
              </p>
              <div className="hero-actions">
                <Link className="btn btn-primary" href="/register">
                  প্রোফাইল তৈরি করুন <ArrowRight size={17} />
                </Link>
                <Link className="btn btn-outline" href="/demo">ডেমো দেখুন</Link>
              </div>
              <ul className="trust-row">
                <li><ShieldCheck size={16} color="#287653" /> গোপনীয়তা সুরক্ষা</li>
                <li><BadgeCheck size={16} color="#9a7535" /> প্রোফাইল পর্যালোচনা</li>
                <li><LockKeyhole size={16} /> নিরাপদ সংযোগ</li>
              </ul>
            </div>

            <div className="hero-stage" aria-hidden="true">
              <div className="stage-blob" />
              <div className="stage-card">
                <div className="stage-avatar">বি</div>
                <span className="pill">একটি অর্থবহ পরিচয়ের পথে</span>
                <h2 className="stage-title">পরিচয়ে থাকুক আস্থা</h2>
                <p className="stage-text">সঠিক তথ্য, পারস্পরিক সম্মান এবং নিরাপদ যোগাযোগের ভিত্তিতে এগিয়ে চলুন।</p>
                <div className="stage-divider" />
                <div className="stage-stats">
                  <span><b>১৮+</b>প্রাপ্তবয়স্ক</span>
                  <span><b>নিরাপদ</b>তথ্য সুরক্ষা</span>
                  <span><b>বাংলাদেশ</b>কেন্দ্রিক</span>
                </div>
              </div>
              <div className="float-badge">
                <Sparkles size={18} color="#b38d4b" /> যত্ন নিয়ে তৈরি পরিচয়
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="section">
          <div className="container">
            <div className="section-head">
              <h2>জীবনসঙ্গী খোঁজার আরও সুন্দর উপায়</h2>
              <p>নিরাপত্তা ও ব্যক্তিগত তথ্যের সুরক্ষা বজায় রেখে পরিচিত হওয়ার প্রয়োজনীয় সুবিধা।</p>
            </div>
            <div className="feature-grid">
              {features.map((f) => (
                <div className="card feature" key={f.title}>
                  <div className="feature-icon">{f.icon}</div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="steps-band">
          <div className="container">
            <div className="section-head" style={{ margin: '0 auto', textAlign: 'left' }}>
              <h2>যেভাবে কাজ করে বিবাহ নীড়</h2>
              <p>সহজ, সম্মানজনক ও নিরাপদ ধাপে এগিয়ে চলুন।</p>
            </div>
            <ol className="steps">
              {steps.map((s, i) => (
                <li className="step" key={s.title}>
                  <span className="step-no">{['১', '২', '৩', '৪'][i]}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="membership" className="section">
          <div className="container" style={{ textAlign: 'center' }}>
            <div className="section-head">
              <h2>আপনার প্রয়োজন অনুযায়ী প্যাকেজ</h2>
              <p>মূল্য ও সুবিধা অ্যাডমিন প্যানেল থেকে নির্ধারণ করা হবে।</p>
            </div>
            <div className="plans">
              {plans.map((p) => (
                <article className={`card plan${p.featured ? ' plan-featured' : ''}`} key={p.name}>
                  <span className="pill">{p.featured ? 'জনপ্রিয়' : 'মেম্বারশিপ'}</span>
                  <h3>{p.name}</h3>
                  <p>{p.text}</p>
                  <Link href="/register" className={`btn ${p.featured ? 'btn-gold' : 'btn-outline'}`}>
                    বিস্তারিত দেখুন
                  </Link>
                </article>
              ))}
            </div>
            <p className="plan-note">bKash, Nagad ও কার্ড পেমেন্ট মার্চেন্ট অনুমোদন এবং গেটওয়ে কনফিগারেশনের পর চালু হবে।</p>
          </div>
        </section>

        <section className="cta-band">
          <div className="container cta-inner">
            <div>
              <h2>আপনার পরিচয়টি সুন্দরভাবে তুলে ধরুন।</h2>
              <p>একটি সৎ পরিচয় হতে পারে নতুন অধ্যায়ের শুরু।</p>
            </div>
            <Link href="/register" className="btn btn-light">
              প্রোফাইল তৈরি করুন <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer-inner">
          <span>© {new Date().getFullYear()} বিবাহ নীড়</span>
          <span>শুধুমাত্র ১৮ বছর বা তার বেশি বয়সীদের জন্য · গোপনীয়তা · নিরাপত্তা · শর্তাবলি</span>
        </div>
      </footer>
    </>
  );
}
