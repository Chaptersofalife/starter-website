-- Chapters of a Life: complimentary orders
--
-- Run this once in Supabase: SQL Editor > New query > paste > Run.
-- It is safe to run again; it won't duplicate anything.
-- Run the earlier files in supabase/migrations first (you already have).
--
-- What it does:
--   Orders can be marked "complimentary": created by the admin, free of
--   charge (£0, no delivery charge), and never sent through Stripe. They
--   then follow the normal steps (Paid – being designed, Preview sent,
--   Approved, Dispatched...).
--   A complimentary order must be £0, and every other order must cost more
--   than £0, so the two can never be mixed up in your sales figures.
--   As before, only the website's server can create or change orders.

alter table public.orders
  add column if not exists complimentary boolean not null default false;

alter table public.orders drop constraint if exists orders_amount_valid;
alter table public.orders add constraint orders_amount_valid check (
  (complimentary and amount_pence = 0 and delivery_pence = 0)
  or (not complimentary and amount_pence > 0)
);
