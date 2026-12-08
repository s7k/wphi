import { test } from "node:test";
import assert from "node:assert/strict";
import { on, post } from "./bus.ts";

test("送った物を同期でそのまま渡し、やめた後は届かない", () => {
  const got: unknown[] = [];
  const payload = { a: 1 };
  const off = on<{ a: number }>("x", (d) => got.push(d));
  post("x", payload);
  assert.equal(got[0], payload);
  off();
  post("x", payload);
  assert.equal(got.length, 1);
});
