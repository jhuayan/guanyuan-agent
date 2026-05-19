import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("setup local env script is documented in package scripts", async () => {
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  assert.equal(pkg.scripts["setup:local"], "node scripts/setup-local-env.js");
  assert.equal(pkg.scripts["smoke:interpret"], "node scripts/smoke-interpret.js");
  assert.equal(pkg.scripts["eval:models"], "node scripts/eval-models.js");
});
