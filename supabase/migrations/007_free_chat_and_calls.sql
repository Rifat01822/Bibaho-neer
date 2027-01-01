-- Free chat and audio-call signalling for matched members.
-- Access remains limited to the two users in a match, and blocked matches cannot message.

drop policy if exists messages_insert on public.messages;
create policy messages_insert
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1
    from public.conversations c
    join public.matches m on m.id = c.match_id
    where c.id = conversation_id
      and auth.uid() in (m.user_a, m.user_b)
      and not public.is_blocked(m.user_a, m.user_b)
  )
);

drop policy if exists call_members_receive on realtime.messages;
create policy call_members_receive
on realtime.messages for select to authenticated
using (
  realtime.topic() like 'call:%'
  and exists (
    select 1
    from public.conversations c
    join public.matches m on m.id = c.match_id
    where c.id::text = substring(realtime.topic() from 6)
      and auth.uid() in (m.user_a, m.user_b)
      and not public.is_blocked(m.user_a, m.user_b)
  )
);

drop policy if exists call_members_send on realtime.messages;
create policy call_members_send
on realtime.messages for insert to authenticated
with check (
  realtime.topic() like 'call:%'
  and exists (
    select 1
    from public.conversations c
    join public.matches m on m.id = c.match_id
    where c.id::text = substring(realtime.topic() from 6)
      and auth.uid() in (m.user_a, m.user_b)
      and not public.is_blocked(m.user_a, m.user_b)
  )
);
