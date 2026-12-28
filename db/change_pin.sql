create function public.change_app_pin(actor uuid, ticket text, code text, new_code text)
returns table(result text) language plpgsql security invoker set search_path='' as $$
declare
  current_key bytea := extensions.digest(ticket,'sha256');
  outcome text;
begin
  if code is null or new_code is null or code !~ '^[0-9]{6}$' or new_code !~ '^[0-9]{6}$' or code=new_code then
    return query select 'invalid'::text; return;
  end if;
  perform pg_advisory_xact_lock(hashtext(actor::text));
  perform 1 from public.app_unlocks where owner_id=actor and token_hash=current_key and expires_at>now() for update;
  if not found then return query select 'locked'::text; return; end if;
  -- Reuse the lock's verification and failed-attempt limits. Discard its temporary ticket.
  select a.result into outcome from public.account_lock(actor,'unlock',code,gen_random_uuid()::text) a;
  if outcome='open' then
    update public.app_pins set pin_hash=extensions.crypt(new_code,extensions.gen_salt('bf',11)) where owner_id=actor;
    delete from public.app_unlocks where owner_id=actor and token_hash<>current_key;
    return query select 'changed'::text;
  else
    return query select outcome;
  end if;
end $$;
revoke all on function public.change_app_pin(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.change_app_pin(uuid,text,text,text) to service_role;
