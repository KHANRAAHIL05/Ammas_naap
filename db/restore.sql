create function public.silai_restore_v1(items jsonb, expected jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  lock table public.customer_records in share row exclusive mode;
  if expected is distinct from (select coalesce(jsonb_object_agg(id,updated_at),'{}'::jsonb) from public.customer_records)
    or jsonb_typeof(items) is distinct from 'array' then
    raise exception 'Reload before restoring' using errcode='PT409';
  end if;
  delete from public.customer_records where true;
  insert into public.customer_records (id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,notes,created_at,updated_at)
    select id,serial_number,name,phone,alternate_phone,garment_type,status,top_length,chest,upper_chest,waist,hip,shoulder,armhole,sleeve_length,sleeve_round,front_neck,back_neck,slit_length,bottom_length,bottom_waist,thigh,knee,ankle,blouse_length,apex_point,blouse_waist,notes,created_at,updated_at from jsonb_populate_recordset(null::public.customer_records,items);
end $$;
revoke all on function public.silai_restore_v1(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.silai_restore_v1(jsonb,jsonb) to service_role;
