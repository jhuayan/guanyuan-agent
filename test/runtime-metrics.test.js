import assert from "node:assert/strict";
import test from "node:test";
import { createRuntimeMetrics } from "../src/server/runtime-metrics.js";

test("records request and error metrics with normalized routes", () => {
  const metrics = createRuntimeMetrics({ startedAt: new Date(Date.now() - 5000) });

  metrics.recordRequest({ method: "GET", pathname: "/api/cases/demo-case", status: 200 });
  metrics.recordRequest({ method: "POST", pathname: "/api/admin/backup", status: 200 });
  metrics.recordError({ method: "GET", pathname: "/api/cases/demo-case", status: 500, message: "boom" });

  const snapshot = metrics.snapshot();

  assert.ok(snapshot.uptimeMs >= 5000);
  assert.equal(snapshot.requests.total, 2);
  assert.equal(snapshot.requests.byRoute["GET /api/cases/:id"], 1);
  assert.equal(snapshot.requests.byRoute["POST /api/admin/backup"], 1);
  assert.equal(snapshot.requests.byStatus["200"], 2);
  assert.equal(snapshot.errors.total, 1);
  assert.equal(snapshot.errors.last.pathname, "/api/cases/:id");
  assert.equal(snapshot.errors.last.message, "boom");
});
