import Header from '@/components/Header';
import AdminPanel from '@/components/AdminPanel';

export default function AdminPage() {
  return (
    <>
      <Header />
      <main className="container" style={{ padding: '48px 0 100px' }}>
        <p className="eyebrow">অ্যাডমিন প্যানেল</p>
        <h1 style={{ color: 'var(--wine)', fontSize: 36, margin: '6px 0 24px' }}>অনুমোদন ও যাচাই</h1>
        <AdminPanel />
      </main>
    </>
  );
}
