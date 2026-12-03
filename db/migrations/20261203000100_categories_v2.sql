-- i12farm · Farm categories, version 2
-- Zacc's "Detailed Categories" sheet (Dec 2026) replaces the 16 flat farm types
-- with 9 groups and the farming activities under each. A farm picks one or more
-- activities (farms.categories holds activity slugs, as before); Explore filters
-- by group. The old 16 rows stay in farm_categories, switched off, so history
-- that points at them (old broadcasts, search logs) keeps its meaning.
--
-- What moves where:
--   * each product points at its new activity, and carries its own listing type
--     (no more category names hard-coded in SQL or the app);
--   * each farm's old types become the activities of the products it lists, or
--     a sensible default when it lists nothing under that type;
--   * vet requests and search words follow the same map.

-- ---------------------------------------------------------------------------
-- Groups
-- ---------------------------------------------------------------------------
create table public.farm_category_groups (
  slug       text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  name_en    text not null,
  name_sw    text not null,
  sort_order smallint not null default 100,
  active     boolean not null default true
);
alter table public.farm_category_groups enable row level security;
revoke insert, update, delete on public.farm_category_groups from anon, authenticated;
create policy "reference readable" on public.farm_category_groups for select using (true);

insert into public.farm_category_groups (slug, name_en, name_sw, sort_order) values
  ('urban-farming',      'Urban Farming & Kitchen Gardening', 'Kilimo cha mjini na bustani za jikoni', 10),
  ('crop-horticulture',  'Crop & Horticultural Farming',      'Kilimo cha mazao na bustani',            20),
  ('fruit-orchards',     'Fruit Farming & Orchards',          'Kilimo cha matunda na bustani za miti',  30),
  ('livestock-dairy',    'Livestock & Dairy Farming',         'Ufugaji wa mifugo na ng''ombe wa maziwa', 40),
  ('poultry',            'Poultry Farming',                   'Ufugaji wa kuku',                        50),
  ('greenhouse-modern',  'Greenhouse & Modern Farming',       'Kilimo cha kisasa na greenhouse',        60),
  ('organic-sustainable','Organic & Sustainable Farming',     'Kilimo hai na endelevu',                 70),
  ('other-farming',      'Other Farming Activities',          'Shughuli nyingine za kilimo',            80),
  ('experts',            'Experts',                           'Wataalamu',                              90)
on conflict (slug) do update set name_en = excluded.name_en, name_sw = excluded.name_sw, sort_order = excluded.sort_order;

alter table public.farm_categories
  add column group_slug text references public.farm_category_groups (slug);
create index farm_categories_group_idx on public.farm_categories (group_slug);

