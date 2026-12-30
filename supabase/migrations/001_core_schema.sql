-- Bibaho Neer schema v2 starter. Review in a staging Supabase project before production.
create extension if not exists pgcrypto;
create type public.gender_t as enum ('male','female');
create type public.profile_status_t as enum ('draft','pending','approved','rejected','suspended');
create type public.verify_status_t as enum ('none','pending','verified','rejected');
create type public.interest_kind_t as enum ('interest','super');
create type public.interest_status_t as enum ('pending','accepted','declined','cancelled');
create type public.plan_t as enum ('weekly','monthly','yearly');
create type public.report_status_t as enum ('open','reviewing','closed','dismissed');
create type public.payment_status_t as enum ('initiated','pending','paid','failed','cancelled','refunded');

create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(char_length(display_name) between 2 and 60),
 gender public.gender_t not null,
 birth_date date not null check(birth_date <= (current_date - interval '18 years')::date),
 division text not null, district text not null, upazila text,
 height_cm int check(height_cm between 120 and 230), marital_status text,
 religion text, education text, profession text, bio text check(char_length(bio)<=600),
 partner_expectation text check(char_length(partner_expectation)<=600),
 family_type text, family_values text, smoking text, wants_children text,
 status public.profile_status_t not null default 'draft',
 verify_status public.verify_status_t not null default 'none',
 is_visible boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.profile_private (
 user_id uuid primary key references public.profiles(user_id) on delete cascade,
 mobile text not null check(mobile ~ '^01[0-9]{9}$'),
 nid_document_path text,
 contact_sharing_enabled boolean not null default false
);
create table public.profile_photos (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade,
 storage_path text not null unique, is_primary boolean not null default false,
 moderation_status text not null default 'pending' check(moderation_status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
create unique index one_primary_photo_per_user on public.profile_photos(user_id) where is_primary;
create table public.interests (
 id uuid primary key default gen_random_uuid(), from_id uuid not null references public.profiles(user_id) on delete cascade,
 to_id uuid not null references public.profiles(user_id) on delete cascade,
 kind public.interest_kind_t not null default 'interest', status public.interest_status_t not null default 'pending',
 created_at timestamptz not null default now(), unique(from_id,to_id), check(from_id<>to_id)
);
create table public.matches (
 id uuid primary key default gen_random_uuid(), user_a uuid not null references public.profiles(user_id) on delete cascade,
 user_b uuid not null references public.profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(), unique(user_a,user_b), check(user_a<user_b)
);
create table public.conversations (
 id uuid primary key default gen_random_uuid(), match_id uuid not null unique references public.matches(id) on delete cascade,
 created_at timestamptz not null default now(), last_message_at timestamptz
);
create table public.messages (
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_id uuid not null references public.profiles(user_id) on delete cascade,
 body text not null check(char_length(body) between 1 and 2000), read_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.favorites (
 user_id uuid not null references public.profiles(user_id) on delete cascade,
 profile_id uuid not null references public.profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,profile_id), check(user_id<>profile_id)
);
create table public.subscription_plans (
 id uuid primary key default gen_random_uuid(), code public.plan_t not null unique,
 name text not null, price_bdt numeric(10,2) not null check(price_bdt>=0), duration_days int not null check(duration_days>0),
 features jsonb not null default '[]'::jsonb, is_active boolean not null default true, created_at timestamptz not null default now()
);
create table public.subscriptions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade,
 plan_id uuid not null references public.subscription_plans(id), starts_at timestamptz not null default now(),
 ends_at timestamptz not null, active boolean not null default true, provider_ref text unique,
 created_at timestamptz not null default now(), check(ends_at>starts_at)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade,
 plan_id uuid not null references public.subscription_plans(id), amount_bdt numeric(10,2) not null check(amount_bdt>0),
 currency text not null default 'BDT' check(currency='BDT'), provider text not null check(provider in ('bkash','nagad','card','sslcommerz')),
 status public.payment_status_t not null default 'initiated', provider_transaction_id text unique,
 gateway_session_id text, idempotency_key text not null unique, paid_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.payment_webhooks (
 id uuid primary key default gen_random_uuid(), provider text not null, event_key text not null unique,
 payload jsonb not null, signature_valid boolean not null default false, processed_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.blocks (
 blocker_id uuid not null references public.profiles(user_id) on delete cascade,
 blocked_id uuid not null references public.profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(), primary key(blocker_id,blocked_id), check(blocker_id<>blocked_id)
);
create table public.reports (
 id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles(user_id) on delete cascade,
 target_id uuid not null references public.profiles(user_id) on delete cascade, reason text not null check(char_length(reason) between 3 and 500),
 status public.report_status_t not null default 'open', admin_note text, created_at timestamptz not null default now(), check(reporter_id<>target_id)
);
create table public.verification_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade,
 document_path text not null, status public.verify_status_t not null default 'pending', reviewer_id uuid references auth.users(id),
 reviewer_note text, created_at timestamptz not null default now(), reviewed_at timestamptz
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(user_id) on delete cascade,
 kind text not null, title text not null, body text not null, data jsonb not null default '{}'::jsonb,
 read_at timestamptz, created_at timestamptz not null default now()
);
create table public.profile_views (
 viewer_id uuid not null references public.profiles(user_id) on delete cascade,
 profile_id uuid not null references public.profiles(user_id) on delete cascade,
 viewed_at timestamptz not null default now(), primary key(viewer_id,profile_id), check(viewer_id<>profile_id)
);
create table public.user_settings (
 user_id uuid primary key references public.profiles(user_id) on delete cascade,
 show_profile boolean not null default true, allow_messages boolean not null default true,
 email_notifications boolean not null default true, in_app_notifications boolean not null default true,
 updated_at timestamptz not null default now()
);
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade, role text not null default 'admin' check(role in ('admin','moderator','support')));
create table public.admin_audit_logs (
 id uuid primary key default gen_random_uuid(), admin_id uuid not null references auth.users(id),
 action text not null, target_type text, target_id text, details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

create index profiles_discovery_idx on public.profiles(status,is_visible,gender,district);
create index interests_to_idx on public.interests(to_id,status);
create index messages_conversation_idx on public.messages(conversation_id,created_at desc);
create index subscriptions_user_active_idx on public.subscriptions(user_id,active,ends_at desc);
create index payments_user_idx on public.payments(user_id,created_at desc);
create index reports_status_idx on public.reports(status,created_at desc);
create index notifications_user_idx on public.notifications(user_id,created_at desc);

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.admins where user_id=auth.uid() and role in ('admin','moderator','support'));
$$;
create or replace function public.is_blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.blocks x where (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a));
$$;
create or replace function public.has_active_sub(uid uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.subscriptions s where s.user_id=uid and s.active and s.ends_at>now());
$$;
create or replace function public.is_matched(a uuid,b uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from public.matches m where m.user_a=least(a,b) and m.user_b=greatest(a,b));
$$;
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- Never allow members to self-approve or self-verify, including via UPDATE.
create or replace function public.protect_profile_moderation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.role()='service_role' or public.is_admin() then return new; end if;
 if tg_op='INSERT' then new.status:='draft'; new.verify_status:='none';
 else
  if new.status is distinct from old.status then new.status:=old.status; end if;
  if new.verify_status is distinct from old.verify_status then new.verify_status:=old.verify_status; end if;
 end if;
 return new;
