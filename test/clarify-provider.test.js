import assert from "node:assert/strict";
import test from "node:test";
import { clarifyWithProvider } from "../src/lib/clarify-provider.js";
import { LLM_PROVIDER } from "../src/lib/llm-provider.js";

test("remote clarify provider posts prompt package and merges response", async () => {
  let requestBody = null;
  const fakeFetch = async (url, options) => {
    assert.equal(url, "/api/clarify");
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      async json() {
        return {
          output: {
            status: "ready",
            title: "问题已经可以起卦",
            message: "我识别到你在问换工作的时机。",
            options: [{ text: "我更想聚焦换工作的时机和风险" }, { text: "我想先验证外部机会是否适合自己" }],
          },
        };
      },
    };
  };

  const clarification = await clarifyWithProvider({
    provider: LLM_PROVIDER.remoteApi,
    question: "我最近适不适合换工作？",
    type: "事业",
    fetchImpl: fakeFetch,
    remoteModel: "deepseek-v4-pro",
  });

  assert.equal(requestBody.prompt_package.version, "clarify-prompt-v1");
  assert.equal(requestBody.model, "deepseek-v4-pro");
  assert.equal(clarification.status, "ready");
  assert.equal(clarification.options[0], "我更想聚焦换工作的时机和风险");
});

test("local clarify provider falls back to rules", async () => {
  const clarification = await clarifyWithProvider({
    provider: LLM_PROVIDER.localRules,
    question: "事业",
    type: "事业",
  });

  assert.equal(clarification.status, "needs-clarification");
  assert.equal(clarification.options.length, 3);
});
