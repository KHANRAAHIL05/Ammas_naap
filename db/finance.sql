-- All monetary amounts are paise. Reversals keep the original entry.
create table public.finance_entries(
 id uuid primary key, day date not null, name text not null check(length(trim(name)) between 1 and 100),
 category text not null check(category in ('Cash','UPI','Card','Material','Salary','Other')),
 amount bigint not null check(amount between 1 and 99999999999),
 created_at timestamptz not null default now(), voided boolean not null default false
);
create index finance_day on public.finance_entries(day) where not voided;
create table public.leave_rates(
 month date primary key check(extract(day from month)=1),
 full_day bigint not null check(full_day between 0 and 99999999999),
 half_day bigint not null check(half_day between 0 and 99999999999),
 paid integer not null check(paid between 0 and 31)
);
alter table public.finance_entries enable row level security;
alter table public.leave_rates enable row level security;
revoke all on public.finance_entries,public.leave_rates from public,anon,authenticated;
grant select,insert,update on public.finance_entries,public.leave_rates to service_role;

alter table public.employee_attendance drop constraint employee_attendance_mark_check,
 add constraint employee_attendance_mark_check check(mark in ('A','P','H'));
create function public.rate_for(m date) returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce((select to_jsonb(r) from public.leave_rates r where month<=m order by month desc limit 1),
 '{"paid":0,"half_day":0,"full_day":0}'::jsonb);
$$;
create or replace function public.employee_month(cmd jsonb) returns setof jsonb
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
    perform 1 from public.employees where id=eid and archived_at is null for update;
    if not found then raise exception 'Inactive employee'; end if;
  end if;
  case cmd->>'op'
    when 'list' then null;
    when 'report' then null;
    when 'archive' then
      update public.employees set archived_at=now() where id=eid;
    when 'add' then
      insert into public.employees(id,name,phone) values(eid,trim(cmd->>'name'),cmd->>'phone');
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
    'rates',public.rate_for(m),
    'salary',(select amount from public.employee_salaries where employee_id=e.id and month<=m order by month desc limit 1),
    'marks',coalesce((select jsonb_object_agg(day,mark) from public.employee_attendance
      where employee_id=e.id and day>=m and day<m+interval '1 month'),'{}'::jsonb),
    'advances',coalesce((select jsonb_agg(jsonb_build_object('id',id,'day',day,'amount',amount) order by day desc,created_at desc)
      from public.employee_advances where employee_id=e.id and day>=m and day<m+interval '1 month'),'[]'::jsonb)
  ) from public.employees e where e.archived_at is null or (cmd->>'op'='report' and (e.archived_at at time zone 'Asia/Kolkata')::date>=m) order by e.created_at,e.id;
end $$;
revoke all on function public.employee_month(jsonb) from public,anon,authenticated;
grant execute on function public.employee_month(jsonb) to service_role;

create function public.finance_report(d date) returns table(entries jsonb,staff jsonb,rates jsonb)
language sql stable security invoker set search_path='' as $$
 with period as (select date_trunc('month',d)::date m,date_trunc('week',d)::date w)
 select coalesce((select jsonb_agg(jsonb_build_object('id',id,'day',day,'category',category,'name',name,'amount',amount)
   order by day desc,created_at desc,id) from public.finance_entries
   where not voided and day>=least(m,w) and day<greatest(m+interval '1 month',w+7)), '[]'::jsonb),
 coalesce((select jsonb_agg(p) from public.employee_month(jsonb_build_object('op','report','date',m)) p),'[]'::jsonb),
 public.rate_for(m) from period;
$$;
revoke all on function public.rate_for(date),public.finance_report(date) from public,anon,authenticated;
grant execute on function public.rate_for(date),public.finance_report(date) to service_role;
