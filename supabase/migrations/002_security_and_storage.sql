-- 002: tighten interest updates, let senders withdraw interest, and set up private storage.
-- Apply after 001 in a staging project first.

-- Recipients may only accept or decline an interest; they cannot re-point it at someone else.
create or replace function public.protect_interest_update() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.role()='service_role' or public.is_admin() then return new; end if;
  if new.from_id is distinct from old.from_id or new.to_id is distinct from old.to_id or new.kind is distinct from old.kind then
    raise exception 'Only the status of an interest can be changed';
  end if;
  if new.status not in ('accepted','declined') then
    raise exception 'Recipients may only accept or decline an interest';
  end if;
  return new;
end $$;
create trigger interests_protect_update before update on public.interests for each row execute function public.protect_interest_update();

-- Senders can withdraw their own interest.
create policy interests_sender_delete on public.interests for delete to authenticated using(from_id=auth.uid());

-- Private storage buckets. Files live under a folder named after the owner's user id.
insert into storage.buckets(id,name,public) values ('profile-photos','profile-photos',false),('identity-docs','identity-docs',false)
on conflict(id) do nothing;

create policy photos_owner_upload on storage.objects for insert to authenticated
  with check(bucket_id='profile-photos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy photos_owner_read on storage.objects for select to authenticated
  using(bucket_id='profile-photos' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
create policy photos_owner_delete on storage.objects for delete to authenticated
  using(bucket_id='profile-photos' and (storage.foldername(name))[1]=auth.uid()::text);

create policy identity_owner_upload on storage.objects for insert to authenticated
  with check(bucket_id='identity-docs' and (storage.foldername(name))[1]=auth.uid()::text);
create policy identity_owner_or_admin_read on storage.objects for select to authenticated
  using(bucket_id='identity-docs' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
-- No client update/delete on identity documents; admins review them through the service role.
