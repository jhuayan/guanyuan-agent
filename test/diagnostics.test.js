import assert from "node:assert/strict";
import test from "node:test";
import { benchmarkFromContext, createDiagnosticsState, diagnosticTone, healthFromError, healthFromResponse } from "../src/lib/diagnostics.js";

test("creates initial diagnostics state", () => {
  const state = createDiagnosticsState();
  assert.equal(state.health.status, "checking");
  assert.equal(state.benchmark.pill, "待检测");
  assert.equal(state.clarify.route, "local");
  assert.equal(state.interpret.route, "local");
});

test("maps health response into diagnostics state", () => {
  const state = healthFromResponse({ ok: true, provider: "minimax", model: "MiniMax-M2.5" });
  assert.equal(state.status, "ready");
  assert.match(state.detail, /minimax/);
});

test("maps health error and tones", () => {
  const state = healthFromError();
  assert.equal(state.status, "error");
  assert.equal(diagnosticTone("ready"), "green");
  assert.equal(diagnosticTone("fallback"), "gold");
  assert.equal(diagnosticTone("idle"), "");
});

test("maps benchmark conclusion for default remote model", () => {
  const state = benchmarkFromContext({ providerMode: "remote-api", model: "deepseek-v4-flash" });
  assert.equal(state.pill, "默认候选");
  assert.equal(state.status, "recommended");
});

test("maps benchmark conclusion for pro model and local mode", () => {
  const pro = benchmarkFromContext({ providerMode: "remote-api", model: "deepseek-v4-pro" });
  const local = benchmarkFromContext({ providerMode: "local-rules", model: "deepseek-v4-flash" });
  assert.equal(pro.pill, "待观察");
  assert.equal(local.pill, "远程未启用");
});
