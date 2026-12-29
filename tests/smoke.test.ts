import assert from "node:assert/strict";
import { test } from "node:test";

import type { Context } from "hono";

import { getPagination } from "../src/extras/pagination";
import { publicUserSelect } from "../src/extras/public-user";

const contextWith = (query: Record<string, string>): Context =>
  ({ req: { query: (key: string) => query[key] } }) as unknown as Context;

test("getPagination clamps unsafe page/limit values", () => {
  assert.deepEqual(getPagination(contextWith({})), { page: 1, limit: 10, skip: 0 });
  assert.deepEqual(getPagination(contextWith({ page: "3", limit: "500" })), {
    page: 3,
    limit: 50,
    skip: 100,
  });
  assert.deepEqual(getPagination(contextWith({ page: "-2", limit: "abc" })), {
    page: 1,
    limit: 10,
    skip: 0,
  });
});

test("publicUserSelect never exposes email fields", () => {
  assert.deepEqual(Object.keys(publicUserSelect).sort(), ["id", "image", "name"]);
});
