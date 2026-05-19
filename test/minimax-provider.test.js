import assert from "node:assert/strict";
import test from "node:test";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { buildMiniMaxChatRequest, callMiniMaxChatCompletions, extractMiniMaxOutputJSON } from "../src/server/minimax-provider.js";

const modelOutput = {
  hexagram_summary: "摘要",
  source_basis: [],
  interpretation: "解读",
  coaching_questions: [{ title: "追问", question: "你看见了什么？" }],
  action_experiment: { action: "访谈", success_criteria: "记录事实", risk_level: "low" },
  safety_notice: "仅供参考",
};

function promptPackage() {
  return buildPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
  });
}

test("builds MiniMax chat completions request", () => {
  const request = buildMiniMaxChatRequest(promptPackage(), { model: "MiniMax-M2.5" });
  assert.equal(request.model, "MiniMax-M2.5");
  assert.equal(request.stream, false);
  assert.equal(request.messages.length, 3);
  assert.equal(request.messages[1].role, "system");
});

test("extracts MiniMax choices message content", () => {
  const output = extractMiniMaxOutputJSON({
    choices: [{ message: { content: JSON.stringify(modelOutput) } }],
  });
  assert.equal(output.interpretation, "解读");
});

test("calls MiniMax API with fake fetch", async () => {
  let url = "";
  let auth = "";
  const fakeFetch = async (requestUrl, options) => {
    url = requestUrl;
    auth = options.headers.Authorization;
    return {
      ok: true,
      async json() {
        return { choices: [{ message: { content: JSON.stringify(modelOutput) } }] };
      },
    };
  };

  const output = await callMiniMaxChatCompletions(
    promptPackage(),
    { model: "MiniMax-M2.5", apiKey: "key", baseUrl: "https://api.minimax.io/v1" },
    fakeFetch
  );
  assert.equal(url, "https://api.minimax.io/v1/chat/completions");
  assert.equal(auth, "Bearer key");
  assert.equal(output.action_experiment.action, "访谈");
});
