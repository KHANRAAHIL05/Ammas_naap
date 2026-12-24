alter table public.customer_records
  add column garment_count integer check (garment_count > 0),
  add column accepted_on date,
  add column delivery_on date,
  add constraint delivery_order check (delivery_on >= accepted_on);
