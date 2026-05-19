import assert from "node:assert/strict";
import test from "node:test";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import {
  buildDeepSeekChatRequest,
  callDeepSeekChatCompletions,
  extractDeepSeekOutputJSON,
  normalizeDeepSeekClarifyOutput,
  normalizeDeepSeekInterpretOutput,
} from "../src/server/deepseek-provider.js";
import { buildClarifyPromptPackage } from "../src/lib/clarify-prompt.js";

const modelOutput = {
  hexagram_summary: "摘要",
  divination_process: {
    paigua_overview: "排卦",
    yongshen_focus: "用神",
    moving_line_focus: "动爻",
    judgment_path: "结论链",
  },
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

test("builds DeepSeek chat completions request", () => {
  const request = buildDeepSeekChatRequest(promptPackage(), { model: "deepseek-v4-flash" });
  assert.equal(request.model, "deepseek-v4-flash");
  assert.equal(request.stream, false);
  assert.equal(request.response_format.type, "json_object");
  assert.equal(request.messages.length, 3);
  assert.equal(request.messages[1].role, "system");
});

test("extracts DeepSeek choices message content", () => {
  const output = extractDeepSeekOutputJSON({
    choices: [{ message: { content: JSON.stringify(modelOutput) } }],
  });
  assert.equal(output.interpretation, "解读");
});

test("calls DeepSeek API with fake fetch", async () => {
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

  const output = await callDeepSeekChatCompletions(
    promptPackage(),
    { model: "deepseek-v4-flash", apiKey: "key", baseUrl: "https://api.deepseek.com" },
    fakeFetch
  );
  assert.equal(url, "https://api.deepseek.com/chat/completions");
  assert.equal(auth, "Bearer key");
  assert.equal(output.action_experiment.action, "访谈");
  assert.equal(output.divination_process.paigua_overview, "排卦");
});

test("normalizes DeepSeek chinese field output", () => {
  const output = normalizeDeepSeekInterpretOutput({
    卦象概览: {
      主卦: "天火同人（䷌）",
      变卦: "天雷无妄（䷘）",
      动爻: "九三",
    },
    资料依据: {
      来源: "本地试跑资料（smoke#1）",
      摘要: "动爻代表变化中的关键张力。",
      说明: "依据有限。",
    },
    问题解读: {
      当前处境: "目前不宜躁进。",
      换工作建议: "先观察，再行动。",
    },
    断卦过程: {
      排卦过程: "先得主卦与变卦。",
      用神: "先取官鬼爻为用神。",
      动爻分析: "九三是关键变化点。",
      断卦逻辑: "先定用神，再看动变，最后落结论。",
    },
    教练式追问: ["你真正想改变的是什么？"],
    行动实验: {
      建议: "先做一次访谈。",
      目的: "验证外部机会是否匹配。",
    },
    安全提醒: "仅供参考。",
  });

  assert.match(output.hexagram_summary, /主卦：天火同人/);
  assert.equal(output.divination_process.yongshen_focus, "先取官鬼爻为用神。");
  assert.equal(output.source_basis[0].source_id, "本地试跑资料（smoke#1）");
  assert.match(output.interpretation, /先观察，再行动/);
  assert.equal(output.coaching_questions[0].question, "你真正想改变的是什么？");
  assert.equal(output.action_experiment.success_criteria, "验证外部机会是否匹配。");
  assert.equal(output.safety_notice, "仅供参考。");
});

test("normalizes DeepSeek standard keys with loose nested shapes", () => {
  const output = normalizeDeepSeekInterpretOutput({
    hexagram_summary: "这是摘要",
    divination_process: {
      paigua_overview: "排卦A",
      yongshen_focus: "用神A",
      moving_line_focus: "动爻A",
      judgment_path: "结论链A",
    },
    source_basis: [{ id: "smoke#1", title: "本地试跑资料", excerpt: "动爻代表变化中的关键张力。" }],
    interpretation: "这是解读",
    coaching_questions: ["你真正想改变的是什么？"],
    action_experiment: {
      action: "先做一次访谈。",
      success_criteria: "验证外部机会是否匹配。",
      risk_level: "低",
    },
    safety_notice: "仅供参考。",
  });

  assert.equal(output.source_basis[0].source_id, "smoke#1");
  assert.equal(output.divination_process.judgment_path, "结论链A");
  assert.equal(output.source_basis[0].summary, "动爻代表变化中的关键张力。");
  assert.equal(output.coaching_questions[0].question, "你真正想改变的是什么？");
  assert.equal(output.action_experiment.risk_level, "low");
});

test("normalizes DeepSeek chinese clarify output", () => {
  const output = normalizeDeepSeekClarifyOutput({
    状态: "ready",
    标题: "问题已经可以起卦",
    说明: "我识别到你真正想问的是换工作的时机和风险。",
    建议: [
      "我想聚焦换工作的时机和主要风险",
      { 内容: "我想先验证外部机会是否真的适合自己" },
    ],
  });

  assert.equal(output.status, "ready");
  assert.equal(output.title, "问题已经可以起卦");
  assert.equal(output.options[0].text, "我想聚焦换工作的时机和主要风险");
  assert.equal(output.options[1].text, "我想先验证外部机会是否真的适合自己");
});

test("normalizes DeepSeek clarify status aliases", () => {
  const output = normalizeDeepSeekClarifyOutput({
    status: "success",
    title: "问题已经可以起卦",
    message: "我识别到你在问换工作的时机。",
    options: [{ text: "我想看清换工作的时机和风险" }],
  });

  assert.equal(output.status, "ready");
});

test("calls DeepSeek clarify API with fake fetch", async () => {
  const fakeFetch = async () => ({
    ok: true,
    async json() {
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                状态: "ready",
                标题: "问题已经可以起卦",
                说明: "我识别到你在问换工作的时机。",
                建议: ["我想看清换工作的时机和风险", "我想先验证外部机会是否适合自己"],
              }),
            },
          },
        ],
      };
    },
  });

  const output = await callDeepSeekChatCompletions(
    buildClarifyPromptPackage({ question: "我最近适不适合换工作？", type: "事业" }),
    { model: "deepseek-v4-flash", apiKey: "key", baseUrl: "https://api.deepseek.com" },
    fakeFetch
  );

  assert.equal(output.status, "ready");
  assert.equal(output.options[0].text, "我想看清换工作的时机和风险");
});
