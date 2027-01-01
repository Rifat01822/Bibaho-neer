import Link from 'next/link';
import Header from '@/components/Header';

export default async function ResultPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const text = status === 'success'
    ? 'পেমেন্ট গ্রহণ করা হয়েছে। সদস্যপদ কিছুক্ষণের মধ্যে সক্রিয় হবে।'
    : status === 'cancel' ? 'পেমেন্ট বাতিল করা হয়েছে।' : 'পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।';
  return (
    <>
      <Header />
      <main className="container" style={{ padding: '70px 0', maxWidth: 560 }}>
        <div className="card auth-card">
          <h1 style={{ color: 'var(--wine)', fontSize: 28 }}>পেমেন্ট অবস্থা</h1>
          <p className="muted" style={{ margin: '12px 0 22px' }}>{text}</p>
          <Link href="/profile" className="btn btn-primary">প্রোফাইলে ফিরুন</Link>
        </div>
      </main>
    </>
  );
}
