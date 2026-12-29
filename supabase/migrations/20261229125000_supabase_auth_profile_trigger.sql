begin;

create or replace function public.handle_supabase_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
    v_username text;
begin
    v_username := coalesce(
        nullif(trim(new.raw_user_meta_data->>'username'), ''),
        split_part(coalesce(new.email, ''), '@', 1),
        'User'
    );

    insert into public."User control" (
        id,
        username,
        email,
        membership_type,
        membership_expires_at,
        membership_types,
        plan_expires_at,
        created_at,
        updated_at
    )
    values (
        new.id,
        v_username,
        new.email,
        'free',
        null,
        array[]::text[],
        '{}'::jsonb,
        pg_catalog.now(),
        pg_catalog.now()
    )
    on conflict (id) do update
    set
        email = coalesce(excluded.email, public."User control".email),
        username = case
            when coalesce(public."User control".username, '') = ''
                then excluded.username
            else public."User control".username
        end,
        updated_at = pg_catalog.now();

    return new;
end;
$$;

revoke all on function public.handle_supabase_auth_user_created()
    from public, anon, authenticated;
grant execute on function public.handle_supabase_auth_user_created()
    to service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_supabase_auth_user_created();

notify pgrst, 'reload schema';

commit;
