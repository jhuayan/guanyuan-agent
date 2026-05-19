import { HEXAGRAMS_BY_NAME, KING_WEN, TRIGRAMS } from "../data/hexagrams.js";

export function coinLine(random = Math.random) {
  const heads = [0, 0, 0].reduce((sum) => sum + (random() > 0.5 ? 1 : 0), 0);
  if (heads === 3) return 9;
  if (heads === 2) return 8;
  if (heads === 1) return 7;
  return 6;
}

export function castLines(random = Math.random) {
  return Array.from({ length: 6 }, () => coinLine(random));
}

export function lineToYang(value) {
  return value === 7 || value === 9;
}

export function changedLine(value) {
  if (value === 9) return 8;
  if (value === 6) return 7;
  return value;
}

export function changeLines(lines) {
  validateLines(lines);
  return lines.map(changedLine);
}

export function trigramKey(lines) {
  return lines.map((value) => (lineToYang(value) ? "1" : "0")).join("");
}

export function trigramIndex(bits) {
  const index = TRIGRAMS.findIndex((item) => item.key === bits);
  if (index < 0) {
    throw new Error(`Unknown trigram bits: ${bits}`);
  }
  return index;
}

export function hexagramName(lines) {
  validateLines(lines);
  const lower = trigramKey(lines.slice(0, 3));
  const upper = trigramKey(lines.slice(3, 6));
  return KING_WEN[trigramIndex(upper)][trigramIndex(lower)];
}

export function movingLineText(lines) {
  validateLines(lines);
  const names = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];
  const moving = lines
    .map((value, index) => ({ value, index }))
    .filter((item) => item.value === 6 || item.value === 9)
    .map((item) => `${item.value === 9 ? "九" : "六"}${names[item.index]}`);
  return moving.length ? moving.join("、") : "无动爻";
}

export function buildHexagram(lines) {
  validateLines(lines);
  const changedLines = changeLines(lines);
  const primary = hexagramName(lines);
  const changed = hexagramName(changedLines);
  return {
    lines,
    changedLines,
    primary,
    changed,
    primaryInfo: getHexagramInfo(primary),
    changedInfo: getHexagramInfo(changed),
    moving: movingLineText(lines),
  };
}

export function getHexagramInfo(name) {
  const info = HEXAGRAMS_BY_NAME[name];
  if (!info) {
    throw new Error(`Unknown hexagram name: ${name}`);
  }
  return info;
}

export function validateLines(lines) {
  if (!Array.isArray(lines) || lines.length !== 6) {
    throw new Error("Hexagram lines must be an array of six values.");
  }
  const valid = lines.every((value) => [6, 7, 8, 9].includes(value));
  if (!valid) {
    throw new Error("Each line must be one of 6, 7, 8, or 9.");
  }
}
