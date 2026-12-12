-- i12farm · Ebook Library tests (Dec 2026): admins publish books, readers see
-- only published ones, free books go straight to the shelf, paid books need a
-- successful M-Pesa payment, purchases stay private.
-- Runs after the seed (scripts/test-db.sh).

\set buyer  '00000000-0000-4000-8000-0000000000b1'
\set farmer '00000000-0000-4000-8000-0000000000f1'
\set admin  '00000000-0000-4000-8000-0000000000ad'

reset role;
select set_config('app.user_id', '', false);

set role authenticated;
select set_config('app.user_id', :'farmer', false);
do $$
begin
  begin
    insert into public.books (slug, title, author) values ('sneaky', 'Sneaky book', 'Someone');
    raise exception 'FAIL: a farmer added a book';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  only admins add books';
end $$;

select set_config('app.user_id', :'admin', false);
insert into public.books (id, slug, title, author, price_kes, status, file_path) values
  ('40000000-0000-4000-8000-000000000001', 'free-guide',  'Free poultry guide', 'i12farm', 0,   'published', 'books/one.pdf'),
  ('40000000-0000-4000-8000-000000000002', 'dairy-book',  'Dairy for profit',   'i12farm', 450, 'published', 'books/two.pdf'),
  ('40000000-0000-4000-8000-000000000003', 'draft-book',  'Not ready yet',      'i12farm', 300, 'draft',     null);
do $$
begin
  begin
    update public.books set status = 'published' where slug = 'draft-book';
    raise exception 'FAIL: a book without a file was published';
  exception when check_violation then null;
  end;
  raise notice 'ok  a book needs its PDF before it is published';
end $$;

set role anon;
select set_config('app.user_id', '', false);
do $$
begin
  if exists (select 1 from public.books where slug = 'draft-book') or (select count(*) from public.books) <> 2 then
    raise exception 'FAIL: visitors should see published books only';
  end if;
  raise notice 'ok  visitors see published books only';
end $$;

set role authenticated;
select set_config('app.user_id', :'buyer', false);
do $$
declare
  r record;
  again uuid;
begin
  select * into r from public.request_book('40000000-0000-4000-8000-000000000001');
  if r.status <> 'paid' or not public.owns_book('40000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: a free book should be on the shelf at once';
  end if;
  select * into r from public.request_book('40000000-0000-4000-8000-000000000002');
  if r.status <> 'awaiting_payment' or r.amount_kes <> 450 or public.owns_book('40000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: a paid book should wait for payment';
  end if;
  select id into again from public.request_book('40000000-0000-4000-8000-000000000002');
  if again <> r.id then raise exception 'FAIL: asking again should reuse the waiting purchase'; end if;
  begin
    perform public.request_book('40000000-0000-4000-8000-000000000003');
    raise exception 'FAIL: bought a draft';
  exception when invalid_parameter_value then null;
  end;
  raise notice 'ok  free books go to the shelf; paid books wait for payment';
end $$;

-- M-Pesa answers (as the payment callback does).
reset role;
select public.record_book_payment_request(
  (select id from public.book_purchases where book_id = '40000000-0000-4000-8000-000000000002' and status = 'awaiting_payment'),
  '254700000003', 450, 'pesi', 'BOOKTEST1', :'buyer');
select public.record_payment_result('BOOKTEST1', 0, 'ok', 'RCPT123', 450, '{}') as first \gset
select public.record_payment_result('BOOKTEST1', 0, 'ok', 'RCPT123', 450, '{}') as second \gset
set role authenticated;
select set_config('app.user_id', :'buyer', false);
do $$
begin
  if not public.owns_book('40000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: a paid book is not on the shelf';
  end if;
  raise notice 'ok  a successful payment puts the book on the shelf';
end $$;
select set_config('t.first', :'first', false), set_config('t.second', :'second', false) \gset
do $$
begin
  if current_setting('t.first') <> 'paid' or current_setting('t.second') <> 'already_final' then
    raise exception 'FAIL: payment results % then % (want paid, then already_final)', current_setting('t.first'), current_setting('t.second');
  end if;
  raise notice 'ok  a payment result is recorded once';
end $$;

select set_config('app.user_id', :'farmer', false);
do $$
begin
  if exists (select 1 from public.book_purchases) or public.owns_book('40000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: someone else''s purchases are visible';
  end if;
  raise notice 'ok  purchases are private to the reader';
end $$;

select set_config('app.user_id', :'admin', false);
do $$
begin
  if (select revenue_kes from public.admin_book_sales() where book_id = '40000000-0000-4000-8000-000000000002') <> 450 then
    raise exception 'FAIL: book sales for admins';
  end if;
  raise notice 'ok  admins see sales per book';
end $$;

reset role;
delete from public.books where id in ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003');
select 'ebook tests passed' as result;
