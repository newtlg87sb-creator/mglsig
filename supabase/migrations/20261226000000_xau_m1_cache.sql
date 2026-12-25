begin;

create table if not exists public.xau_m1_candles (
    symbol text not null default 'XAU/USD',
    interval text not null default '1min',
    open_time timestamptz not null,
    open numeric(20, 8) not null,
    high numeric(20, 8) not null,
    low numeric(20, 8) not null,
    close numeric(20, 8) not null,
    volume numeric(20, 8) not null default 0,
    updated_at timestamptz not null default pg_catalog.now(),
    primary key (symbol, interval, open_time)
);

create index if not exists xau_m1_candles_time_idx
    on public.xau_m1_candles (open_time desc);

alter table public.xau_m1_candles enable row level security;
revoke all on table public.xau_m1_candles from public, anon, authenticated;
grant all on table public.xau_m1_candles to service_role;

notify pgrst, 'reload schema';

commit;
