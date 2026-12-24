alter table public.customer_records
  alter column name drop not null,
  alter column garment_type drop not null,
  alter column phone drop not null,
  alter column phone drop default,
  add column ghera varchar(64) check (ghera !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plates varchar(64) check (plates !~* '(data:[[:space:]]*image/|;base64,)'),
  add column zipper varchar(64) check (zipper !~* '(data:[[:space:]]*image/|;base64,)'),
  add column dupatta_length varchar(64) check (dupatta_length !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_length varchar(64) check (salwar_length !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_belt varchar(64) check (salwar_belt !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_pahuncha_length varchar(64) check (salwar_pahuncha_length !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_pahuncha_width varchar(64) check (salwar_pahuncha_width !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_thighs varchar(64) check (salwar_thighs !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_lehnga varchar(64) check (salwar_lehnga !~* '(data:[[:space:]]*image/|;base64,)'),
  add column salwar_blouse varchar(64) check (salwar_blouse !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_length varchar(64) check (plazo_length !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_belt varchar(64) check (plazo_belt !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_pahuncha_length varchar(64) check (plazo_pahuncha_length !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_pahuncha_width varchar(64) check (plazo_pahuncha_width !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_thighs varchar(64) check (plazo_thighs !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_lehnga varchar(64) check (plazo_lehnga !~* '(data:[[:space:]]*image/|;base64,)'),
  add column plazo_blouse varchar(64) check (plazo_blouse !~* '(data:[[:space:]]*image/|;base64,)');
create or replace function public.silai_restore_v1(items jsonb, expected jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  lock table public.customer_records in share row exclusive mode;
  if expected is distinct from (select coalesce(jsonb_object_agg(id,updated_at),'{}'::jsonb) from public.customer_records)
    or jsonb_typeof(items) is distinct from 'array' then
    raise exception 'Reload before restoring' using errcode='PT409';
  end if;
  delete from public.customer_records where true;
  insert into public.customer_records (id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,ghera,plates,zipper,dupatta_length,salwar_length,salwar_belt,salwar_pahuncha_length,salwar_pahuncha_width,salwar_thighs,salwar_lehnga,salwar_blouse,plazo_length,plazo_belt,plazo_pahuncha_length,plazo_pahuncha_width,plazo_thighs,plazo_lehnga,plazo_blouse,notes,created_at,updated_at)
    select id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,ghera,plates,zipper,dupatta_length,salwar_length,salwar_belt,salwar_pahuncha_length,salwar_pahuncha_width,salwar_thighs,salwar_lehnga,salwar_blouse,plazo_length,plazo_belt,plazo_pahuncha_length,plazo_pahuncha_width,plazo_thighs,plazo_lehnga,plazo_blouse,notes,created_at,updated_at from jsonb_populate_recordset(null::public.customer_records,items);
end $$;
revoke all on function public.silai_restore_v1(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.silai_restore_v1(jsonb,jsonb) to service_role;
