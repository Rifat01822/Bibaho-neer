'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, Heart, Sparkles, UserRound } from 'lucide-react';
const items=[
 {href:'/demo',label:'হোম',icon:Home,active:['/demo','/']},
 {href:'/search',label:'খুঁজুন',icon:Search,active:['/search']},
 {href:'/favorites',label:'পছন্দ',icon:Heart,active:['/favorites']},
 {href:'/matches',label:'আগ্রহ',icon:Sparkles,active:['/matches']},
 {href:'/profile',label:'প্রোফাইল',icon:UserRound,active:['/profile']},
];
export default function BottomNav(){const pathname=usePathname();return <nav className="bottom-nav" aria-label="প্রধান নেভিগেশন">{items.map(item=>{const Icon=item.icon;const active=item.active.includes(pathname);return <Link key={item.href} href={item.href} aria-current={active?'page':undefined} className={`bottom-nav-item${active?' is-active':''}`}><span className="bottom-nav-icon"><Icon size={19} strokeWidth={active?2.5:1.9}/></span><span>{item.label}</span></Link>})}</nav>}
