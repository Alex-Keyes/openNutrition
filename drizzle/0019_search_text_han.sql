-- Search keys now keep Han characters (src/modules/foods/text.ts). Before, every character outside
-- a-z0-9 counted as punctuation to the key, so a name like 鸡胸肉 was stored as an empty key and no
-- Chinese search could ever match it. For the rows whose name, brand or names contain Han characters
-- but whose search_text has none, put the new key of name, brand and names in front of their
-- search_text, once. In front, so the 2,000-character cap trims the old key, never the new words.
--
-- The SQL mirrors searchKey exactly: NFD, combining marks stripped, lowercase, ß to ss, đ (and the Đ
-- a C-locale lower() leaves) to d, then everything but a-z 0-9 % . , + space and the Han ranges
-- (iteration mark, extension A, unified ideographs, compatibility) turned into spaces. Rows whose
-- search_text already carries Han are left alone, so running this again is harmless. Run it with the
-- app stopped (the image's AUTO_MIGRATE does that on start), as 0018: docs/backup-restore.md, Upgrades.
UPDATE "foods"
SET "search_text" = left(btrim(btrim(regexp_replace(regexp_replace(translate(replace(lower(regexp_replace(normalize(concat_ws(' ', "name", "brand", (SELECT string_agg(v, ' ') FROM jsonb_each_text("names") AS t(k, v))), NFD),
    '[̀-ͯ]', '', 'g')), 'ß', 'ss'), 'đĐ', 'dd'),
    '[^a-z0-9%.,+ 々㐀-䶿一-鿿豈-﫿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text"), 2000)
WHERE concat_ws(' ', "name", "brand", "names"::text) ~ '[々㐀-䶿一-鿿豈-﫿]'
  AND "search_text" !~ '[々㐀-䶿一-鿿豈-﫿]';
--> statement-breakpoint
UPDATE "supplements"
SET "search_text" = left(btrim(btrim(regexp_replace(regexp_replace(translate(replace(lower(regexp_replace(normalize(concat_ws(' ', "name", "brand"), NFD),
    '[̀-ͯ]', '', 'g')), 'ß', 'ss'), 'đĐ', 'dd'),
    '[^a-z0-9%.,+ 々㐀-䶿一-鿿豈-﫿]+', ' ', 'g'), '[[:space:]]+', ' ', 'g')) || ' ' || "search_text"), 2000)
WHERE concat_ws(' ', "name", "brand") ~ '[々㐀-䶿一-鿿豈-﫿]'
  AND "search_text" !~ '[々㐀-䶿一-鿿豈-﫿]';
