import assert from "node:assert/strict";
import test from "node:test";
import { buildInterpretPayload, interpretWithProvider, LLM_PROVIDER } from "../src/lib/llm-provider.js";

test("remote provider posts prompt package and merges response", async () => {
  let requestBody = null;
  const fakeFetch = async (url, options) => {
    assert.equal(url, "/api/interpret");
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      async json() {
        return {
          output: {
            hexagram_summary: "远程模型摘要",
            source_basis: [],
            interpretation: "远程模型解读",
            coaching_questions: [{ title: "行动", question: "你能先验证什么？" }],
            action_experiment: { action: "做一次访谈", success_criteria: "记录三个事实", risk_level: "low" },
            safety_notice: "仅供反思参考。",
          },
        };
      },
    };
  };

  const payload = buildInterpretPayload({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
  });
  const reading = await interpretWithProvider({
    provider: LLM_PROVIDER.remoteApi,
    payload,
    fetchImpl: fakeFetch,
    remoteModel: "deepseek-v4-pro",
  });

  assert.equal(requestBody.prompt_package.version, "prompt-package-v1");
  assert.equal(payload.handbookGuidance.preferred_yongshen, "官鬼爻");
  assert.equal(requestBody.prompt_package.context.handbook_guidance.preferred_yongshen, "官鬼爻");
  assert.equal(payload.liuyaoMounting.preferredYongshen, "官鬼爻");
  assert.equal(requestBody.prompt_package.context.liuyao_mounting.preferred_yongshen, "官鬼爻");
  assert.ok(requestBody.prompt_package.context.liuyao_mounting.yongshen_selection.chosenLabel);
  assert.match(payload.mountingJudgment.yongshen, /用神|落在/);
  assert.match(requestBody.prompt_package.context.mounting_judgment.yuanshen, /元神/);
  assert.match(payload.structuredJudgment.tendency.level, /偏有利|偏受阻|拉扯中/);
  assert.ok(Array.isArray(requestBody.prompt_package.context.structured_judgment.supports));
  assert.equal(requestBody.model, "deepseek-v4-pro");
  assert.equal(reading.interpretation, "远程模型解读");
  assert.equal(reading.action, "做一次访谈");
  assert.equal(reading._remoteMeta.provider, "remote-api");
  assert.equal(reading._remoteMeta.model, "deepseek-v4-pro");
});
