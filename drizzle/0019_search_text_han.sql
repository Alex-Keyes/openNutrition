-- Search keys now keep Han characters (src/modules/foods/text.ts). Before, every character outside
-- a-z0-9 counted as punctuation to the key, so a name like 鸡胸肉 was stored as an empty key and no
-- Chinese search could ever match it. For the rows that contain Han, put the folded key in front of
-- their search_text: in front, so the 2,000-character cap trims the old key, never the new words.
-- The ranges are what `\p{Script=Han}` keeps in TypeScript: CJK unified ideographs (U+4E00-9FFF),
-- extension A (U+3400-4DBF) and the compatibility block (U+F900-FAFF). No other row changes.
-- Run it with the app stopped (the image's AUTO_MIGRATE does that on start), so no old-version writer
-- stores an unfolded key after it: docs/backup-restore.md, Upgrades.
UPDATE "foods"
SET "search_text" = left(btrim(regexp_replace(regexp_replace(lower(concat_ws(' ', "name", "brand", (SELECT string_agg(v, ' ') FROM jsonb_each_text("names") AS t(k, v)))), '[^a-z0-9%.,+ 一-鿿㐀-䶿豈-﫿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text", 2000)
WHERE concat_ws(' ', "name", "brand", "names"::text) ~ '[一-鿿㐀-䶿豈-﫿]';
--> statement-breakpoint
UPDATE "supplements"
SET "search_text" = left(btrim(regexp_replace(regexp_replace(lower(concat_ws(' ', "name", "brand")), '[^a-z0-9%.,+ 一-鿿㐀-䶿豈-﫿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text", 2000)
WHERE concat_ws(' ', "name", "brand") ~ '[一-鿿㐀-䶿豈-﫿]';
