import Link from 'next/link';
import { Heart, Menu } from 'lucide-react';

export default function Header() {
  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark"><Heart size={19} fill="currentColor" /></span>
          <span className="brand-text">
            <b>বিবাহ নীড়</b>
            <small>বিশ্বাস • সম্মান • সম্পর্ক</small>
          </span>
        </Link>
        <nav className="desktop-nav">
          <Link href="/#how">যেভাবে কাজ করে</Link>
          <Link href="/#features">ফিচার</Link>
          <Link href="/#membership">মেম্বারশিপ</Link>
          <Link href="/login">লগইন</Link>
          <Link className="btn btn-primary btn-sm" href="/register">প্রোফাইল তৈরি</Link>
        </nav>
        <Link href="/login" className="mobile-cta" aria-label="লগইন"><Menu size={20} /></Link>
      </div>
    </header>
  );
}
