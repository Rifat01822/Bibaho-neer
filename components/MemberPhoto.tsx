'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Shows a member's approved photo when one exists, otherwise the initials monogram.
export default function MemberPhoto({ photoId, initials }: { photoId?: string | null; initials: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!photoId || !supabase) return;
    let cancelled = false;
    supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      const res = await fetch('/api/photos/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ photoId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!cancelled && body.url) setUrl(body.url);
    });
    return () => { cancelled = true; };
  }, [photoId]);

  if (url) return <img src={url} alt="" className="person-photo" />;
  return <span className="person-monogram">{initials}</span>;
}
