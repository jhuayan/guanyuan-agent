import assert from "node:assert/strict";
import test from "node:test";
import { getServerConfig, healthPayload, interpretPromptPackage, runPromptPackage, SERVER_PROVIDER } from "../src/server/provider.js";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { buildClarifyPromptPackage } from "../src/lib/clarify-prompt.js";

test("reads server provider config from env", () => {
  const config = getServerConfig({
    INTERPRET_PROVIDER: SERVER_PROVIDER.mock,
    INTERPRET_MODEL: "mock-test",
    INTERPRET_API_KEY: "secret",
  });
  assert.equal(config.provider, "mock");
  assert.equal(config.model, "mock-test");
  assert.equal(config.apiConfigured, true);
  assert.equal(config.apiKey, "secret");
});

test("health payload exposes provider status", () => {
  const health = healthPayload({ provider: "mock", model: "mock-local", apiConfigured: false });
  assert.equal(health.ok, true);
  assert.deepEqual(health.endpoints, ["/api/health", "/api/interpret", "/api/clarify"]);
});

test("mock provider returns model output", async () => {
  const promptPackage = buildPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
  });
  const output = await interpretPromptPackage(promptPackage, { provider: "mock", model: "mock-local", apiConfigured: false });
  assert.match(output.hexagram_summary, /本卦为乾为天/);
});

test("mock provider returns clarify output", async () => {
  const promptPackage = buildClarifyPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
  });
  const output = await runPromptPackage(promptPackage, { provider: "mock", model: "mock-local", apiConfigured: false });
  assert.equal(output.status, "ready");
  assert.ok(Array.isArray(output.options));
});

test("disabled provider returns service error", async () => {
  await assert.rejects(
    () => interpretPromptPackage({}, { provider: "disabled", model: "none", apiConfigured: false }),
    /disabled/
  );
});

test("openai provider without key asks for configuration", async () => {
  const promptPackage = buildPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
  });
  await assert.rejects(
    () => interpretPromptPackage(promptPackage, { provider: "openai", model: "gpt-test", apiConfigured: false, apiKey: "" }),
    /OPENAI_API_KEY/
  );
});

test("reads MiniMax provider defaults", () => {
  const config = getServerConfig({
    INTERPRET_PROVIDER: SERVER_PROVIDER.minimax,
    MINIMAX_API_KEY: "secret",
  });
  assert.equal(config.provider, "minimax");
  assert.equal(config.model, "MiniMax-M2.5");
  assert.equal(config.baseUrl, "https://api.minimax.io/v1");
  assert.equal(config.apiConfigured, true);
});

test("reads DeepSeek provider defaults", () => {
  const config = getServerConfig({
    INTERPRET_PROVIDER: SERVER_PROVIDER.deepseek,
    DEEPSEEK_API_KEY: "secret",
  });
  assert.equal(config.provider, "deepseek");
  assert.equal(config.model, "deepseek-v4-flash");
  assert.equal(config.baseUrl, "https://api.deepseek.com");
  assert.equal(config.apiConfigured, true);
});
