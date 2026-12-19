-- cleanup-bot-signups.sql — remove bot registrations (random-string
-- company/name, dotted-gmail pattern, zero quotes). Run step 1 first and
-- eyeball the list; only run step 2 when every row is clearly a bot.
-- Never touches the operator company (insurance_triage) or any company
-- with quotes.

-- ── Step 1: preview ──────────────────────────────────────────────────────
select c.id, c.name as company, u.email,
       u.raw_user_meta_data->>'full_name' as full_name, c.created_at
from public.companies c
join public.profiles p on p.company_id = c.id
join auth.users u on u.id = p.id
where c.insurance_triage = false
  and c.name ~ '^[A-Za-z]{12,}$'                       -- one long random word
  and c.name ~ '[a-z]' and c.name ~ '[A-Z]'            -- mixed case gibberish
  and not exists (select 1 from public.service_quotes q where q.company_id = c.id)
order by c.created_at;

-- ── Step 2: delete (uncomment after preview) ─────────────────────────────
-- with bots as (
--   select c.id as company_id, p.id as user_id
--   from public.companies c
--   join public.profiles p on p.company_id = c.id
--   where c.insurance_triage = false
--     and c.name ~ '^[A-Za-z]{12,}$'
--     and c.name ~ '[a-z]' and c.name ~ '[A-Z]'
--     and not exists (select 1 from public.service_quotes q where q.company_id = c.id)
-- )
-- delete from auth.users where id in (select user_id from bots);
-- -- profiles cascade from auth.users; companies left orphaned:
-- delete from public.companies c
-- where c.insurance_triage = false
--   and c.name ~ '^[A-Za-z]{12,}$'
--   and c.name ~ '[a-z]' and c.name ~ '[A-Z]'
--   and not exists (select 1 from public.profiles p where p.company_id = c.id)
--   and not exists (select 1 from public.service_quotes q where q.company_id = c.id);
