drop policy if exists "photos admin moderation update" on public.profile_photos;
create policy "photos admin moderation update"
on public.profile_photos for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "verification admin update" on public.verification_requests;
create policy "verification admin update"
on public.verification_requests for update to authenticated
using (public.is_admin())
with check (public.is_admin());