-- ---------------------------------------------------------------------------
-- Activities (the farm types a farm picks)
-- ---------------------------------------------------------------------------
insert into public.farm_categories (slug, group_slug, name_en, name_sw, icon, sort_order) values
  ('kitchen-gardening',          'urban-farming',       'Kitchen Gardening',                       'Bustani ya jikoni',                         'leaf',     101),
  ('sack-vertical-farming',      'urban-farming',       'Sack Gardening & Vertical Farming',       'Kilimo cha magunia na cha wima',            'sack',     102),
  ('container-gardening',        'urban-farming',       'Container Gardening',                     'Kilimo cha vyombo',                         'pot',      103),
  ('hydroponics',                'urban-farming',       'Hydroponics',                             'Kilimo cha maji (haidroponiki)',            'water',    104),
  ('balcony-fruit-herbs',        'urban-farming',       'Balcony Fruit & Herb Gardening',          'Matunda na mitishamba ya barazani',         'pot',      105),

  ('tomato-farming',             'crop-horticulture',   'Tomato Farming',                          'Kilimo cha nyanya',                         'fruit',    201),
  ('onion-farming',              'crop-horticulture',   'Onion Farming',                           'Kilimo cha vitunguu',                       'leaf',     202),
  ('capsicum-chilli',            'crop-horticulture',   'Capsicum & Chilli Production',            'Pilipili hoho na pilipili kali',            'pepper',   203),
  ('cabbage-kale-spinach',       'crop-horticulture',   'Cabbage, Kale & Spinach Farming',         'Kabichi, sukuma wiki na spinachi',          'leaf',     204),
  ('maize-beans',                'crop-horticulture',   'Maize & Beans Production',                'Mahindi na maharagwe',                      'corn',     205),
  ('potato-sweet-potato',        'crop-horticulture',   'Potato & Sweet Potato Farming',           'Viazi na viazi vitamu',                     'carrot',   206),
  ('watermelon-cucumber',        'crop-horticulture',   'Watermelon & Cucumber Farming',           'Tikiti maji na matango',                    'melon',    207),
  ('french-beans-export-veg',    'crop-horticulture',   'French Beans & other Export Vegetables',  'Maharagwe ya Kifaransa na mboga za kuuza nje', 'leaf', 208),
  ('indigenous-vegetables',      'crop-horticulture',   'Indigenous vegetables',                   'Mboga za kienyeji',                         'leaf',     209),

  ('avocado-farming',            'fruit-orchards',      'Avocado Farming',                         'Kilimo cha parachichi',                     'avocado',  301),
  ('mango-farming',              'fruit-orchards',      'Mango Farming',                           'Kilimo cha maembe',                         'fruit',    302),
  ('passion-fruit-farming',      'fruit-orchards',      'Passion Fruit Farming',                   'Kilimo cha matunda ya karakara',            'fruit',    303),
  ('orange-citrus-farming',      'fruit-orchards',      'Orange & Citrus Farming',                 'Kilimo cha machungwa na ndimu',             'orange',   304),
  ('pawpaw-farming',             'fruit-orchards',      'Pawpaw Farming',                          'Kilimo cha mapapai',                        'fruit',    305),
  ('banana-farming',             'fruit-orchards',      'Banana Farming',                          'Kilimo cha ndizi',                          'banana',   306),
  ('macadamia',                  'fruit-orchards',      'Macadamia',                               'Makadamia',                                 'tree',     307),

  ('dairy-farming',              'livestock-dairy',     'Dairy Farming',                           'Ufugaji wa ng''ombe wa maziwa',             'drop',     401),
  ('beef-cattle',                'livestock-dairy',     'Beef Cattle Production',                  'Ufugaji wa ng''ombe wa nyama',              'paw',      402),
  ('goat-sheep-farming',         'livestock-dairy',     'Goat & Sheep Farming',                    'Ufugaji wa mbuzi na kondoo',                'paw',      403),
  ('pig-farming',                'livestock-dairy',     'Pig Farming',                             'Ufugaji wa nguruwe',                        'paw',      404),
  ('rabbit-farming',             'livestock-dairy',     'Rabbit Farming',                          'Ufugaji wa sungura',                        'rabbit',   405),

  ('improved-kienyeji-chicken',  'poultry',             'Improved Kienyeji Chicken Farming',       'Ufugaji wa kuku wa kienyeji walioboreshwa', 'egg',      501),
  ('broiler-production',         'poultry',             'Broiler Production',                      'Ufugaji wa kuku wa nyama',                  'egg',      502),
  ('layer-egg-production',       'poultry',             'Layer Farming & Egg Production',          'Ufugaji wa kuku wa mayai',                  'egg',      503),
  ('incubation-chick-brooding',  'poultry',             'Incubation & Chick Brooding',             'Kutotolesha na kulea vifaranga',            'egg',      504),

  ('greenhouse-farming',         'greenhouse-modern',   'Greenhouse Farming',                      'Kilimo cha greenhouse',                     'greenhouse', 601),

  ('compost-organic-manure',     'organic-sustainable', 'Compost & Organic Manure Production',     'Kutengeneza mboji na mbolea asilia',        'recycle',  701),
  ('vermicomposting',            'organic-sustainable', 'Vermiculture & Vermicomposting',          'Ufugaji wa minyoo na mbolea ya minyoo',     'worm',     702),
  ('regenerative-farming',       'organic-sustainable', 'Regenerative Farming',                    'Kilimo cha kurejesha udongo',               'sprout',   703),

  ('beekeeping-honey',           'other-farming',       'Beekeeping & Honey Production',           'Ufugaji wa nyuki na asali',                 'hex',      801),
  ('mushroom-farming',           'other-farming',       'Mushroom Farming',                        'Kilimo cha uyoga',                          'mushroom', 802),
  ('fish-farming',               'other-farming',       'Fish Farming & Aquaculture',              'Ufugaji wa samaki',                         'fish',     803),
  ('snail-farming',              'other-farming',       'Snail Farming',                           'Ufugaji wa konokono',                       'snail',    804),
  ('tree-nurseries-seedlings',   'other-farming',       'Tree Nurseries & Seedling Production',    'Vitalu vya miti na miche',                  'tree',     805),
  ('herbs-medicinal-plants',     'other-farming',       'Herbs & Medicinal Plant Cultivation',     'Mitishamba na mimea ya dawa',               'sprout',   806),
  ('black-soldier-fly',          'other-farming',       'Black soldier Fly Farming',               'Ufugaji wa nzi askari mweusi',              'bug',      807),

  ('drip-irrigation',            'experts',             'Drip Irrigation Installation & Management', 'Kuweka na kusimamia umwagiliaji wa matone', 'water',  901),
  ('tractor-hire',               'experts',             'Hire Tractor',                            'Kukodisha trekta',                          'tractor',  902),
  ('vet-services',               'experts',             'Vet Services',                            'Huduma za daktari wa mifugo',               'cross',    903)
