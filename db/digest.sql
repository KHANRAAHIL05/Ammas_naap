create table public.delivery_digest_log (
  day date primary key, state text not null default 'claimed'
);
alter table public.delivery_digest_log enable row level security;
revoke all on public.delivery_digest_log from anon, authenticated, public;
grant select,insert,update on public.delivery_digest_log to service_role;

create function public.claim_delivery_digest()
returns table (day date, total bigint, summary text)
language sql security invoker set search_path='' as $$
  with clock as (select (now() at time zone 'Asia/Kolkata')::date as d),
  due as (
    select serial_number, delivery_on, d,
      row_number() over(order by delivery_on,serial_number) as n
    from public.customer_records cross join clock
    where status is distinct from 'Delivered' and delivery_on <= d+3
  ), claim as (
    insert into public.delivery_digest_log(day)
    select d from clock where exists(select 1 from due)
    on conflict do nothing returning day
  )
  select claim.day, count(*),
    string_agg('#'||serial_number||' ('||case
      when delivery_on < d then 'overdue'
      when delivery_on = d then 'today'
      when delivery_on = d+1 then 'tomorrow'
      else to_char(delivery_on,'DD Mon') end||')', ', ' order by n)
      filter(where n<=12) || case when count(*)>12 then ', plus '||(count(*)-12)||' more' else '' end
  from claim cross join due group by claim.day;
$$;
revoke all on function public.claim_delivery_digest() from public,anon,authenticated;
grant execute on function public.claim_delivery_digest() to service_role;
