import assert from "node:assert/strict";
import test from "node:test";
import { HEXAGRAMS, HEXAGRAMS_BY_KEY, HEXAGRAMS_BY_NAME, HEXAGRAM_TEXTS, KING_WEN_SEQUENCE } from "../src/data/hexagrams.js";
import { buildHexagram } from "../src/lib/hexagram.js";

test("provides 64 unique hexagram records", () => {
  assert.equal(HEXAGRAMS.length, 64);
  assert.equal(new Set(HEXAGRAMS.map((item) => item.name)).size, 64);
  assert.equal(new Set(HEXAGRAMS.map((item) => item.key)).size, 64);
});

test("maps King Wen sequence numbers", () => {
  assert.equal(KING_WEN_SEQUENCE.length, 64);
  assert.equal(HEXAGRAMS_BY_NAME["乾为天"].number, 1);
  assert.equal(HEXAGRAMS_BY_NAME["坤为地"].number, 2);
  assert.equal(HEXAGRAMS_BY_NAME["火水未济"].number, 64);
});

test("can look up hexagrams by binary upper-lower key", () => {
  assert.equal(HEXAGRAMS_BY_KEY["111111"].name, "乾为天");
  assert.equal(HEXAGRAMS_BY_KEY["000000"].name, "坤为地");
});

test("buildHexagram attaches expandable info records", () => {
  const result = buildHexagram([7, 7, 7, 7, 7, 7]);
  assert.equal(result.primaryInfo.number, 1);
  assert.equal(result.primaryInfo.upper.name, "乾");
  assert.equal(result.primaryInfo.lower.name, "乾");
});

test("ships initial classical text dataset", () => {
  assert.equal(HEXAGRAM_TEXTS["乾为天"].judgment, "元亨利贞。");
  assert.match(HEXAGRAMS_BY_NAME["乾为天"].lineTexts[2], /终日乾乾/);
  assert.match(HEXAGRAMS_BY_NAME["风雷益"].image, /见善则迁/);
});