on conflict (slug) do update set group_slug = excluded.group_slug, name_en = excluded.name_en, name_sw = excluded.name_sw,
  icon = excluded.icon, sort_order = excluded.sort_order, active = true;

-- ---------------------------------------------------------------------------
-- Products: own listing type, new activity
-- ---------------------------------------------------------------------------
alter table public.products add column listing_type public.listing_type;
-- Same rule the app used, worked out once while the old category names still apply.
update public.products p set listing_type =
  (case when p.category_slug = 'vet-services' then 'service'
        when p.category_slug = 'training' then 'experience'
        when p.default_unit in ('head', 'bird', 'chick') then 'livestock'
        when p.category_slug = 'inputs' then 'input'
        else 'produce' end)::public.listing_type;
alter table public.products alter column listing_type set default 'produce', alter column listing_type set not null;

-- Training and farm tours fit any farm, so they belong to no single activity.
alter table public.products alter column category_slug drop not null;
comment on column public.products.category_slug is 'Activity this product belongs to; null = any farm can offer it (training, tours).';

create temporary table categories_v2_old_products as select slug, category_slug from public.products;

update public.products p set category_slug = m.new
from (values
  ('fresh-milk', 'dairy-farming'), ('dairy-heifer', 'dairy-farming'), ('dairy-cow', 'dairy-farming'),
  ('hay', 'dairy-farming'), ('dairy-meal', 'dairy-farming'),
  ('eggs', 'layer-egg-production'), ('layers-mash', 'layer-egg-production'),
  ('broiler-chicken', 'broiler-production'), ('kienyeji-chicken', 'improved-kienyeji-chicken'),
  ('day-old-chicks', 'incubation-chick-brooding'), ('racing-pigeon', 'improved-kienyeji-chicken'),
  ('dairy-goat', 'goat-sheep-farming'), ('meat-goat', 'goat-sheep-farming'), ('sheep', 'goat-sheep-farming'),
  ('piglets', 'pig-farming'), ('pork-pig', 'pig-farming'),
  ('beef-cattle', 'beef-cattle'), ('rabbits', 'rabbit-farming'),
  ('tilapia', 'fish-farming'), ('catfish', 'fish-farming'), ('fingerlings', 'fish-farming'),
  ('honey', 'beekeeping-honey'),
  ('kale-sukuma', 'cabbage-kale-spinach'), ('cabbage', 'cabbage-kale-spinach'), ('tomatoes', 'tomato-farming'),
  ('onions', 'onion-farming'), ('african-leafy-veg', 'indigenous-vegetables'),
  ('bananas', 'banana-farming'), ('mangoes', 'mango-farming'), ('avocados', 'avocado-farming'),
  ('maize', 'maize-beans'), ('beans', 'maize-beans'), ('sorghum', 'maize-beans'),
  ('tree-seedlings', 'tree-nurseries-seedlings'), ('vegetable-seedlings', 'tree-nurseries-seedlings'),
  ('vet-visit', 'vet-services'), ('artificial-insemination', 'vet-services'),
  ('farm-training', null), ('farm-tour', null)
) as m(slug, new)
where p.slug = m.slug;

