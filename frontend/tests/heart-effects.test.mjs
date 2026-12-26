import test from "node:test";
import assert from "node:assert/strict";
import { heartbeat } from "../app/heart-effects.ts";

test("heartbeat has a stronger first pulse and a smaller second pulse", () => {
  const first = heartbeat(0.12 / 1.2);
  const second = heartbeat(0.32 / 1.2);
  assert.ok(first > second);
  assert.ok(second > heartbeat(0.7 / 1.2));
});

test("heartbeat repeats every cycle", () => {
  assert.ok(Math.abs(heartbeat(0.1) - heartbeat(0.1 + 1 / 1.2)) < 1e-10);
});
