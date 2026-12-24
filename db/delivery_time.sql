alter table public.customer_records add column delivery_time text
 check (delivery_time is null or (delivery_on is not null and delivery_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'));