insert into public.products (slug, category_slug, name_en, name_sw, default_unit, listing_type) values
  ('capsicum',              'capsicum-chilli',          'Capsicum',                      'Pilipili hoho',                    'kg',      'produce'),
  ('chillies',              'capsicum-chilli',          'Chillies',                      'Pilipili kali',                    'kg',      'produce'),
  ('spinach',               'cabbage-kale-spinach',     'Spinach',                       'Spinachi',                         'kg',      'produce'),
  ('irish-potatoes',        'potato-sweet-potato',      'Irish potatoes',                'Viazi',                            'kg',      'produce'),
  ('sweet-potatoes',        'potato-sweet-potato',      'Sweet potatoes',                'Viazi vitamu',                     'kg',      'produce'),
  ('watermelon',            'watermelon-cucumber',      'Watermelon',                    'Tikiti maji',                      'piece',   'produce'),
  ('cucumber',              'watermelon-cucumber',      'Cucumber',                      'Matango',                          'kg',      'produce'),
  ('french-beans',          'french-beans-export-veg',  'French beans',                  'Maharagwe ya Kifaransa',           'kg',      'produce'),
  ('passion-fruit',         'passion-fruit-farming',    'Passion fruit',                 'Matunda ya karakara',              'kg',      'produce'),
  ('oranges',               'orange-citrus-farming',    'Oranges',                       'Machungwa',                        'kg',      'produce'),
  ('pawpaw',                'pawpaw-farming',           'Pawpaw',                        'Papai',                            'piece',   'produce'),
  ('macadamia-nuts',        'macadamia',                'Macadamia nuts',                'Njugu za makadamia',               'kg',      'produce'),
  ('fertilised-eggs',       'incubation-chick-brooding','Fertilised eggs for hatching',  'Mayai ya kutotolesha',             'piece',   'produce'),
  ('mushrooms',             'mushroom-farming',         'Mushrooms',                     'Uyoga',                            'kg',      'produce'),
  ('snails',                'snail-farming',            'Snails',                        'Konokono',                         'kg',      'produce'),
  ('herbs',                 'herbs-medicinal-plants',   'Herbs',                         'Mitishamba',                       'bunch',   'produce'),
  ('bsf-larvae',            'black-soldier-fly',        'Black soldier fly larvae',      'Mabuu ya nzi askari mweusi',       'kg',      'input'),
  ('compost',               'compost-organic-manure',   'Compost manure',                'Mbolea ya mboji',                  'bag',     'input'),
  ('vermicompost',          'vermicomposting',          'Vermicompost',                  'Mbolea ya minyoo',                 'bag',     'input'),
  ('tractor-ploughing',     'tractor-hire',             'Tractor ploughing',             'Kulima kwa trekta',                'acre',    'service'),
  ('drip-irrigation-setup', 'drip-irrigation',          'Drip irrigation installation',  'Kuweka umwagiliaji wa matone',     'service', 'service')
on conflict (slug) do update set category_slug = excluded.category_slug, name_en = excluded.name_en, name_sw = excluded.name_sw,
  default_unit = excluded.default_unit, listing_type = excluded.listing_type;

-- ---------------------------------------------------------------------------
-- Farms: old types → the activities they actually list, else a default
-- ---------------------------------------------------------------------------
create temporary table categories_v2_defaults (old text primary key, new text not null);
insert into categories_v2_defaults values
  ('dairy', 'dairy-farming'), ('poultry', 'improved-kienyeji-chicken'), ('goats', 'goat-sheep-farming'),
  ('sheep', 'goat-sheep-farming'), ('pigs', 'pig-farming'), ('beef', 'beef-cattle'), ('rabbits', 'rabbit-farming'),
  ('fish', 'fish-farming'), ('bees', 'beekeeping-honey'), ('vegetables', 'cabbage-kale-spinach'),
  ('fruits', 'avocado-farming'), ('grains', 'maize-beans'), ('seedlings', 'tree-nurseries-seedlings'),
  ('inputs', 'dairy-farming'), ('vet-services', 'vet-services'), ('training', 'regenerative-farming');

do $$
declare
  f        record;
  c        text;
  derived  text[];
  result   text[];
