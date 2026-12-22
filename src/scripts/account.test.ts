import { test } from "node:test";
import assert from "node:assert/strict";
import { claimGuestData, switchProfile, GUEST } from "../helpers/profile";
import { nextPage } from "../helpers/nextPage";

function storage() {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as Storage;
}
test("each account keeps its own saved plans and chats", () => {
  const s = storage();
  s.setItem("unrelated", "x");
  s.setItem("otto.conversations.v1", "guest chat");
  switchProfile("a", s);
  assert.equal(s.getItem("otto.conversations.v1"), null);
  s.setItem("otto.conversations.v1", "a chat");
  switchProfile("b", s);
  assert.equal(s.getItem("otto.conversations.v1"), null);
  switchProfile("a", s);
  assert.equal(s.getItem("otto.conversations.v1"), "a chat");
  switchProfile(GUEST, s);
  assert.equal(s.getItem("otto.conversations.v1"), "guest chat");
  assert.equal(s.getItem("unrelated"), "x");
});
test("signing up keeps what a guest made", () => {
  const s = storage();
  s.setItem("otto-preview-workspace", "plan");
  s.setItem("otto-data-source", "demo");
  claimGuestData("a", s);
  assert.equal(s.getItem("otto-data-source"), null);
  switchProfile("a", s);
  assert.equal(s.getItem("otto-preview-workspace"), "plan");
  switchProfile(GUEST, s);
  assert.equal(s.getItem("otto-preview-workspace"), null);
});
test("login only continues to OTTO pages", () => {
  assert.equal(nextPage("/grow"), "/grow");
  for (const bad of [null, "", "https://evil.test", "//evil.test", "/login"])
    assert.equal(nextPage(bad), "/overview");
});
