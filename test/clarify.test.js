import assert from "node:assert/strict";
import test from "node:test";
import { buildClarification, inferClarifyContext, isVagueQuestion } from "../src/lib/clarify.js";

test("detects vague questions", () => {
  assert.equal(isVagueQuestion("事业"), true);
  assert.equal(isVagueQuestion("问感情"), true);
  assert.equal(isVagueQuestion("我最近适不适合换工作？"), false);
});

test("builds empty question guidance", () => {
  const result = buildClarification("", "事业");
  assert.equal(result.status, "empty");
  assert.equal(result.options.length, 2);
  assert.match(result.message, /先写下/);
});

test("builds domain clarification options for vague questions", () => {
  const result = buildClarification("事业", "事业");
  assert.equal(result.status, "needs-clarification");
  assert.equal(result.options.length, 3);
  assert.match(result.options[0], /职业/);
});

test("marks specific questions as ready", () => {
  const result = buildClarification("我最近适不适合换工作？", "事业");
  assert.equal(result.status, "ready");
  assert.equal(result.options.length, 2);
  assert.match(result.message, /换工作/);
  assert.match(result.options[0], /换工作/);
});

test("reframes high risk questions", () => {
  const result = buildClarification("我该不该借钱加杠杆买股票？", "财务", { highRisk: true });
  assert.equal(result.status, "risk");
  assert.equal(result.options.length, 3);
  assert.match(result.message, /高现实风险/);
  assert.match(result.options[0], /这个财务选择/);
});

test("infers question-specific context from keywords", () => {
  const context = inferClarifyContext("我最近适不适合换工作？", "其他");
  assert.equal(context.label, "换工作");
  assert.match(context.vagueOptions[0], /换工作/);
});
