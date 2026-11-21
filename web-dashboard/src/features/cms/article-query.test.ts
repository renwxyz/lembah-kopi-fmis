import { test } from "node:test";
import assert from "node:assert/strict";
import { ARTICLE_DETAIL_QUERY_OPTIONS } from "./article-query.ts";

// Review akhir #1 dan #3. Editor mengisi form sekali dari data yang dimuat. Jika data itu berasal dari
// cache yang masih "segar" (QueryProvider memakai staleTime 5 menit), editor membuka versi lama dan
// menimpa hasil simpan admin lain (termasuk merujuk foto yang sudah dihapus dari MinIO). Karena itu
// detail artikel tidak boleh di-cache dan tidak boleh refetch di latar saat editor terbuka.
test("opsi query detail artikel: selalu muat segar saat editor dibuka", () => {
  assert.equal(ARTICLE_DETAIL_QUERY_OPTIONS.staleTime, 0, "tidak boleh memakai data dianggap segar");
  assert.equal(ARTICLE_DETAIL_QUERY_OPTIONS.gcTime, 0, "cache dibuang begitu editor ditutup");
});

test("opsi query detail artikel: tidak refetch di latar saat editor terbuka", () => {
  assert.equal(ARTICLE_DETAIL_QUERY_OPTIONS.refetchOnReconnect, false);
  assert.equal(ARTICLE_DETAIL_QUERY_OPTIONS.refetchOnWindowFocus, false);
});
