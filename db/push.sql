create extension if not exists pg_cron;
create extension if not exists pg_net;
create table public.naap_devices (
  id uuid primary key default gen_random_uuid(), endpoint text unique not null,
  subscription jsonb not null, account text not null
);
create table public.naap_push_config (
  id int primary key check(id=1), keys jsonb not null
);
create table public.naap_jobs (
  day date primary key, ticket uuid default gen_random_uuid() not null,
  created_at timestamptz default now(), sent boolean default false
);
alter table public.naap_devices enable row level security;
alter table public.naap_push_config enable row level security;
alter table public.naap_jobs enable row level security;
revoke all on public.naap_devices,public.naap_push_config,public.naap_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.naap_devices to service_role;
grant select,insert on public.naap_push_config to service_role;

create function public.naap_claim(token uuid)
returns table (late bigint, today bigint, tomorrow bigint, soon bigint)
language sql security definer set search_path='' as $$
 with job as (
   update public.naap_jobs set sent=true where ticket=token and not sent
   and created_at>now()-interval '15 minutes' returning day
 )
 select count(*) filter(where delivery_on<day),count(*) filter(where delivery_on=day),
 count(*) filter(where delivery_on=day+1),count(*) filter(where delivery_on>day+1)
 from job join public.customer_records on delivery_on<=day+3 and status is distinct from 'Delivered'
 group by day
$$;
revoke all on function public.naap_claim(uuid) from public,anon,authenticated;
grant execute on function public.naap_claim(uuid) to service_role;

select cron.schedule('naap-morning','30 3 * * *',$job$
 with j as (
 insert into public.naap_jobs(day)
 select (now() at time zone 'Asia/Kolkata')::date where exists(select from public.naap_devices)
 on conflict do nothing returning ticket)
 select net.http_post(url:='https://ammas-naap.vercel.app/api/morning',
 body:=jsonb_build_object('ticket',ticket),timeout_milliseconds:=30000) from j;
$job$);
