import assert from "node:assert/strict";
import test from "node:test";
import { buildHexagram, castLines, changedLine, hexagramName, movingLineText } from "../src/lib/hexagram.js";

test("casts six valid lines", () => {
  const lines = castLines(() => 0.9);
  assert.deepEqual(lines, [9, 9, 9, 9, 9, 9]);
});

test("changes old yang and old yin only", () => {
  assert.equal(changedLine(9), 8);
  assert.equal(changedLine(6), 7);
  assert.equal(changedLine(7), 7);
  assert.equal(changedLine(8), 8);
});

test("calculates known hexagram names", () => {
  assert.equal(hexagramName([7, 7, 7, 7, 7, 7]), "乾为天");
  assert.equal(hexagramName([8, 8, 8, 8, 8, 8]), "坤为地");
  assert.equal(hexagramName([7, 8, 8, 8, 7, 8]), "水雷屯");
});

test("formats moving lines from bottom to top", () => {
  assert.equal(movingLineText([6, 7, 9, 8, 7, 6]), "六初爻、九三爻、六上爻");
  assert.equal(movingLineText([7, 7, 8, 8, 7, 8]), "无动爻");
});

test("builds primary and changed hexagrams", () => {
  const result = buildHexagram([9, 7, 7, 7, 7, 7]);
  assert.equal(result.primary, "乾为天");
  assert.equal(result.changed, "天风姤");
  assert.deepEqual(result.changedLines, [8, 7, 7, 7, 7, 7]);
});
