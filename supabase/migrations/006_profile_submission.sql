-- Allow a member to move their own profile from draft/rejected to pending.
-- Admins and the service role retain moderation controls.
create or replace function public.protect_profile_moderation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.role() = 'service_role' or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'draft';
    new.verify_status := 'none';
    return new;
  end if;

  if new.verify_status is distinct from old.verify_status then
    new.verify_status := old.verify_status;
  end if;

  if new.status is distinct from old.status then
    if old.status in ('draft', 'rejected') and new.status = 'pending' then
      new.status := 'pending';
    else
      new.status := old.status;
    end if;
  end if;

  return new;
end;
$$;

-- Allow approved photos of approved, visible, non-blocked profiles to be read.
drop policy if exists "photos_approved_member_read" on storage.objects;
create policy "photos_approved_member_read"
on storage.objects for select to authenticated
using (
  bucket_id = 'profile-photos'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
    or exists (
      select 1
      from public.profile_photos photo
      join public.profiles profile on profile.user_id = photo.user_id
      where photo.storage_path = name
        and photo.moderation_status = 'approved'
        and profile.status = 'approved'
        and profile.is_visible
        and not public.is_blocked(auth.uid(), profile.user_id)
    )
  )
);
