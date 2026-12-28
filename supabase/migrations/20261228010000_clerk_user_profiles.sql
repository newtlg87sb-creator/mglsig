begin;

create table if not exists public.clerk_user_profiles (
    clerk_user_id text primary key,
    external_id text,
    email text,
    email_verified boolean not null default false,
    email_addresses jsonb not null default '[]'::jsonb,
    primary_email_address_id text,
    phone_numbers jsonb not null default '[]'::jsonb,
    primary_phone_number_id text,
    username text,
    first_name text,
    last_name text,
    image_url text,
    public_metadata jsonb not null default '{}'::jsonb,
    unsafe_metadata jsonb not null default '{}'::jsonb,
    banned boolean not null default false,
    locked boolean not null default false,
    clerk_created_at timestamptz,
    clerk_updated_at timestamptz,
    last_sign_in_at timestamptz,
    deleted_at timestamptz,
    synced_at timestamptz not null default pg_catalog.now()
);

create index if not exists clerk_user_profiles_external_id_idx
    on public.clerk_user_profiles (external_id);

create index if not exists clerk_user_profiles_email_idx
    on public.clerk_user_profiles (lower(email));

alter table public.clerk_user_profiles enable row level security;
revoke all on table public.clerk_user_profiles from public, anon, authenticated;
grant all on table public.clerk_user_profiles to service_role;

notify pgrst, 'reload schema';

commit;
