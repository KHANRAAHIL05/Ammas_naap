-- Existing rows without verified ownership remain inaccessible until assigned.
alter table public.customer_records add column owner_id uuid references auth.users(id),
 drop constraint customer_records_serial_number_key, add unique(owner_id,serial_number);
alter table public.employees add column owner_id uuid references auth.users(id);
alter table public.finance_entries add column owner_id uuid references auth.users(id);
alter table public.sent_bills add column owner_id uuid references auth.users(id);
alter table public.leave_rates drop constraint leave_rates_pkey, add column owner_id uuid references auth.users(id), add unique(owner_id,month);
create index staff_owner on public.employees(owner_id);
create index finance_owner on public.finance_entries(owner_id,day);
create index bills_owner on public.sent_bills(owner_id,confirmed_at);
drop function public.finance_report(date);
drop function public.employee_month(jsonb);
drop function public.rate_for(date);
drop function public.silai_restore_v1(jsonb,jsonb);
create function public.rate_for(m date, actor uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce((select to_jsonb(r) from public.leave_rates r where r.owner_id=actor and month<=m order by month desc limit 1),
 '{"paid":0,"half_day":0,"full_day":0}'::jsonb);
$$;
create or replace function public.employee_month(cmd jsonb, actor uuid) returns setof jsonb
language plpgsql security invoker set search_path='' as $$
declare
  d date := (cmd->>'date')::date;
  m date := date_trunc('month',d)::date;
  eid uuid := (cmd->>'employee')::uuid;
  amt bigint := (cmd->>'amount')::bigint;
begin
  if d is null or d > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Invalid date' using errcode='22007';
  end if;
  if cmd->>'op' not in ('add','list','report') then
    perform 1 from public.employees where owner_id=actor and id=eid and archived_at is null for update;
    if not found then raise exception 'Inactive employee'; end if;
  end if;
  case cmd->>'op'
    when 'list' then null;
    when 'report' then null;
    when 'archive' then
      update public.employees set archived_at=now() where owner_id=actor and id=eid;
    when 'add' then
      insert into public.employees(owner_id,id,name,phone) values(actor,eid,trim(cmd->>'name'),cmd->>'phone');
      insert into public.employee_salaries values(eid,m,amt);
    when 'salary' then
      insert into public.employee_salaries values(eid,m,amt)
        on conflict(employee_id,month) do update set amount=excluded.amount;
    when 'mark' then
      insert into public.employee_attendance values(eid,d,cmd->>'mark')
        on conflict(employee_id,day) do update set mark=excluded.mark;
    when 'advance' then
      insert into public.employee_advances(id,employee_id,day,amount)
        values((cmd->>'id')::uuid,eid,d,amt) on conflict(id) do nothing;
    when 'removeAdvance' then
      delete from public.employee_advances where employee_id=eid and id=(cmd->>'id')::uuid and day=d;
    else raise exception 'Unknown action';
  end case;
  return query select jsonb_build_object(
    'id',e.id,'name',e.name,'phone',e.phone,
    'rates',public.rate_for(m,actor),
    'salary',(select amount from public.employee_salaries where employee_id=e.id and month<=m order by month desc limit 1),
    'marks',coalesce((select jsonb_object_agg(day,mark) from public.employee_attendance
      where employee_id=e.id and day>=m and day<m+interval '1 month'),'{}'::jsonb),
    'advances',coalesce((select jsonb_agg(jsonb_build_object('id',id,'day',day,'amount',amount) order by day desc,created_at desc)
      from public.employee_advances where employee_id=e.id and day>=m and day<m+interval '1 month'),'[]'::jsonb)
  ) from public.employees e where e.owner_id=actor and (e.archived_at is null or (cmd->>'op'='report' and (e.archived_at at time zone 'Asia/Kolkata')::date>=(m+interval '1 month')::date)) order by e.created_at,e.id;
end $$;
revoke all on function public.employee_month(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.employee_month(jsonb,uuid) to service_role;
create function public.finance_report(d date, actor uuid) returns table(entries jsonb,staff jsonb,rates jsonb)
language sql stable security invoker set search_path='' as $$
 with period as (select date_trunc('month',d)::date m,date_trunc('week',d)::date w)
 select coalesce((select jsonb_agg(jsonb_build_object('id',id,'day',day,'category',category,'name',name,'amount',amount)
   order by day desc,created_at desc,id) from public.finance_entries
   where owner_id=actor and not voided and day>=least(m,w) and day<greatest(m+interval '1 month',w+7)), '[]'::jsonb),
 coalesce((select jsonb_agg(p) from public.employee_month(jsonb_build_object('op','report','date',m),actor) p),'[]'::jsonb),
 public.rate_for(m,actor) from period;
$$;
revoke all on function public.rate_for(date,uuid),public.finance_report(date,uuid) from public,anon,authenticated;
grant execute on function public.rate_for(date,uuid),public.finance_report(date,uuid) to service_role;
create or replace function public.silai_restore_v1(items jsonb, expected jsonb, actor uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  lock table public.customer_records in share row exclusive mode;
  if expected is distinct from (select coalesce(jsonb_object_agg(id,updated_at),'{}'::jsonb) from public.customer_records where owner_id=actor)
    or jsonb_typeof(items) is distinct from 'array' then
    raise exception 'Reload before restoring' using errcode='PT409';
  end if;
  delete from public.customer_records where owner_id=actor;
  insert into public.customer_records (owner_id,id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,ghera,plates,zipper,dupatta_length,salwar_length,salwar_belt,salwar_pahuncha_length,salwar_pahuncha_width,salwar_thighs,salwar_lehnga,salwar_blouse,plazo_length,plazo_belt,plazo_pahuncha_length,plazo_pahuncha_width,plazo_thighs,plazo_lehnga,plazo_blouse,garment_count,accepted_on,delivery_on,delivery_time,notes,created_at,updated_at)
    select actor,id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,ghera,plates,zipper,dupatta_length,salwar_length,salwar_belt,salwar_pahuncha_length,salwar_pahuncha_width,salwar_thighs,salwar_lehnga,salwar_blouse,plazo_length,plazo_belt,plazo_pahuncha_length,plazo_pahuncha_width,plazo_thighs,plazo_lehnga,plazo_blouse,garment_count,accepted_on,delivery_on,delivery_time,notes,created_at,updated_at from jsonb_populate_recordset(null::public.customer_records,items);
end $$;
revoke all on function public.silai_restore_v1(jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.silai_restore_v1(jsonb,jsonb,uuid) to service_role;
-- Reject new ownerless writes, while retaining pre-migration rows.
do $$ declare t text; begin
 foreach t in array array['employees','customer_records','finance_entries','leave_rates','sent_bills'] loop
 execute format('alter table public.%I add constraint require_owner check(owner_id is not null) not valid',t);
 end loop;
end $$;

create table public.app_pins(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 pin_hash text not null, failures int not null default 0, blocked_until timestamptz
);
create table public.app_unlocks(
 token_hash bytea primary key, owner_id uuid not null references public.app_pins(owner_id) on delete cascade,
 expires_at timestamptz not null
);
create index unlock_owner on public.app_unlocks(owner_id,expires_at);
alter table public.app_pins enable row level security;
alter table public.app_unlocks enable row level security;
revoke all on public.app_pins,public.app_unlocks from public,anon,authenticated;
grant select,insert,update,delete on public.app_pins,public.app_unlocks to service_role;

create function public.account_lock(actor uuid, op text, code text, ticket text)
returns table(result text) language plpgsql security invoker set search_path='' as $$
declare
 cfg public.app_pins%rowtype;
 key_hash bytea:=extensions.digest(ticket,'sha256');
begin
 if op='check' then
   return query select case when exists(select from public.app_unlocks where token_hash=key_hash and owner_id=actor and expires_at>now()) then 'open' else 'locked' end;
   return;
 elsif op='touch' then
   update public.app_unlocks set expires_at=now()+interval '5 minutes' where token_hash=key_hash and owner_id=actor and expires_at>now();
   result:=case when found then 'open' else 'locked' end;
   return next;return;
 elsif op='lock' then
   delete from public.app_unlocks where token_hash=key_hash and owner_id=actor;
   return query select 'locked'::text;return;
 end if;
 perform pg_advisory_xact_lock(hashtext(actor::text));
 select * into cfg from public.app_pins where owner_id=actor for update;
 if op='status' or (cfg.owner_id is null and op<>'setup') then
   return query select case when cfg.owner_id is null then 'setup' else 'locked' end;return;
 end if;
 if cfg.blocked_until>now() then return query select 'blocked'::text;return;end if;
 if code is null or code !~ '^[0-9]{6}$' or length(ticket)<>36 then return query select 'invalid'::text;return;end if;
 if op='setup' and cfg.owner_id is null then
   insert into public.app_pins(owner_id,pin_hash) values(actor,extensions.crypt(code,extensions.gen_salt('bf',11)));
 elsif op='unlock' then
   if extensions.crypt(code,cfg.pin_hash)<>cfg.pin_hash then
     update public.app_pins set failures=(failures+1)%5,
       blocked_until=case when failures>=4 then now()+interval '15 minutes' end where owner_id=actor;
     return query select case when cfg.failures>=4 then 'blocked' else 'invalid' end;return;
   end if;
   update public.app_pins set failures=0,blocked_until=null where owner_id=actor;
 else return query select 'locked'::text;return;
 end if;
 delete from public.app_unlocks where owner_id=actor and expires_at<=now();
 insert into public.app_unlocks values(key_hash,actor,now()+interval '5 minutes');
 return query select 'open'::text;
end $$;
revoke all on function public.account_lock(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.account_lock(uuid,text,text,text) to service_role;
