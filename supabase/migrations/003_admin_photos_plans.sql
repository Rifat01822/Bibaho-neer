-- 003: admin moderation rights, photo self-approval fix, subscription plans, and audit logging.
-- Apply after 002 in a staging project first.

-- Owners must not be able to approve their own photos; only admins change moderation_status.
create or replace function public.protect_photo_moderation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.role()='service_role' or public.is_admin() then return new; end if;
  if tg_op='INSERT' then new.moderation_status:='pending';
  elsif new.moderation_status is distinct from old.moderation_status then new.moderation_status:=old.moderation_status;
  end if;
  return new;
end $$;
create trigger protect_photo_moderation before insert or update on public.profile_photos for each row execute function public.protect_photo_moderation();

-- Admin moderation rights
create policy photos_admin_update on public.profile_photos for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy verification_admin_update on public.verification_requests for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy audit_admin_insert on public.admin_audit_logs for insert to authenticated with check(public.is_admin() and admin_id=auth.uid());

-- Subscription plans. Prices are placeholders: review and set is_active=true when you are ready to sell.
insert into public.subscription_plans(code,name,price_bdt,duration_days,features,is_active) values
 ('weekly','সাপ্তাহিক',0,7,'["আগ্রহ পাঠানো","মেসেজ"]'::jsonb,false),
 ('monthly','মাসিক',0,30,'["আগ্রহ পাঠানো","মেসেজ","অগ্রাধিকার দেখানো"]'::jsonb,false),
 ('yearly','বার্ষিক',0,365,'["আগ্রহ পাঠানো","মেসেজ","অগ্রাধিকার দেখানো","কন্টাক্ট শেয়ারিং"]'::jsonb,false)
on conflict(code) do nothing;

-- Admins are granted by inserting into public.admins with the service role, e.g.:
-- insert into public.admins(user_id, role) values ('<auth user uuid>', 'admin');
