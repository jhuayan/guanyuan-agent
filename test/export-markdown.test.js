import assert from "node:assert/strict";
import test from "node:test";
import { buildCaseMarkdown, buildHistoryMarkdown, suggestedMarkdownFilename } from "../src/lib/export-markdown.js";

test("builds markdown for a tracked case", () => {
  const markdown = buildCaseMarkdown(
    {
      question: "我最近适不适合换工作？",
      clarifiedQuestion: "我想看清换工作的时机和主要风险",
      originalQuestion: "我最近适不适合换工作？",
      type: "事业",
      createdAt: "2026-04-27T12:00:00.000Z",
      primary: "乾为天",
      changed: "天风姤",
      moving: "九三爻",
      interpretation: "先验证真实信息。",
      lineText: "本卦重在校准节奏。",
      clarifyRoute: "fallback",
      clarifyAttemptModel: "deepseek-v4-pro",
      interpretRoute: "remote",
      interpretProvider: "deepseek",
      interpretModel: "deepseek-v4-flash",
      action: "约一位同行聊 30 分钟",
      criteria: "记录三个新事实",
      recheckSignal: "如果对方很快给出清晰规则和书面承诺，这次判断要往更有利方向重看。",
      review: {
        actualOutcome: "聊完发现岗位比预期更偏销售。",
        helpfulPart: "先收集信息很有帮助。",
        newUnderstanding: "我更想换的是工作内容。",
        outcomeAlignment: "recheck",
      },
      sources: [{ title: "案例笔记", body: "九三动时先访谈真实岗位。" }],
    },
    new Date("2026-04-28T12:00:00.000Z")
  );

  assert.match(markdown, /换工作的时机和主要风险/);
  assert.match(markdown, /原始问题：我最近适不适合换工作/);
  assert.match(markdown, /定问来源：回退到本地 · 原尝试 deepseek-v4-pro/);
  assert.match(markdown, /解读来源：远程解读 · deepseek \/ deepseek-v4-flash/);
  assert.match(markdown, /行动：约一位同行聊 30 分钟/);
  assert.match(markdown, /复核信号：如果对方很快给出清晰规则/);
  assert.match(markdown, /复盘判断：现实更接近反证信号/);
  assert.match(markdown, /复盘记录/);
});

test("builds history markdown with title and count", () => {
  const markdown = buildHistoryMarkdown(
    [
      {
        question: "我想看清换工作的时机和主要风险",
        type: "事业",
        createdAt: "2026-04-27T12:00:00.000Z",
        primary: "乾为天",
        changed: "天风姤",
        moving: "九三爻",
        interpretation: "先验证真实信息。",
      },
    ],
    { filter: "事业", exportedAt: new Date("2026-04-29T12:00:00.000Z") }
  );

  assert.match(markdown, /历史卦例导出 - 事业/);
  assert.match(markdown, /导出条数：1/);
});

test("suggests markdown filename from filter", () => {
  const filename = suggestedMarkdownFilename({
    filter: "待复盘",
    now: new Date("2026-04-29T12:34:00.000Z"),
  });

  assert.match(filename, /^guanyuan-history-/);
  assert.match(filename, /\.md$/);
});
