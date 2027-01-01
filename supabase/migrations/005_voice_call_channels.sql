-- 005: private realtime channels for audio-call signalling.
-- Topic format: call:<conversation uuid>. Only the two members of a match, with an active
-- membership for sending, can join or send on that topic. Audio itself goes peer-to-peer (WebRTC).
-- Apply after 004 in a staging project first.

create policy call_members_receive on realtime.messages for select to authenticated
using (
  realtime.topic() like 'call:%'
  and exists (
    select 1 from public.conversations c join public.matches m on m.id = c.match_id
    where c.id::text = substring(realtime.topic() from 6) and auth.uid() in (m.user_a, m.user_b)
  )
);

create policy call_members_send on realtime.messages for insert to authenticated
with check (
  realtime.topic() like 'call:%'
  and public.has_active_sub(auth.uid())
  and exists (
    select 1 from public.conversations c join public.matches m on m.id = c.match_id
    where c.id::text = substring(realtime.topic() from 6) and auth.uid() in (m.user_a, m.user_b)
  )
);
