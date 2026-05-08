-- Holdings: one row per symbol (upsert on save)
create table if not exists holdings (
  id           bigserial primary key,
  symbol       text not null unique,
  shares       numeric(15, 6) not null default 0,
  average_price numeric(15, 6) not null default 0,
  updated_at   timestamptz not null default now()
);

-- Investment records: every manual purchase log
create table if not exists investment_records (
  id                bigserial primary key,
  symbol            text not null,
  investment_amount numeric(15, 2) not null,
  price_per_share   numeric(15, 6) not null,
  shares            numeric(15, 6) not null,
  created_at        timestamptz not null default now()
);

create index if not exists idx_investment_records_symbol on investment_records (symbol);
create index if not exists idx_investment_records_created_at on investment_records (created_at desc);

-- Enable Row Level Security (open read/write — tighten for multi-user)
alter table holdings enable row level security;
alter table investment_records enable row level security;

create policy "Allow all" on holdings for all using (true) with check (true);
create policy "Allow all" on investment_records for all using (true) with check (true);
