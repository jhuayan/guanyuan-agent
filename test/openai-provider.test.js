import assert from "node:assert/strict";
import test from "node:test";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { buildOpenAIResponsesRequest, callOpenAIResponses, extractResponsesOutputJSON } from "../src/server/openai-provider.js";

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

test("builds OpenAI Responses request with json schema output", () => {
  const request = buildOpenAIResponsesRequest(promptPackage(), { model: "gpt-test" });
  assert.equal(request.model, "gpt-test");
  assert.equal(request.text.format.type, "json_schema");
  assert.equal(request.input.length, 3);
});

test("extracts output_text from Responses API shape", () => {
  const output = extractResponsesOutputJSON({
    output: [{ content: [{ type: "output_text", text: JSON.stringify(modelOutput) }] }],
  });
  assert.equal(output.interpretation, "解读");
});

test("calls OpenAI Responses API with fake fetch", async () => {
  let url = "";
  let auth = "";
  const fakeFetch = async (requestUrl, options) => {
    url = requestUrl;
    auth = options.headers.Authorization;
    return {
      ok: true,
      async json() {
        return { output_text: JSON.stringify(modelOutput) };
      },
    };
  };

  const output = await callOpenAIResponses(
    promptPackage(),
    { model: "gpt-test", apiKey: "key", baseUrl: "https://example.test/v1" },
    fakeFetch
  );
  assert.equal(url, "https://example.test/v1/responses");
  assert.equal(auth, "Bearer key");
  assert.equal(output.action_experiment.action, "访谈");
});
