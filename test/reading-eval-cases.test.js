import assert from "node:assert/strict";
import test from "node:test";
import { READING_EVAL_CASES } from "../src/data/reading-eval-cases.js";

test("ships a small reading eval case set", () => {
  assert.ok(READING_EVAL_CASES.length >= 5);
  assert.equal(READING_EVAL_CASES.every((item) => item.question && item.type && item.lines?.length === 6), true);
});
