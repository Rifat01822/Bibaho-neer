-- Let members submit a draft or rejected profile for moderation without
-- allowing them to self-approve or self-verify.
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
