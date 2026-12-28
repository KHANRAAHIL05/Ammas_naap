-- Apply once after review. All amounts are integer paise.
create table public.employees (
  id uuid primary key, name text not null check(length(trim(name)) between 1 and 100),
  phone text not null check(phone ~ '^\+?[0-9]{7,15}$'),
  created_at timestamptz not null default now()
);
create table public.employee_attendance (
  employee_id uuid references public.employees not null,
  day date not null, mark text not null check(mark in ('A','P')),
  primary key(employee_id,day)
);
create table public.employee_salaries (
  employee_id uuid references public.employees not null,
  month date not null check(extract(day from month)=1),
  amount bigint not null check(amount between 1 and 99999999999),
  primary key(employee_id,month)
);
create table public.employee_advances (
  id uuid primary key, employee_id uuid references public.employees not null,
  day date not null, amount bigint not null check(amount between 1 and 99999999999),
  created_at timestamptz not null default now()
);
create index employee_advances_month on public.employee_advances(employee_id,day);
alter table public.employees enable row level security;
alter table public.employee_attendance enable row level security;
alter table public.employee_salaries enable row level security;
alter table public.employee_advances enable row level security;
revoke all on public.employees,public.employee_attendance,public.employee_salaries,public.employee_advances from public,anon,authenticated;
grant select,insert,update,delete on public.employees,public.employee_attendance,public.employee_salaries,public.employee_advances to service_role;

create function public.employee_month(cmd jsonb) returns setof jsonb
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
  case cmd->>'op'
    when 'list' then null;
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
    'salary',(select amount from public.employee_salaries where employee_id=e.id and month<=m order by month desc limit 1),
    'marks',coalesce((select jsonb_object_agg(day,mark) from public.employee_attendance
      where employee_id=e.id and day>=m and day<m+interval '1 month'),'{}'::jsonb),
    'advances',coalesce((select jsonb_agg(jsonb_build_object('id',id,'day',day,'amount',amount) order by day desc,created_at desc)
      from public.employee_advances where employee_id=e.id and day>=m and day<m+interval '1 month'),'[]'::jsonb)
  ) from public.employees e order by e.created_at,e.id;
end $$;
revoke all on function public.employee_month(jsonb) from public,anon,authenticated;
grant execute on function public.employee_month(jsonb) to service_role;
