-- Vendor maps renumbering (Dec 2026): two Lot 2 booths became spaces #14 and #15, so every
-- space numbered 14 or higher moves up by 2 (112th St tents #16-#23, food truck #24,
-- Urban Garden Center #25-#32, 111th St artist tents #33-#42).
--
-- Run ONCE, right after the vendor maps update goes live, and only if vendors were already
-- placed on the market board using the earlier numbering (112th St tents starting at #14).
-- Paste into the Supabase SQL Editor and run. Running it twice would shift everyone again.
--
-- Two steps inside one transaction so no two vendors ever share a number midway
-- (space numbers are unique per date).
begin;
update public.market_spaces set space_number = space_number + 1000, updated_at = now() where space_number >= 14;
update public.market_spaces set space_number = space_number - 998 where space_number >= 1014;
commit;
