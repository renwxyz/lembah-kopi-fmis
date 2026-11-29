import { test } from "node:test";
import assert from "node:assert/strict";
import { invalidIdResponse, isSafeResourceId } from "./safe-id.ts";

test("isSafeResourceId: id sumber daya yang wajar diterima", () => {
  for (const id of ["ART-9F8ECEE1EBEC9272", "PTK-OSM-001", "KPI-78885322EE60CBCA", "GAL-1", "a1"]) {
    assert.equal(isSafeResourceId(id), true, id);
  }
});

test("isSafeResourceId: apa pun yang bisa membelokkan alamat ke API ditolak", () => {
  const bad = ["", "..", "../admin", "a/b", "a\\b", "a%2Fb", "a?x=1", "a#b", "a b", "a.b", "-a", "a".repeat(65), "ID\n"];
  for (const id of bad) {
    assert.equal(isSafeResourceId(id), false, JSON.stringify(id));
  }
});

test("invalidIdResponse: jawaban 400 berformat sama dengan galat proxy lainnya", async () => {
  const response = invalidIdResponse();
  assert.equal(response.status, 400);
  const body = (await response.json()) as { title: string; status: number };
  assert.equal(body.status, 400);
  assert.equal(body.title, "ID tidak valid");
});
