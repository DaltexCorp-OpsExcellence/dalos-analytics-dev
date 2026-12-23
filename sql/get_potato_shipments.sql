-- Data source for potato_shipments.html. Applied to DalOS-Vision on 2026-12-23 (migration add_get_potato_shipments).
-- Read-only: returns every field the DalOS Vision potato form saves (header + line), one row per shipment line,
-- for non-deleted potatoes, only to people with Analytics access key potato/shipments.
-- (Key "potatoes" is already taken by the Sweet Potato dashboard.)
-- Vision saves the potato lists as Arabic text; they are shown with the English label from ref_options where one exists.
-- Spelling variants (ة/ه, أ/ا, ى/ي) are folded so the same farm or port is not counted twice.
create or replace function public.get_potato_shipments()
returns table(
  id uuid, season_year text, container_number text, carta text, loading_date date, shipment_type text, truck_no text, vessel text,
  container_count text, invoice_no text, permit_no text, work_order text, client text, receiving_country text, country2 text,
  departure_port text, receiving_port text, pack_house text, sector text, ship_season text, shipment_pascol numeric,
  variety text, farm_source text, farm_type text, pivot text, traceability_code text, size_mm text, size text, crop_type text,
  daltex_class text, op_type text, condition text, carton_type text, package_weight numeric, pack_size text, package_count numeric,
  carton_count integer, pallet_count integer, jumbo_colour text, jumbo_count text, sack_colour text, sack_count text, brand text,
  net_weight numeric, pascol_weight numeric, container_pct numeric, created_at timestamptz, updated_at timestamptz)
language sql stable security definer
set search_path to 'public', 'pg_temp'
as $function$
  with lbl as (
    select distinct on (list_key, k) list_key, k, label from (
      select o.list_key, o.product_id, coalesce(nullif(btrim(o.label_en),''), btrim(o.label_ar)) as label,
        translate(lower(regexp_replace(btrim(v.t), '\s+', '', 'g')), 'ةأإآى', 'هاااي') as k
      from public.ref_options o
      cross join lateral (values (o.label_ar), (o.label_en), (o.code)) v(t)
      where nullif(btrim(v.t),'') is not null
        and (o.product_id = 'potatoes' or (o.product_id = 'other_crops' and o.list_key in ('port','client','packing_station')))
    ) x order by list_key, k, (product_id = 'potatoes') desc, label
  ),
  b as (
    select s.*, se.name as season_name, coalesce(s.raw_data, '{}'::jsonb) as r
    from public.shipments_v2 s
    left join public.seasons se on se.id = s.season_id
    where s.product_id = 'potatoes' and s.deleted_at is null
      and public.has_dashboard_access('potato','shipments')
  ),
  -- raw text per list field, one row per (shipment line, list)
  t as (
    select b.id, f.list_key, f.fld, btrim(f.val) as val,
      translate(lower(regexp_replace(btrim(f.val), '\s+', '', 'g')), 'ةأإآى', 'هاااي') as k
    from b cross join lateral (values
      ('client','client', coalesce(nullif(b.client,''), b.r->>'Client')),
      ('port','departure_port', coalesce(nullif(b.departure_port,''), b.r->>'Departure Port')),
      ('packing_station','pack_house', coalesce(nullif(b.pack_house,''), b.r->>'Station')),
      ('sector','sector', b.r->>'Sector'),
      ('crop_season','ship_season', b.r->>'Season'),
      ('farm','farm_source', coalesce(nullif(b.farm_source,''), b.r->>'Farm')),
      ('pivot','pivot', b.r->>'Pivot'),
      ('size','size', coalesce(nullif(b.size,''), b.r->>'Size 2')),
      ('crop_type','crop_type', b.r->>'Crop Type'),
      ('grade','grade', b.r->>'Grade'),
      ('operation','op_type', b.r->>'Operation Type'),
      ('condition','condition', b.r->>'Condition'),
      ('packing_type','carton_type', coalesce(nullif(b.carton_type,''), b.r->>'Packaging')),
      ('bag_colour','jumbo_colour', b.r->>'Jumbo Colour'),
      ('bag_colour','sack_colour', b.r->>'Sack Colour'),
      ('brand','brand', coalesce(nullif(b.brand,''), b.r->>'Brand Name'))
    ) f(list_key, fld, val)
    where nullif(btrim(f.val),'') is not null
  ),
  l as (
    select t.id, jsonb_object_agg(t.fld, coalesce(lbl.label, t.val)) as j
    from t left join lbl on lbl.list_key = t.list_key and lbl.k = t.k
    group by t.id
  )
  select b.id, b.season_name, b.container_number, nullif(b.carta,''), b.loading_date,
    nullif(b.r->>'Shipment Type',''), nullif(b.r->>'Truck No.',''), coalesce(nullif(b.vessel,''), nullif(b.r->>'Vessel Name','')),
    nullif(b.r->>'Container Count',''), coalesce(nullif(b.invoice_no,''), nullif(b.r->>'Invoice No.','')),
    nullif(b.r->>'Permit No',''), nullif(b.r->>'Work Order',''),
    l.j->>'client',
    initcap(btrim(coalesce(nullif(b.receiving_country,''), nullif(b.r->>'Region','')))), initcap(nullif(btrim(b.r->>'Country 2'),'')),
    l.j->>'departure_port', coalesce(nullif(b.receiving_port,''), nullif(b.r->>'Receiving Port','')),
    l.j->>'pack_house', l.j->>'sector', l.j->>'ship_season',
    case when b.r->>'Shipment Pascol' ~ '^\s*\d+(\.\d+)?\s*$' then (b.r->>'Shipment Pascol')::numeric end,
    nullif(btrim(b.variety),''), l.j->>'farm_source', nullif(b.r->>'Farm Type',''), l.j->>'pivot', nullif(b.r->>'Lot #',''),
    nullif(b.r->>'Size 1',''), l.j->>'size', l.j->>'crop_type', l.j->>'grade', l.j->>'op_type', l.j->>'condition', l.j->>'carton_type',
    case when b.r->>'Package Weight' ~ '^\s*\d+(\.\d+)?\s*$' then (b.r->>'Package Weight')::numeric end,
    nullif(b.r->>'Pack Size',''),
    case when b.r->>'Package Count' ~ '^\s*\d+(\.\d+)?\s*$' then (b.r->>'Package Count')::numeric end,
    b.carton_count, b.pallet_count,
    l.j->>'jumbo_colour', nullif(b.r->>'Jumbo Count',''), l.j->>'sack_colour', nullif(b.r->>'Sack Count',''), l.j->>'brand',
    b.net_weight,
    coalesce(b.pascol_weight, case when b.r->>'Pascol Weight' ~ '^\s*\d+(\.\d+)?\s*$' then (b.r->>'Pascol Weight')::numeric end),
    case when b.r->>'Container %' ~ '^\s*\d+(\.\d+)?\s*$' then (b.r->>'Container %')::numeric * 100 end,
    b.created_at, b.updated_at
  from b left join l on l.id = b.id
$function$;

revoke all on function public.get_potato_shipments() from public, anon;
grant execute on function public.get_potato_shipments() to authenticated, service_role;
