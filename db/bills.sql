create table public.sent_bills (
  id uuid primary key,
  customer_name text not null check(length(customer_name)<=200),
  phone text not null check(phone ~ '^[1-9][0-9]{7,14}$'),
  serial_number integer check(serial_number>0),
  total_paise bigint not null check(total_paise>0),
  message text not null check(length(message) between 1 and 8000),
  bill_date date not null,
  confirmed_at timestamptz not null default now()
);
alter table public.sent_bills enable row level security;
revoke all on public.sent_bills from public,anon,authenticated;
grant select,insert on public.sent_bills to service_role;
create index sent_bills_recent on public.sent_bills(confirmed_at desc,id desc);
