-- Search keys now fold "đ" to "d" (src/modules/foods/text.ts). Before, NFD left "đ" alone and the
-- key dropped it as punctuation ("đậu" -> " au"), so a search for "đậu" would no longer find records
-- stored with the old key. Append the folded name, brand and names of those records to their search_text,
-- once. Only rows that contain đ/Đ are touched; nothing else changes.
UPDATE "foods"
SET "search_text" = left(
  "search_text" || ' ' || btrim(regexp_replace(regexp_replace(lower(translate(
    concat_ws(' ', "name", "brand", (SELECT string_agg(v, ' ') FROM jsonb_each_text("names") AS t(k, v))),
    'àÀáÁảẢãÃạẠăĂằẰắẮẳẲẵẴặẶâÂầẦấẤẩẨẫẪậẬèÈéÉẻẺẽẼẹẸêÊềỀếẾểỂễỄệỆìÌíÍỉỈĩĨịỊòÒóÓỏỎõÕọỌôÔồỒốỐổỔỗỖộỘơƠờỜớỚởỞỡỠợỢùÙúÚủỦũŨụỤưƯừỪứỨửỬữỮựỰỳỲýÝỷỶỹỸỵỴđĐ',
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeeeeeeeeeeeiiiiiiiiiioooooooooooooooooooooooooooooooooouuuuuuuuuuuuuuuuuuuuuuyyyyyyyyyydd'
  )), '[^a-z0-9%.,+ ]+', ' ', 'g'), '\s+', ' ', 'g')),
  2000
)
WHERE concat_ws(' ', "name", "brand", "names"::text) ~ '[đĐ]';
