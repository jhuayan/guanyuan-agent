import assert from "node:assert/strict";
import test from "node:test";
import { parseEnvFile, redacted } from "../src/server/env.js";

test("parses env file content", () => {
  const parsed = parseEnvFile(`
# comment
INTERPRET_PROVIDER=minimax
MINIMAX_API_KEY="secret-value"
BAD LINE
`);
  assert.equal(parsed.INTERPRET_PROVIDER, "minimax");
  assert.equal(parsed.MINIMAX_API_KEY, "secret-value");
});

test("redacts secrets", () => {
  assert.equal(redacted("sk-1234567890"), "sk-1...7890");
  assert.equal(redacted("short"), "***");
});