begin
  for f in select id, categories from public.farms where cardinality(categories) > 0 loop
    result := '{}';
    foreach c in array f.categories loop
      if exists (select 1 from public.farm_categories fc where fc.slug = c and fc.group_slug is not null) then
        derived := array[c];
      else
        select coalesce(array_agg(distinct p.category_slug), '{}') into derived
        from public.listings l
        join public.products p on p.slug = l.product_slug
        join categories_v2_old_products o on o.slug = p.slug
        where l.farm_id = f.id and o.category_slug = c and p.category_slug is not null;
        -- Training has no activity of its own: its listings fit any farm, so it is
        -- only replaced when the farm has nothing else.
        if cardinality(derived) = 0 and c <> 'training' then
          derived := array(select d.new from categories_v2_defaults d where d.old = c);
        end if;
      end if;
      result := result || array(select x from unnest(derived) x where x is not null and not (x = any (result)));
    end loop;
    if cardinality(result) = 0 then
      result := array(select d.new from categories_v2_defaults d where d.old = any (f.categories));
    end if;
    if result is distinct from f.categories then
      update public.farms set categories = result where id = f.id;
    end if;
  end loop;
end;
$$;

-- Vet requests name an animal; same map (poultry → kienyeji, the common case).
update public.service_requests v set animal = d.new
from categories_v2_defaults d
where v.animal = d.old and d.old <> 'vet-services';

-- ---------------------------------------------------------------------------
-- Search words: one word can now point at several activities
-- ---------------------------------------------------------------------------
alter table public.search_aliases drop constraint search_aliases_pkey;
alter table public.search_aliases add primary key (term, category_slug);

-- Words that meant a whole old type point at every activity that replaced it.
create temporary table categories_v2_spread (old text, new text);
insert into categories_v2_spread values
  ('dairy', 'dairy-farming'),
  ('poultry', 'improved-kienyeji-chicken'), ('poultry', 'broiler-production'),
  ('poultry', 'layer-egg-production'), ('poultry', 'incubation-chick-brooding'),
  ('goats', 'goat-sheep-farming'), ('sheep', 'goat-sheep-farming'), ('pigs', 'pig-farming'),
  ('beef', 'beef-cattle'), ('rabbits', 'rabbit-farming'), ('fish', 'fish-farming'), ('bees', 'beekeeping-honey'),
  ('vegetables', 'tomato-farming'), ('vegetables', 'onion-farming'), ('vegetables', 'capsicum-chilli'),
  ('vegetables', 'cabbage-kale-spinach'), ('vegetables', 'french-beans-export-veg'), ('vegetables', 'indigenous-vegetables'),
  ('vegetables', 'watermelon-cucumber'), ('vegetables', 'kitchen-gardening'), ('vegetables', 'greenhouse-farming'),
  ('fruits', 'avocado-farming'), ('fruits', 'mango-farming'), ('fruits', 'passion-fruit-farming'),
  ('fruits', 'orange-citrus-farming'), ('fruits', 'pawpaw-farming'), ('fruits', 'banana-farming'), ('fruits', 'macadamia'),
  ('grains', 'maize-beans'), ('seedlings', 'tree-nurseries-seedlings'),
  ('inputs', 'compost-organic-manure'), ('inputs', 'vermicomposting'), ('inputs', 'black-soldier-fly'),
  ('vet-services', 'vet-services'),
  ('training', 'regenerative-farming');

create temporary table categories_v2_old_aliases as select term, category_slug from public.search_aliases;
delete from public.search_aliases a
using public.farm_categories fc
where fc.slug = a.category_slug and fc.group_slug is null;
insert into public.search_aliases (term, category_slug)
select distinct o.term, s.new
from categories_v2_old_aliases o join categories_v2_spread s on s.old = o.category_slug
on conflict do nothing;

-- Narrower words for the narrower activities.
delete from public.search_aliases a
using (values ('egg'), ('eggs'), ('mayai'), ('broiler'), ('broilers'), ('layers'), ('chicks'), ('vifaranga'), ('kienyeji'),
              ('tomatoes'), ('nyanya'), ('cabbage'), ('kabichi'), ('sukuma'), ('kale'), ('spinach'),
              ('avocado'), ('parachichi'), ('mango'), ('maembe'), ('banana'), ('ndizi'), ('hay'), ('feed'), ('feeds'), ('chakula')) w(term)
