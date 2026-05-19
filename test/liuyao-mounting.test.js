import assert from "node:assert/strict";
import test from "node:test";
import { buildLiuyaoMounting } from "../src/lib/liuyao-mounting.js";

test("builds liuyao mounting summary for handbook-aligned example", () => {
  const mounting = buildLiuyaoMounting({
    question: "去哪个城市发展更好？",
    type: "事业",
    lines: [6, 8, 8, 9, 8, 7],
    createdAt: "2026-04-26T10:45:00+08:00",
  });

  assert.equal(mounting.dayPillar, "庚寅");
  assert.equal(mounting.monthBuild, "辰土");
  assert.deepEqual(mounting.xunkong, ["午", "未"]);
  assert.equal(mounting.primary.name, "火地晋");
  assert.equal(mounting.primary.palace, "乾");
  assert.equal(mounting.primary.position, "游魂");
  assert.equal(mounting.primary.rows[3].isShi, true);
  assert.equal(mounting.primary.rows[0].isYing, true);
  assert.equal(mounting.preferredYongshen, "应爻");
  assert.equal(mounting.yongshenSelection.chosenIndex, 0);
  assert.equal(mounting.primary.rows[0].roleTag, "用神");
  assert.equal(mounting.primary.rows[2].roleTag, "忌神");
  assert.equal(mounting.primary.rows[0].isXunkong, true);
  assert.equal(mounting.primary.rows[2].monthState, "受制");
});

test("annotates month break, hidden movement, and transform signals", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [7, 7, 7, 7, 7, 9],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const topRow = mounting.primary.rows[5];
  assert.equal(topRow.moving, true);
  assert.ok(["回头生", "回头克", "比和", "化泄", "化制", ""].includes(topRow.transformEffect));
  assert.ok(["进神", "退神", ""].includes(topRow.advanceRetreat));

  const dayClashedStatic = mounting.primary.rows.find((row) => !row.moving && row.dayClash);
  if (dayClashedStatic) {
    assert.equal(typeof dayClashedStatic.hiddenMoving, "boolean");
    assert.equal(typeof dayClashedStatic.dayBroken, "boolean");
  }

  const monthBrokenRow = mounting.primary.rows.find((row) => row.monthBroken);
  if (monthBrokenRow) {
    assert.equal(monthBrokenRow.monthBroken, true);
  }
});

test("falls back to hidden yongshen and distinguishes duplicate visible yongshen", () => {
  const hiddenMounting = buildLiuyaoMounting({
    question: "工作能成吗？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });
  assert.equal(hiddenMounting.preferredYongshen, "官鬼爻");
  assert.equal(hiddenMounting.yongshenSelection.chosenSource, "伏神");
  assert.equal(hiddenMounting.yongshenSelection.appearingCount, 0);
  assert.match(hiddenMounting.yongshenSelection.chosenLabel, /伏神三爻官鬼亥水/);
  assert.equal(hiddenMounting.primary.rows[2].hiddenSpirit?.sixKin, "官鬼");
  assert.equal(hiddenMounting.primary.rows[2].hiddenSpiritRelation, "飞来克伏");

  const duplicateMounting = buildLiuyaoMounting({
    question: "这次项目合作能成吗？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });
  assert.equal(duplicateMounting.preferredYongshen, "官鬼爻");
  assert.equal(duplicateMounting.yongshenSelection.chosenSource, "显神");
  assert.equal(duplicateMounting.yongshenSelection.appearingCount, 2);
  assert.equal(duplicateMounting.yongshenSelection.chosenIndex, 1);
  assert.match(duplicateMounting.yongshenSelection.selectionReason, /两现以上/);
});
