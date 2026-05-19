import assert from "node:assert/strict";
import test from "node:test";
import { buildClarifyPromptPackage } from "../src/lib/clarify-prompt.js";
import { buildPromptPackage } from "../src/lib/prompt-builder.js";
import { createMockClarifyOutput, createMockModelOutput } from "../src/lib/mock-interpret-api.js";

test("creates contract-compatible mock model output", () => {
  const promptPackage = buildPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
    retrievedSources: [{ title: "资料A", body: "资料片段", chunkId: "a#1", category: "liuyao", score: 10 }],
  });
  const output = createMockModelOutput(promptPackage);

  assert.ok(output.plain_conclusion);
  assert.match(output.meaning_for_you, /换工作/);
  assert.match(output.hexagram_summary, /乾为天/);
  assert.ok(output.divination_process);
  assert.match(output.divination_process.paigua_overview, /本卦/);
  assert.match(output.divination_process.paigua_overview, /月建|旬空|日/);
  assert.match(output.divination_process.yongshen_focus, /用神|落在/);
  assert.match(output.divination_process.judgment_path, /元神|忌神|仇神/);
  assert.equal(output.source_basis[0].source_id, "a#1");
  assert.equal(output.action_experiment.risk_level, "low");
  assert.ok(Array.isArray(output.coaching_questions));
  assert.equal(output.coaching_questions[0].title, "先看事实");
  assert.match(output.coaching_questions[0].question, /最需要补齐的一个事实/);
});

test("creates contract-compatible mock clarify output", () => {
  const promptPackage = buildClarifyPromptPackage({
    question: "我最近适不适合换工作？",
    type: "事业",
  });
  const output = createMockClarifyOutput(promptPackage);

  assert.equal(output.status, "ready");
  assert.ok(Array.isArray(output.options));
  assert.match(output.message, /换工作/);
});