where a.term = w.term;
insert into public.search_aliases (term, category_slug) values
  ('egg', 'layer-egg-production'), ('eggs', 'layer-egg-production'), ('mayai', 'layer-egg-production'),
  ('layers', 'layer-egg-production'), ('broiler', 'broiler-production'), ('broilers', 'broiler-production'),
  ('kienyeji', 'improved-kienyeji-chicken'), ('chicks', 'incubation-chick-brooding'), ('vifaranga', 'incubation-chick-brooding'),
  ('incubator', 'incubation-chick-brooding'), ('hatching', 'incubation-chick-brooding'),
  ('tomatoes', 'tomato-farming'), ('tomato', 'tomato-farming'), ('nyanya', 'tomato-farming'),
  ('onion', 'onion-farming'), ('onions', 'onion-farming'), ('vitunguu', 'onion-farming'),
  ('capsicum', 'capsicum-chilli'), ('pilipili', 'capsicum-chilli'), ('chilli', 'capsicum-chilli'), ('chillies', 'capsicum-chilli'),
  ('cabbage', 'cabbage-kale-spinach'), ('kabichi', 'cabbage-kale-spinach'), ('sukuma', 'cabbage-kale-spinach'),
  ('kale', 'cabbage-kale-spinach'), ('spinach', 'cabbage-kale-spinach'), ('spinachi', 'cabbage-kale-spinach'),
  ('potato', 'potato-sweet-potato'), ('potatoes', 'potato-sweet-potato'), ('viazi', 'potato-sweet-potato'),
  ('watermelon', 'watermelon-cucumber'), ('tikiti', 'watermelon-cucumber'), ('cucumber', 'watermelon-cucumber'), ('matango', 'watermelon-cucumber'),
  ('french beans', 'french-beans-export-veg'), ('export', 'french-beans-export-veg'), ('snow peas', 'french-beans-export-veg'),
  ('managu', 'indigenous-vegetables'), ('terere', 'indigenous-vegetables'), ('saga', 'indigenous-vegetables'), ('kienyeji vegetables', 'indigenous-vegetables'),
  ('avocado', 'avocado-farming'), ('parachichi', 'avocado-farming'), ('mango', 'mango-farming'), ('maembe', 'mango-farming'),
  ('passion', 'passion-fruit-farming'), ('karakara', 'passion-fruit-farming'), ('orange', 'orange-citrus-farming'),
  ('oranges', 'orange-citrus-farming'), ('machungwa', 'orange-citrus-farming'), ('lemon', 'orange-citrus-farming'),
  ('pawpaw', 'pawpaw-farming'), ('papaya', 'pawpaw-farming'), ('papai', 'pawpaw-farming'),
  ('banana', 'banana-farming'), ('ndizi', 'banana-farming'), ('macadamia', 'macadamia'), ('makadamia', 'macadamia'),
  ('kitchen garden', 'kitchen-gardening'), ('bustani', 'kitchen-gardening'), ('sack', 'sack-vertical-farming'),
  ('vertical', 'sack-vertical-farming'), ('magunia', 'sack-vertical-farming'), ('container', 'container-gardening'),
  ('hydroponics', 'hydroponics'), ('hydroponic', 'hydroponics'), ('balcony', 'balcony-fruit-herbs'),
  ('greenhouse', 'greenhouse-farming'), ('compost', 'compost-organic-manure'), ('manure', 'compost-organic-manure'),
  ('mboji', 'compost-organic-manure'), ('mbolea', 'compost-organic-manure'), ('fertiliser', 'compost-organic-manure'),
  ('worms', 'vermicomposting'), ('vermicompost', 'vermicomposting'), ('minyoo', 'vermicomposting'),
  ('regenerative', 'regenerative-farming'), ('organic', 'regenerative-farming'), ('organic', 'compost-organic-manure'),
  ('mushroom', 'mushroom-farming'), ('mushrooms', 'mushroom-farming'), ('uyoga', 'mushroom-farming'),
  ('snail', 'snail-farming'), ('snails', 'snail-farming'), ('konokono', 'snail-farming'),
  ('nursery', 'tree-nurseries-seedlings'), ('trees', 'tree-nurseries-seedlings'), ('miti', 'tree-nurseries-seedlings'),
  ('herbs', 'herbs-medicinal-plants'), ('mitishamba', 'herbs-medicinal-plants'), ('medicinal', 'herbs-medicinal-plants'),
  ('bsf', 'black-soldier-fly'), ('larvae', 'black-soldier-fly'), ('soldier fly', 'black-soldier-fly'),
  ('feed', 'black-soldier-fly'), ('feed', 'dairy-farming'), ('feeds', 'dairy-farming'), ('chakula', 'dairy-farming'), ('hay', 'dairy-farming'),
  ('irrigation', 'drip-irrigation'), ('drip', 'drip-irrigation'), ('umwagiliaji', 'drip-irrigation'),
  ('tractor', 'tractor-hire'), ('trekta', 'tractor-hire'), ('ploughing', 'tractor-hire'), ('plough', 'tractor-hire'), ('kulima', 'tractor-hire')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Switch the old types off. They stay for history; nothing new can pick them.
