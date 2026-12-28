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
  ) from public.employees e where e.archived_at is null or (cmd->>'op'='report' and (e.archived_at at time zone 'Asia/Kolkata')::date>=(m+interval '1 month')::date) order by e.created_at,e.id;
end $$;
revoke all on function public.employee_month(jsonb) from public,anon,authenticated;
grant execute on function public.employee_month(jsonb) to service_role;
