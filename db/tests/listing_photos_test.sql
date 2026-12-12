-- i12farm · Listing photo tests (Dec 2026): only a farm's managers add product
-- photos, the photo must belong to the listing's own farm, and Market cards
-- show the product photo before the farm cover.
-- Runs after the seed (scripts/test-db.sh).

reset role;
select set_config('app.user_id', '', false);

insert into public.listings (id, farm_id, type, product_slug, title, unit, price_kes, quantity) values
  ('20000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000001', 'produce', 'honey', 'Photo honey', 'kg', 900, 5);

-- The dev farmer owns Lakeview Dairy (farm 1) and adds a photo to its listing.
set role authenticated;
select set_config('app.user_id', '00000000-0000-4000-8000-0000000000f1', false);
insert into public.listing_media (listing_id, farm_id, storage_path)
values ('20000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000001', 'listings/test/one.webp');

do $$
begin
  -- Claiming another farm's id for the listing is refused.
  begin
    insert into public.listing_media (listing_id, farm_id, storage_path)
    values ('20000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000002', 'listings/test/bad.webp');
    raise exception 'FAIL: a listing photo was filed under another farm';
  exception when check_violation or insufficient_privilege then null;
  end;
  raise notice 'ok  a listing photo must belong to the listing''s own farm';
end $$;

-- The agent does not manage farm 1 and cannot add or remove its product photos.
select set_config('app.user_id', '00000000-0000-4000-8000-0000000000a1', false);
do $$
declare
  n integer;
begin
  begin
    insert into public.listing_media (listing_id, farm_id, storage_path)
    values ('20000000-0000-4000-8000-0000000000e1', '10000000-0000-4000-8000-000000000001', 'listings/test/agent.webp');
    raise exception 'FAIL: someone who does not manage the farm added a product photo';
  exception when insufficient_privilege then null;
  end;
  delete from public.listing_media where listing_id = '20000000-0000-4000-8000-0000000000e1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: someone who does not manage the farm removed a product photo'; end if;
  raise notice 'ok  only the farm''s managers add or remove product photos';
end $$;

set role anon;
select set_config('app.user_id', '', false);
do $$
begin
  if (select cover_path from public.market_listings() where id = '20000000-0000-4000-8000-0000000000e1')
     is distinct from 'listings/test/one.webp' then
    raise exception 'FAIL: the Market card does not show the product photo';
  end if;
  if not exists (select 1 from public.listing_media where listing_id = '20000000-0000-4000-8000-0000000000e1') then
    raise exception 'FAIL: a visitor cannot see an active listing''s photo';
  end if;
  raise notice 'ok  visitors see product photos, and Market cards use them first';
end $$;

reset role;
update public.listings set status = 'paused' where id = '20000000-0000-4000-8000-0000000000e1';
set role anon;
do $$
begin
  if exists (select 1 from public.listing_media where listing_id = '20000000-0000-4000-8000-0000000000e1') then
    raise exception 'FAIL: a paused listing''s photo is visible to visitors';
  end if;
  raise notice 'ok  photos of paused listings are hidden from visitors';
end $$;

reset role;
delete from public.listings where id = '20000000-0000-4000-8000-0000000000e1';
do $$
begin
  if exists (select 1 from public.listing_media where listing_id = '20000000-0000-4000-8000-0000000000e1') then
    raise exception 'FAIL: photo rows outlive their listing';
  end if;
  raise notice 'ok  listing photo rows go with their listing';
end $$;

select 'listing photo tests passed' as result;
