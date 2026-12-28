begin;

do $$
declare
    v_allowed record;
    v_definition text;
    v_expression text;
begin
    if to_regclass('public.subscription_orders') is null then
        raise exception 'Required table public.subscription_orders does not exist';
    end if;

    for v_allowed in
        select *
        from (values
            ('subscription_orders_pay_currency_check', 'pay_currency', 'wire'),
            ('subscription_orders_price_currency_check', 'price_currency', 'mnt')
        ) as allowed(constraint_name, column_name, value)
    loop
        select pg_catalog.pg_get_constraintdef(constraint_row.oid)
        into v_definition
        from pg_catalog.pg_constraint as constraint_row
        where constraint_row.conrelid = 'public.subscription_orders'::regclass
          and constraint_row.conname = v_allowed.constraint_name
          and constraint_row.contype = 'c';

        if v_definition is null
           or pg_catalog.strpos(v_definition, pg_catalog.quote_literal(v_allowed.value)) > 0 then
            continue;
        end if;

        v_expression := pg_catalog.regexp_replace(v_definition, '^CHECK \((.*)\)$', '\1');
        if v_expression = v_definition then
            raise exception 'Unable to extend constraint definition for %', v_allowed.constraint_name;
        end if;

        execute pg_catalog.format(
            'alter table public.subscription_orders drop constraint %I',
            v_allowed.constraint_name
        );
        execute pg_catalog.format(
            'alter table public.subscription_orders add constraint %I check ((%s) or %I = %L)',
            v_allowed.constraint_name,
            v_expression,
            v_allowed.column_name,
            v_allowed.value
        );
    end loop;
end;
$$;

commit;
