-- 004: live chat. Sends realtime inserts to subscribed clients and keeps conversation order fresh.
-- Apply after 003 in a staging project first.

alter publication supabase_realtime add table public.messages;

-- Runs with definer rights so it can update the conversation after a permitted message insert.
create or replace function public.touch_conversation() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger messages_touch_conversation after insert on public.messages for each row execute function public.touch_conversation();
