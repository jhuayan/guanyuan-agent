import assert from "node:assert/strict";
import test from "node:test";
import { buildReadingEvalVariant, renderReadingEvalMarkdown } from "../src/lib/reading-eval.js";

test("builds reading eval variant summary", () => {
  const variant = buildReadingEvalVariant({
    id: "core-first",
    label: "核心资料优先",
    strategy: "core-first",
    sources: [
      {
        title: "六爻总论.pdf · a#1",
        filename: "六爻总论.pdf",
        category: "liuyao",
        chunkId: "a#1",
        score: 42,
        libraryTier: "core",
        retrievalStrategy: "core-first",
        coreRole: "basics",
        matchedTerms: ["用神"],
        body: "资料摘录",
      },
    ],
    reading: {
      plainConclusion: "先补信息，再决定要不要动。",
      meaningForYou: "放到你的问题里，先把岗位和风险摸清。",
      interpretation: "这次卦更提醒你先确认现实证据。",
      lineText: "动爻提示变化中的关键张力。",
      action: "找一个目标岗位从业者聊 20 分钟。",
      criteria: "拿到 3 条一手信息。",
      coaching: [{ title: "先看事实", body: "你现在已经掌握了哪些一手信息？" }],
      safetyNotice: "重大决定请结合现实信息。",
      primary: "乾为天",
      changed: "天风姤",
      moving: "九三爻",
      modelSourceBasis: [],
    },
  });

  assert.equal(variant.source_count, 1);
  assert.equal(variant.reading.primary, "乾为天");
  assert.equal(variant.sources[0].library_tier, "core");
});

test("renders markdown comparison report", () => {
  const markdown = renderReadingEvalMarkdown({
    generated_at: "2026-04-29T00:00:00.000Z",
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 8, 9, 7, 7, 7],
    provider: "deepseek",
    model: "deepseek-v4-flash",
    variants: [
      buildReadingEvalVariant({
        id: "core-first",
        label: "核心资料优先",
        strategy: "core-first",
        sources: [],
        reading: {
          plainConclusion: "先补信息，再决定要不要动。",
          meaningForYou: "放到你的问题里，先把岗位和风险摸清。",
          interpretation: "这次卦更提醒你先确认现实证据。",
          lineText: "动爻提示变化中的关键张力。",
          action: "找一个目标岗位从业者聊 20 分钟。",
          criteria: "拿到 3 条一手信息。",
          coaching: [],
          safetyNotice: "",
          primary: "乾为天",
          changed: "天风姤",
          moving: "九三爻",
          modelSourceBasis: [],
        },
      }),
    ],
  });

  assert.match(markdown, /解读 A\/B 对比/);
  assert.match(markdown, /核心资料优先/);
  assert.match(markdown, /先补信息，再决定要不要动/);
  assert.match(markdown, /模型使用的资料摘要/);
});
