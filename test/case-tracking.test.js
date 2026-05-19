import assert from "node:assert/strict";
import test from "node:test";
import { deriveCaseStatus, ensureCaseTracking, formatReviewDueText } from "../src/lib/case-tracking.js";

test("ensures review due time for tracked cases", () => {
  const record = ensureCaseTracking({
    question: "我想看清换工作的时机",
    action: "约人聊 30 分钟",
    criteria: "记录三个事实",
    createdAt: "2026-04-27T00:00:00.000Z",
  }, new Date("2026-04-28T00:00:00.000Z"));

  assert.equal(record.status, "行动进行中");
  assert.equal(record.reviewDueAt, "2026-04-30T00:00:00.000Z");
});

test("marks overdue cases as pending review", () => {
  const status = deriveCaseStatus(
    {
      action: "做验证",
      criteria: "记录结果",
      reviewDueAt: "2026-04-28T00:00:00.000Z",
    },
    new Date("2026-04-30T00:00:00.000Z")
  );

  assert.equal(status, "待复盘");
});

test("formats review due hint text", () => {
  const text = formatReviewDueText(
    {
      status: "行动进行中",
      reviewDueAt: "2026-04-30T12:00:00.000Z",
    },
    new Date("2026-04-29T12:00:00.000Z")
  );

  assert.match(text, /建议在/);
});
