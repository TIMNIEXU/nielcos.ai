-- integrations_v2.sql — cursor pagination for /api/v1 list endpoints.
-- Run AFTER integrations_v1.sql. Idempotent (create or replace).
-- The API routes fall back to the v1 RPCs (latest 100 + in-memory
-- paging) until this file is run; after it, pagination happens in SQL
-- and can page past the latest 100 rows.

create or replace function v1_list_shipments_v2(
  p_company_id uuid,
  p_limit int default 101,
  p_cursor_updated timestamptz default null,
  p_cursor_id uuid default null,
  p_updated_since timestamptz default null,
  p_status text default null,
  p_gttid text default null,
  p_mbl text default null,
  p_container text default null
)
returns table (
  id uuid, gttid text, mbl_no text, container_number text, status text,
  origin text, destination text, current_location text, eta date,
  updated_at timestamptz
)
language sql security definer set search_path = public
as $$
  select id, gttid, mbl_no, container_number, status, origin, destination,
         current_location, eta, updated_at
  from shipments
  where company_id = p_company_id
    and (p_updated_since is null or updated_at >= p_updated_since)
    and (p_status is null or status = p_status)
    and (p_gttid is null or gttid = p_gttid)
    and (p_mbl is null or mbl_no = p_mbl)
    and (p_container is null or container_number = p_container)
    and (
      p_cursor_updated is null
      or updated_at < p_cursor_updated
      or (updated_at = p_cursor_updated and id < p_cursor_id)
    )
  order by updated_at desc, id desc
  limit greatest(1, least(coalesce(p_limit, 101), 101));
$$;

create or replace function v1_list_documents_v2(
  p_company_id uuid,
  p_limit int default 101,
  p_cursor_created timestamptz default null,
  p_cursor_id uuid default null,
  p_updated_since timestamptz default null,
  p_status text default null
)
returns table (
  id uuid, file_name text, file_size bigint, shipment_id uuid,
  parse_status text, created_at timestamptz
)
language sql security definer set search_path = public
as $$
  select id, file_name, file_size, shipment_id, parse_status, created_at
  from documents
  where company_id = p_company_id
    and (p_updated_since is null or created_at >= p_updated_since)
    and (p_status is null or parse_status = p_status)
    and (
      p_cursor_created is null
      or created_at < p_cursor_created
      or (created_at = p_cursor_created and id < p_cursor_id)
    )
  order by created_at desc, id desc
  limit greatest(1, least(coalesce(p_limit, 101), 101));
$$;