-- ---------------------------------------------------------------------------
update public.farm_categories set active = false where group_slug is null;

drop table categories_v2_old_products, categories_v2_defaults, categories_v2_spread, categories_v2_old_aliases;

-- ---------------------------------------------------------------------------
-- Map and search filter: a group slug means every activity in the group;
-- an activity slug means just that one.
-- ---------------------------------------------------------------------------
create or replace function public.category_filter(p text)
returns text[]
language sql
stable
set search_path = public
as $$
  select case when p is null then null
              else coalesce((select array_agg(c.slug order by c.sort_order)
                             from public.farm_categories c where c.group_slug = p and c.active), array[p]) end;
$$;
grant execute on function public.category_filter(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pin-your-farm: the listing type now comes from the product.
-- (Same function as phase 1; only the listing type line changed.)
-- ---------------------------------------------------------------------------
create or replace function public.create_farm(payload jsonb)
returns table (id uuid, slug text)
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  me        uuid := auth.uid();
  is_agent  boolean := coalesce((payload ->> 'for_farmer')::boolean, false);
  new_id    uuid;
  new_slug  text;
  item      jsonb;
  lng       double precision := (payload ->> 'lng')::double precision;
  lat       double precision := (payload ->> 'lat')::double precision;
begin
  if me is null then
    raise exception 'Sign in to pin a farm' using errcode = '42501';
  end if;
  if lng is null or lat is null or lng not between 33.5 and 42 or lat not between -5 and 5.5 then
    raise exception 'The pin must be inside Kenya' using errcode = '22023';
  end if;

  insert into public.farms (owner_id, managed_by, name, farmer_name, description, categories, county_code,
                            sub_county_id, place_name, visibility, size_acres, year_started,
                            phone_public, whatsapp, status)
  values (
    case when is_agent then null else me end,
    case when is_agent then me else null end,
    trim(payload ->> 'name'),
    nullif(trim(payload ->> 'farmer_name'), ''),
    nullif(trim(payload ->> 'description'), ''),
    coalesce(array(select jsonb_array_elements_text(payload -> 'categories')), '{}'),
    (payload ->> 'county_code')::smallint,
    nullif(payload ->> 'sub_county_id', '')::integer,
    nullif(trim(payload ->> 'place_name'), ''),
    coalesce(payload ->> 'visibility', 'approximate')::public.location_visibility,
    nullif(payload ->> 'size_acres', '')::numeric,
    nullif(payload ->> 'year_started', '')::smallint,
    nullif(payload ->> 'phone', ''),
    case when coalesce((payload ->> 'whatsapp_same')::boolean, true) then nullif(payload ->> 'phone', '') else nullif(payload ->> 'whatsapp', '') end,
    'published'
  )
  returning farms.id, farms.slug into new_id, new_slug;

  insert into public.farm_locations (farm_id, location, accuracy_m, source)
  values (new_id, st_setsrid(st_makepoint(lng, lat), 4326)::geography,
          nullif(payload ->> 'accuracy_m', '')::real, case when is_agent then 'agent' else 'pin' end);

  for item in select * from jsonb_array_elements(coalesce(payload -> 'listings', '[]'::jsonb)) loop
    insert into public.listings (farm_id, type, product_slug, title, unit, price_kes, quantity)
    select new_id,
           coalesce((item ->> 'type')::public.listing_type, p.listing_type),
           p.slug, coalesce(nullif(trim(item ->> 'title'), ''), p.name_en), p.default_unit,
           nullif(item ->> 'price_kes', '')::numeric, nullif(item ->> 'quantity', '')::numeric
    from public.products p where p.slug = item ->> 'product_slug';
  end loop;

  return query select new_id, new_slug;
end;
$$;
revoke execute on function public.create_farm(jsonb) from public, anon;
grant execute on function public.create_farm(jsonb) to authenticated;
