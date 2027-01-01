-- Add private identity assets without changing existing verification records.
-- Existing document_path remains the NID front image for backward compatibility.
alter table public.verification_requests
  add column if not exists document_back_path text,
  add column if not exists selfie_path text;

alter table public.verification_requests alter column document_path drop not null;

-- Members may replace/remove their own private identity assets.
drop policy if exists identity_owner_update on public.verification_requests;
create policy identity_owner_update on public.verification_requests
  for update to authenticated
  using (user_id=auth.uid())
  with check (user_id=auth.uid());

drop policy if exists identity_owner_delete on storage.objects;
create policy identity_owner_delete on storage.objects
  for delete to authenticated
  using(bucket_id='identity-docs' and (storage.foldername(name))[1]=auth.uid()::text);

-- Owners may resubmit private assets, but not change admin review fields.
create or replace function public.protect_identity_asset_update()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if new.user_id <> auth.uid() then
    raise exception 'identity request owner mismatch';
  end if;
  if new.document_path is not null and left(new.document_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity document path';
  end if;
  if new.document_back_path is not null and left(new.document_back_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity back document path';
  end if;
  if new.selfie_path is not null and left(new.selfie_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity selfie path';
  end if;
  new.status := 'pending';
  new.reviewer_id := old.reviewer_id;
  new.reviewer_note := old.reviewer_note;
  new.reviewed_at := old.reviewed_at;
  return new;
end;
$$;

drop trigger if exists protect_identity_asset_update on public.verification_requests;
create trigger protect_identity_asset_update
  before update on public.verification_requests
  for each row execute function public.protect_identity_asset_update();

create or replace function public.protect_identity_asset_insert()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if new.user_id <> auth.uid() then
    raise exception 'identity request owner mismatch';
  end if;
  if new.document_path is not null and left(new.document_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity document path';
  end if;
  if new.document_back_path is not null and left(new.document_back_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity back document path';
  end if;
  if new.selfie_path is not null and left(new.selfie_path, char_length(auth.uid()::text || '/')) <> auth.uid()::text || '/' then
    raise exception 'invalid identity selfie path';
  end if;
  new.status := 'pending';
  new.reviewer_id := null;
  new.reviewer_note := null;
  new.reviewed_at := null;
  return new;
end;
$$;

drop trigger if exists protect_identity_asset_insert on public.verification_requests;
create trigger protect_identity_asset_insert
  before insert on public.verification_requests
  for each row execute function public.protect_identity_asset_insert();
