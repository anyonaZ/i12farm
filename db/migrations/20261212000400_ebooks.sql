-- i12farm · Ebook Library (12 Dec 2026, roadmap step 8).
--
-- Farming books (PDF) sold and read inside the app.
--   books           one row per book: title, author, shelf (farm category
--                   group), language, price (0 = free), how many pages anyone
--                   may preview, cover photo and the private PDF file.
--                   Admins add and price books. seller_farm_id is kept for
--                   approved authors later (null = sold by i12farm).
--   book_purchases  who owns which book; paid by M-Pesa through Pesi on the
--                   same payments table as orders and ads. Free books are
--                   "bought" for KES 0 so they appear on the reader's shelf.
-- The PDF itself never has a public link: the app streams it only to owners
-- (and the free preview to anyone), stamped with the reader's name.

create table public.books (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title           text not null check (char_length(title) between 2 and 140),
  author          text not null check (char_length(author) between 2 and 100),
  description     text check (char_length(description) <= 3000),
  shelf           text references public.farm_category_groups (slug),
  language        text not null default 'en' check (language in ('en', 'sw')),
  pages           integer check (pages is null or pages between 1 and 2000),
  preview_pages   integer not null default 5 check (preview_pages between 0 and 50),
  price_kes       integer not null default 0 check (price_kes between 0 and 100000),
  cover_path      text,
  file_path       text,
  file_bytes      integer check (file_bytes is null or file_bytes <= 50000000),
  status          text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  seller_farm_id  uuid references public.farms (id) on delete set null,
  created_by      uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  published_at    timestamptz,
  constraint books_published_has_file check (status <> 'published' or file_path is not null)
);
create index books_shelf_idx on public.books (status, shelf, published_at desc);
create trigger books_updated_at before update on public.books for each row execute function public.set_updated_at();

create table public.book_purchases (
  id          uuid primary key default gen_random_uuid(),
  book_id     uuid not null references public.books (id) on delete cascade,
  buyer_id    uuid not null references public.profiles (id) on delete cascade,
  amount_kes  integer not null check (amount_kes >= 0),
  status      text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'paid', 'cancelled')),
  receipt     text,
  paid_at     timestamptz,
  created_at  timestamptz not null default now()
);
create unique index book_purchases_owned_idx on public.book_purchases (book_id, buyer_id) where status = 'paid';
create index book_purchases_buyer_idx on public.book_purchases (buyer_id, status);

alter table public.books enable row level security;
alter table public.book_purchases enable row level security;
revoke insert, update, delete on public.book_purchases from anon, authenticated;
create policy "published books and admins" on public.books
  for select using (status = 'published' or public.has_role('admin'));
create policy "admins add books" on public.books
  for insert to authenticated with check (public.has_role('admin'));
create policy "admins edit books" on public.books
  for update to authenticated using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins remove books" on public.books
  for delete to authenticated using (public.has_role('admin'));
create policy "own purchases and admins" on public.book_purchases
  for select to authenticated using (buyer_id = auth.uid() or public.has_role('admin'));

-- Payments: an order, an ad or a book (exactly one).
alter table public.payments
  add column book_purchase_id uuid references public.book_purchases (id) on delete cascade;
alter table public.payments drop constraint payments_one_target;
alter table public.payments add constraint payments_one_target
  check (num_nonnulls(order_id, promotion_id, book_purchase_id) = 1);
create index payments_book_idx on public.payments (book_purchase_id, requested_at desc);
create policy "book payments to their buyer" on public.payments
  for select to authenticated
  using (book_purchase_id is not null and exists (select 1 from public.book_purchases b where b.id = book_purchase_id));

-- Does the signed-in reader own this book?
create or replace function public.owns_book(bid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.book_purchases p where p.book_id = bid and p.buyer_id = auth.uid() and p.status = 'paid');
$$;
grant execute on function public.owns_book(uuid) to anon, authenticated;

