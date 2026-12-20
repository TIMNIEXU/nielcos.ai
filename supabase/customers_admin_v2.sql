-- customers_admin_v2.sql — operator-only customer list for /app/customers.
-- Gated by can_triage_insurance() (the operator company flag). Returns one
-- row per registered company with member count, quote counts and last
-- activity. SECURITY DEFINER so it can read across tenants; the gate is
-- checked inside, non-operators get zero rows. Idempotent.

drop function if exists public.admin_customer_list();
create function public.admin_customer_list()
returns table (
  company_id uuid,
  company_name text,
  registered_at timestamptz,
  member_count bigint,
  owner_name text,
  owner_email text,
  org_type text,
  quote_count bigint,
  open_quote_count bigint,
  last_activity timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.name,
    c.created_at,
    (select count(*) from public.profiles p where p.company_id = c.id),
    (select u.raw_user_meta_data->>'full_name'
       from public.profiles p join auth.users u on u.id = p.id
      where p.company_id = c.id order by p.created_at limit 1),
    (select u.email
       from public.profiles p join auth.users u on u.id = p.id
      where p.company_id = c.id order by p.created_at limit 1),
    (select u.raw_user_meta_data->>'org_type'
       from public.profiles p join auth.users u on u.id = p.id
      where p.company_id = c.id order by p.created_at limit 1),
    (select count(*) from public.service_quotes q where q.company_id = c.id),
    (select count(*) from public.service_quotes q
      where q.company_id = c.id and q.status = 'new'),
    greatest(
      c.created_at,
      (select max(q.created_at) from public.service_quotes q where q.company_id = c.id)
    )
  from public.companies c
  where public.can_triage_insurance()
  order by c.created_at desc;
$$;

revoke all on function public.admin_customer_list() from public, anon;
grant execute on function public.admin_customer_list() to authenticated;
