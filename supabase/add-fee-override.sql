-- Custom vendor fees: an admin can set a different fee per market date for a vendor (/admin).
-- null = the standard fee for their category ($55 hot food / food truck, $35 everyone else); 0 = no fee.
-- Paste into the Supabase SQL Editor and run. Safe to run more than once.
alter table public.vendor_applications add column if not exists fee_override_cents integer;
alter table public.vendor_applications drop constraint if exists vendor_applications_fee_override_cents_check;
alter table public.vendor_applications add constraint vendor_applications_fee_override_cents_check
  check (fee_override_cents is null or (fee_override_cents >= 0 and fee_override_cents <= 100000));
