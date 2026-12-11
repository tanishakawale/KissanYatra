Kissan Yatra rental completion patch

Replaces only mobile/src/screens/ExploreTab.js from MarkerNavigation.
Adds category filter, owner-only management controls, editing name/description/price, reversible delisting. Existing Supabase RLS must permit owners to update and read their listings. No destructive deletion. Existing bookings remain intact. Delisting is marketplace visibility, not a date-based availability calendar.

Photo verification: use Supabase Table Editor > listings; inspect the matching photo in Storage > equipment-images using image_urls path, verify it is genuine and matches listing, then set verification_status to Verified or Rejected as administrator. Do not approve test or stock photos. Existing trigger restricts client status changes. This does not establish ownership or automated image verification.

Test: owner edits price, delists, restores; another signed-in account books active equipment and owner approves. Test category and GPS filters and marker navigation. Live database and native testing not performed here.