-- Start buying a book. Free books are on the shelf at once; a paid book gets
-- one purchase waiting for payment (reused if the reader tries again).
create or replace function public.request_book(bid uuid)
returns table (id uuid, amount_kes integer, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  b    public.books;
  pid  uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select * into b from public.books x where x.id = bid and x.status = 'published';
  if not found then
    raise exception 'This book is not on sale' using errcode = '22023';
  end if;
  select x.id into pid from public.book_purchases x where x.book_id = bid and x.buyer_id = auth.uid() and x.status = 'paid';
  if pid is not null then
    return query select pid, 0, 'paid'::text;
    return;
  end if;
  if b.price_kes = 0 then
    insert into public.book_purchases (book_id, buyer_id, amount_kes, status, paid_at)
    values (bid, auth.uid(), 0, 'paid', now()) returning book_purchases.id into pid;
    return query select pid, 0, 'paid'::text;
    return;
  end if;
  -- A waiting purchase at an old price is dropped; the current price applies.
  update public.book_purchases x set status = 'cancelled'
   where x.book_id = bid and x.buyer_id = auth.uid() and x.status = 'awaiting_payment' and x.amount_kes <> b.price_kes;
  select x.id into pid from public.book_purchases x
   where x.book_id = bid and x.buyer_id = auth.uid() and x.status = 'awaiting_payment';
  if pid is null then
    insert into public.book_purchases (book_id, buyer_id, amount_kes)
    values (bid, auth.uid(), b.price_kes) returning book_purchases.id into pid;
  end if;
  return query select pid, b.price_kes, 'awaiting_payment'::text;
end;
$$;
revoke execute on function public.request_book(uuid) from public, anon;
grant execute on function public.request_book(uuid) to authenticated;

create or replace function public.record_book_payment_request(
  bpid uuid, phone text, amount integer, merchant_id text, checkout_id text, by_user uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  id uuid;
begin
  insert into public.payments (book_purchase_id, phone, amount_kes, merchant_request_id, checkout_request_id, requested_by)
  values (bpid, phone, amount, merchant_id, checkout_id, by_user)
  returning payments.id into id;
  return id;
end;
$$;
revoke execute on function public.record_book_payment_request(uuid, text, integer, text, text, uuid) from public, anon, authenticated;

-- Admin → Books: sales per book.
create or replace function public.admin_book_sales()
returns table (book_id uuid, sold integer, revenue_kes integer, readers integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
  select b.id,
         count(p.id) filter (where p.status = 'paid' and p.amount_kes > 0)::integer,
         coalesce(sum(p.amount_kes) filter (where p.status = 'paid'), 0)::integer,
         count(p.id) filter (where p.status = 'paid')::integer
  from public.books b left join public.book_purchases p on p.book_id = b.id
  group by b.id;
end;
$$;
revoke execute on function public.admin_book_sales() from public, anon;
grant execute on function public.admin_book_sales() to authenticated;

-- Payment results: books join orders and ads (otherwise as in Phase 2b).
create or replace function public.record_payment_result(
  checkout_id text, code integer, descr text, receipt text, paid_amount numeric, raw jsonb
)
returns text   -- 'paid' | 'already_final' | 'failed' | 'unknown' | 'underpaid' | 'paid_after_cancel'
language plpgsql
security definer
set search_path = public
as $$
declare
  p      public.payments;
  o      public.orders;
  promo  public.farm_promotions;
  l      record;
  start  timestamptz;
begin
  select * into p from public.payments x where x.checkout_request_id = checkout_id for update;
  if not found then
    return 'unknown';
  end if;
  if not (p.status = 'requested' or (p.status = 'expired' and p.result_code is null)) then
    return 'already_final';
  end if;

  if code <> 0 then
    update public.payments x
       set status = case when code = 1032 then 'cancelled'::public.payment_status
                         when code in (1037, 1019) then 'expired'::public.payment_status
                         else 'failed'::public.payment_status end,
           result_code = code, result_desc = descr, callback = raw, completed_at = now()
     where x.id = p.id;
    return 'failed';
  end if;

  update public.payments x
     set status = 'succeeded', result_code = 0, result_desc = descr, mpesa_receipt = receipt,
         callback = raw, completed_at = now()
   where x.id = p.id;

  -- Ebook
  if p.book_purchase_id is not null then
    if paid_amount is not null and paid_amount < p.amount_kes then
      return 'underpaid';
    end if;
    update public.book_purchases x set status = 'paid', paid_at = now(), receipt = record_payment_result.receipt
     where x.id = p.book_purchase_id and x.status <> 'paid'
       and not exists (select 1 from public.book_purchases y
                        where y.book_id = x.book_id and y.buyer_id = x.buyer_id and y.status = 'paid');
    return 'paid';
  end if;

  -- Featured listing
  if p.promotion_id is not null then
    select * into promo from public.farm_promotions x where x.id = p.promotion_id for update;
    insert into public.ledger_entries (farm_id, kind, amount_kes, reference)
    values (promo.farm_id, 'promotion_fee', coalesce(paid_amount, p.amount_kes), receipt);
    if coalesce(paid_amount, 0) < promo.amount_kes then
      return 'underpaid';
    end if;
    -- A second plan bought while one is running starts when the first ends.
    select greatest(now(), coalesce(max(x.ends_at), now())) into start
      from public.farm_promotions x
     where x.farm_id = promo.farm_id and x.status = 'active' and x.id <> promo.id;
    update public.farm_promotions x
       set status = 'active', starts_at = start, ends_at = start + make_interval(days => promo.days)
     where x.id = promo.id;
    return 'paid';
  end if;

  -- Order
  select * into o from public.orders x where x.id = p.order_id for update;

  insert into public.ledger_entries (order_id, farm_id, kind, amount_kes, reference)
  values (o.id, o.farm_id, 'buyer_payment', coalesce(paid_amount, p.amount_kes), receipt);

  if o.status <> 'awaiting_payment' then
    insert into public.ledger_entries (order_id, farm_id, kind, amount_kes, reference)
    values (o.id, o.farm_id, 'refund_due', coalesce(paid_amount, p.amount_kes), receipt);
    return 'paid_after_cancel';
  end if;

  if coalesce(paid_amount, 0) < o.subtotal_kes then
    insert into public.ledger_entries (order_id, farm_id, kind, amount_kes, reference)
    values (o.id, o.farm_id, 'refund_due', coalesce(paid_amount, 0), receipt);
    return 'underpaid';
  end if;

  perform set_config('i12farm.status_note', 'M-Pesa ' || coalesce(receipt, ''), true);
  update public.orders x set status = 'paid', paid_at = now() where x.id = o.id;
  perform set_config('i12farm.status_note', '', true);

  insert into public.ledger_entries (order_id, farm_id, kind, amount_kes, reference) values
    (o.id, o.farm_id, 'commission',     o.commission_kes,    receipt),
    (o.id, o.farm_id, 'farmer_payable', o.farmer_payout_kes, receipt);

  for l in select i.listing_id, i.quantity from public.order_items i where i.order_id = o.id and i.listing_id is not null loop
    update public.listings x
       set quantity = greatest(x.quantity - l.quantity, 0),
           status = case when x.quantity is not null and x.quantity - l.quantity <= 0 then 'sold_out'::public.listing_status else x.status end
     where x.id = l.listing_id and x.quantity is not null;
  end loop;

  return 'paid';
end;
$$;
revoke execute on function public.record_payment_result(text, integer, text, text, numeric, jsonb) from public, anon, authenticated;
