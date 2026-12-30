import type { Metadata } from 'next';
import './globals.css';
import BottomNav from '@/components/BottomNav';
export const metadata: Metadata = { title: 'বিবাহ নীড় | বিশ্বস্ত জীবনসঙ্গী খোঁজার প্ল্যাটফর্ম', description: 'বাংলাদেশের প্রাপ্তবয়স্কদের জন্য নিরাপদ ও আধুনিক ম্যাট্রিমনি প্ল্যাটফর্ম।' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="bn"><body>{children}<BottomNav /></body></html>; }