end $$;
create trigger protect_profile_moderation before insert or update on public.profiles for each row execute function public.protect_profile_moderation();

-- Mutual interest creates one canonical match and conversation.
create or replace function public.make_match() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare mid uuid;
begin
 if exists(select 1 from public.interests i where i.from_id=new.to_id and i.to_id=new.from_id and i.status in ('pending','accepted'))
 and not public.is_blocked(new.from_id,new.to_id) then
  insert into public.matches(user_a,user_b) values(least(new.from_id,new.to_id),greatest(new.from_id,new.to_id))
  on conflict(user_a,user_b) do update set user_a=excluded.user_a returning id into mid;
  insert into public.conversations(match_id) values(mid) on conflict(match_id) do nothing;
  update public.interests set status='accepted' where (from_id=new.from_id and to_id=new.to_id) or (from_id=new.to_id and to_id=new.from_id);
 end if;
 return new;
end $$;
create trigger interests_make_match after insert on public.interests for each row execute function public.make_match();

-- RLS
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.profile_photos enable row level security;
alter table public.interests enable row level security;
alter table public.matches enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.favorites enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.payment_webhooks enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.verification_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.profile_views enable row level security;
alter table public.user_settings enable row level security;
alter table public.admins enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated using ((status='approved' and is_visible and not public.is_blocked(auth.uid(),user_id)) or user_id=auth.uid() or public.is_admin());
create policy profiles_insert on public.profiles for insert to authenticated with check(user_id=auth.uid());
create policy profiles_update on public.profiles for update to authenticated using(user_id=auth.uid() or public.is_admin()) with check(user_id=auth.uid() or public.is_admin());
create policy private_select on public.profile_private for select to authenticated using(user_id=auth.uid() or public.is_admin() or (public.is_matched(auth.uid(),user_id) and public.has_active_sub(auth.uid()) and contact_sharing_enabled));
create policy private_owner_insert on public.profile_private for insert to authenticated with check(user_id=auth.uid());
create policy private_owner_update on public.profile_private for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy photos_select on public.profile_photos for select to authenticated using(user_id=auth.uid() or public.is_admin() or exists(select 1 from public.profiles p where p.user_id=profile_photos.user_id and p.status='approved' and p.is_visible and not public.is_blocked(auth.uid(),p.user_id) and profile_photos.moderation_status='approved'));
create policy photos_owner_write on public.profile_photos for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy interests_select on public.interests for select to authenticated using(from_id=auth.uid() or to_id=auth.uid());
create policy interests_insert on public.interests for insert to authenticated with check(from_id=auth.uid() and not public.is_blocked(from_id,to_id) and exists(select 1 from public.profiles p where p.user_id=to_id and p.status='approved' and p.is_visible));
create policy interests_update_recipient on public.interests for update to authenticated using(to_id=auth.uid()) with check(to_id=auth.uid());
create policy matches_select on public.matches for select to authenticated using(auth.uid() in(user_a,user_b));
create policy conversations_select on public.conversations for select to authenticated using(exists(select 1 from public.matches m where m.id=match_id and auth.uid() in(m.user_a,m.user_b)));
create policy messages_select on public.messages for select to authenticated using(exists(select 1 from public.conversations c join public.matches m on m.id=c.match_id where c.id=conversation_id and auth.uid() in(m.user_a,m.user_b)));
create policy messages_insert on public.messages for insert to authenticated with check(sender_id=auth.uid() and public.has_active_sub(auth.uid()) and exists(select 1 from public.conversations c join public.matches m on m.id=c.match_id where c.id=conversation_id and auth.uid() in(m.user_a,m.user_b) and not public.is_blocked(m.user_a,m.user_b)));
create policy favorites_own on public.favorites for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and not public.is_blocked(user_id,profile_id));
create policy plans_read on public.subscription_plans for select to authenticated using(is_active or public.is_admin());
create policy subs_read on public.subscriptions for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy payments_read on public.payments for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy blocks_own on public.blocks for all to authenticated using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());
create policy reports_insert on public.reports for insert to authenticated with check(reporter_id=auth.uid() and reporter_id<>target_id);
create policy reports_admin_read on public.reports for select to authenticated using(public.is_admin());
create policy reports_admin_update on public.reports for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy verification_owner_read on public.verification_requests for select to authenticated using(user_id=auth.uid() or public.is_admin());
create policy verification_owner_insert on public.verification_requests for insert to authenticated with check(user_id=auth.uid() and status='pending');
create policy notifications_own on public.notifications for select to authenticated using(user_id=auth.uid());
create policy notifications_update_own on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy views_own on public.profile_views for select to authenticated using(viewer_id=auth.uid());
create policy views_insert on public.profile_views for insert to authenticated with check(viewer_id=auth.uid() and not public.is_blocked(viewer_id,profile_id));
create policy settings_own on public.user_settings for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy admins_read on public.admins for select to authenticated using(public.is_admin());
create policy audit_admin_read on public.admin_audit_logs for select to authenticated using(public.is_admin());

-- Intentionally no client INSERT/UPDATE/DELETE policies on payments, subscriptions or webhook events.
-- Service-role Edge Functions must verify gateway signatures, amount, currency, order ownership and idempotency before writing.
-- Storage buckets: profile-photos (private; owner upload, approved-photo read via signed URLs) and identity-docs (private; owner upload, admin-only read).
