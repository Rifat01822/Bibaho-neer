-- Private object storage for member photos and identity documents.
insert into storage.buckets (id, name, public)
values ('profile-photos', 'profile-photos', false),
       ('identity-docs', 'identity-docs', false)
on conflict (id) do update set public = false;

drop policy if exists "profile photos owner upload" on storage.objects;
create policy "profile photos owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "profile photos owner update" on storage.objects;
create policy "profile photos owner update"
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "profile photos owner delete" on storage.objects;
create policy "profile photos owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "profile photos approved read" on storage.objects;
create policy "profile photos approved read"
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

drop policy if exists "identity docs owner upload" on storage.objects;
create policy "identity docs owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'identity-docs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "identity docs owner delete" on storage.objects;
create policy "identity docs owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'identity-docs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "identity docs admin read" on storage.objects;
create policy "identity docs admin read"
on storage.objects for select to authenticated
using (bucket_id = 'identity-docs' and public.is_admin());
