import { buildHexagram, lineToYang } from "./hexagram.js";
import { buildHandbookGuidance } from "./liuyao-handbook.js";

const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCH_ELEMENTS = {
  子: "水",
  丑: "土",
  寅: "木",
  卯: "木",
  辰: "土",
  巳: "火",
  午: "火",
  未: "土",
  申: "金",
  酉: "金",
  戌: "土",
  亥: "水",
};
const PALACE_ELEMENTS = {
  乾: "金",
  兑: "金",
  离: "火",
  震: "木",
  巽: "木",
  坎: "水",
  艮: "土",
  坤: "土",
};
const TRIGRAM_NAJIA = {
  乾: { lower: ["子", "寅", "辰"], upper: ["戌", "申", "午"] },
  兑: { lower: ["巳", "卯", "丑"], upper: ["亥", "酉", "未"] },
  离: { lower: ["卯", "丑", "亥"], upper: ["酉", "未", "巳"] },
  震: { lower: ["子", "寅", "辰"], upper: ["戌", "申", "午"] },
  巽: { lower: ["丑", "亥", "酉"], upper: ["未", "巳", "卯"] },
  坎: { lower: ["寅", "辰", "午"], upper: ["申", "戌", "子"] },
  艮: { lower: ["辰", "午", "戌"], upper: ["戌", "子", "寅"] },
  坤: { lower: ["未", "巳", "卯"], upper: ["丑", "亥", "酉"] },
};
const SIX_SPIRIT_START = {
  甲: "青龙",
  乙: "青龙",
  丙: "朱雀",
  丁: "朱雀",
  戊: "勾陈",
  己: "腾蛇",
  庚: "白虎",
  辛: "白虎",
  壬: "玄武",
  癸: "玄武",
};
const SIX_SPIRITS = ["青龙", "朱雀", "勾陈", "腾蛇", "白虎", "玄武"];
const PALACE_POSITION_META = {
  "八纯": { label: "八纯", shi: 5, ying: 2 },
  "一世": { label: "一世", shi: 0, ying: 3 },
  "二世": { label: "二世", shi: 1, ying: 4 },
  "三世": { label: "三世", shi: 2, ying: 5 },
  "四世": { label: "四世", shi: 3, ying: 0 },
  "五世": { label: "五世", shi: 4, ying: 1 },
  "游魂": { label: "游魂", shi: 3, ying: 0 },
  "归魂": { label: "归魂", shi: 2, ying: 5 },
};
const LINE_LABELS = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];
const PALACE_LOOKUP = buildPalaceLookup();
const MONTH_BUILD_BOUNDARIES = [
  { month: 1, day: 6, branch: "丑" },
  { month: 2, day: 4, branch: "寅" },
  { month: 3, day: 6, branch: "卯" },
  { month: 4, day: 5, branch: "辰" },
  { month: 5, day: 5, branch: "巳" },
  { month: 6, day: 6, branch: "午" },
  { month: 7, day: 7, branch: "未" },
  { month: 8, day: 8, branch: "申" },
  { month: 9, day: 8, branch: "酉" },
  { month: 10, day: 8, branch: "戌" },
  { month: 11, day: 7, branch: "亥" },
  { month: 12, day: 7, branch: "子" },
];
const BRANCH_COMBINATION = {
  子: "丑",
  丑: "子",
  寅: "亥",
  亥: "寅",
  卯: "戌",
  戌: "卯",
  辰: "酉",
  酉: "辰",
  巳: "申",
  申: "巳",
  午: "未",
  未: "午",
};

export function buildLiuyaoMounting({ question = "", type = "", lines = [], createdAt = "" } = {}) {
  const hexagram = buildHexagram(lines);
  const primaryPalace = getPalaceInfo(hexagram.primary);
  const changedPalace = getPalaceInfo(hexagram.changed);
  const dayPillar = resolveDayPillar(createdAt);
  const monthBuild = resolveMonthBuild(createdAt);
  const xunkong = dayPillar ? computeXunkong(dayPillar) : [];
  const preferredYongshen = buildHandbookGuidance({ question, type, lines }).preferred_yongshen;
  let primaryRows = buildMountedRows({
    trigramLower: hexagram.primaryInfo.lower.name,
    trigramUpper: hexagram.primaryInfo.upper.name,
    palaceElement: primaryPalace.element,
    dayStem: dayPillar?.stem || "",
    dayBranch: dayPillar?.branch || "",
    monthBranch: monthBuild.branch || "",
    xunkong,
    shiIndex: primaryPalace.shiIndex,
    yingIndex: primaryPalace.yingIndex,
    lines,
  });
  const yongshenSelection = resolveYongshenSelection(
    primaryRows,
    preferredYongshen,
    primaryPalace.name,
    primaryPalace.element,
    dayPillar?.stem || "",
    dayPillar?.branch || "",
    monthBuild.branch || "",
    xunkong,
    primaryPalace.shiIndex,
    primaryPalace.yingIndex
  );
  primaryRows = decorateRoleSignals(primaryRows, yongshenSelection);
  let changedRows = buildMountedRows({
    trigramLower: hexagram.changedInfo.lower.name,
    trigramUpper: hexagram.changedInfo.upper.name,
    palaceElement: primaryPalace.element,
    dayStem: dayPillar?.stem || "",
    dayBranch: dayPillar?.branch || "",
    monthBranch: monthBuild.branch || "",
    xunkong,
    shiIndex: changedPalace.shiIndex,
    yingIndex: changedPalace.yingIndex,
    lines: hexagram.changedLines,
  });
  changedRows = decorateRoleSignals(changedRows, yongshenSelection, { markYongshenOnly: false });
  primaryRows = annotateChangingSignals(primaryRows, changedRows, monthBuild.branch, dayPillar?.branch || "");
  changedRows = annotateChangingSignals(changedRows, primaryRows, monthBuild.branch, dayPillar?.branch || "", { changedPerspective: true });

  return {
    createdAt: createdAt || "",
    dayPillar: dayPillar ? `${dayPillar.stem}${dayPillar.branch}` : "",
    monthBuild: monthBuild.branch ? `${monthBuild.branch}${monthBuild.element}` : "",
    xunkong,
    preferredYongshen,
    yongshenSelection,
    primary: {
      name: hexagram.primary,
      palace: primaryPalace.name,
      palaceElement: primaryPalace.element,
      position: primaryPalace.position,
      rows: primaryRows,
    },
    changed: {
      name: hexagram.changed,
      palace: changedPalace.name,
      palaceElement: changedPalace.element,
      position: changedPalace.position,
      rows: changedRows,
    },
    summary: `本卦 ${hexagram.primary} 属${primaryPalace.name}宫${primaryPalace.element}，为${primaryPalace.position}；变卦 ${hexagram.changed} 属${changedPalace.name}宫${changedPalace.element}，为${changedPalace.position}。${monthBuild.branch ? ` 月建为${monthBuild.branch}${monthBuild.element}。` : ""}`,
  };
}

function buildMountedRows({ trigramLower, trigramUpper, palaceElement, dayStem, dayBranch, monthBranch, xunkong, shiIndex, yingIndex, lines }) {
  const lower = TRIGRAM_NAJIA[trigramLower]?.lower || ["", "", ""];
  const upper = TRIGRAM_NAJIA[trigramUpper]?.upper || ["", "", ""];
  const branches = [...lower, ...upper];
  const startSpirit = SIX_SPIRIT_START[dayStem] || "青龙";
  const startIndex = SIX_SPIRITS.indexOf(startSpirit);

  return lines.map((line, index) => {
    const branch = branches[index] || "";
    const branchElement = BRANCH_ELEMENTS[branch] || "";
    const sixKin = branch ? relationToSixKin(palaceElement, branchElement) : "";
    return {
      index,
      label: LINE_LABELS[index],
      lineValue: line,
      lineSymbol: lineToYang(line) ? "阳" : "阴",
      moving: line === 6 || line === 9,
      branch,
      branchElement,
      sixKin,
      sixSpirit: SIX_SPIRITS[(startIndex + index) % SIX_SPIRITS.length],
      isShi: index === shiIndex,
      isYing: index === yingIndex,
      monthState: monthBranch ? relationSignal(monthBranch, branch) : "",
      dayState: dayBranch ? relationSignal(dayBranch, branch) : "",
      isXunkong: xunkong.includes(branch),
      monthBroken: monthBranch ? isBranchOpposing(monthBranch, branch) : false,
      dayClash: dayBranch ? isBranchOpposing(dayBranch, branch) : false,
      hiddenSpirit: null,
      hiddenSpiritRelation: "",
    };
  });
}

function relationSignal(referenceBranch, targetBranch) {
  const from = BRANCH_ELEMENTS[referenceBranch];
  const to = BRANCH_ELEMENTS[targetBranch];
  if (!from || !to) return "";
  if (from === to) return "比和";
  if (generates(from, to)) return "生";
  if (controls(from, to)) return "克";
  if (generates(to, from)) return "泄";
  if (controls(to, from)) return "受制";
  return "";
}

function relationToSixKin(selfElement, targetElement) {
  if (!selfElement || !targetElement) return "";
  if (selfElement === targetElement) return "兄弟";
  if (generates(targetElement, selfElement)) return "父母";
  if (generates(selfElement, targetElement)) return "子孙";
  if (controls(targetElement, selfElement)) return "官鬼";
  if (controls(selfElement, targetElement)) return "妻财";
  return "";
}

function generates(from, to) {
  return (
    (from === "木" && to === "火") ||
    (from === "火" && to === "土") ||
    (from === "土" && to === "金") ||
    (from === "金" && to === "水") ||
    (from === "水" && to === "木")
  );
}

function controls(from, to) {
  return (
    (from === "木" && to === "土") ||
    (from === "土" && to === "水") ||
    (from === "水" && to === "火") ||
    (from === "火" && to === "金") ||
    (from === "金" && to === "木")
  );
}

function generatorOf(element) {
  return ["木", "火", "土", "金", "水"].find((item) => generates(item, element)) || "";
}

function controllerOf(element) {
  return ["木", "火", "土", "金", "水"].find((item) => controls(item, element)) || "";
}

function resolveYongshenSelection(rows, preferredYongshen, palaceName, palaceElement, dayStem, dayBranch, monthBranch, xunkong, shiIndex, yingIndex) {
  const normalized = String(preferredYongshen || "").replace(/爻/g, "");
  let candidates = [];
  if (normalized === "世") {
    candidates = rows.filter((row) => row.isShi);
  } else if (normalized === "应") {
    candidates = rows.filter((row) => row.isYing);
  } else {
    candidates = rows.filter((row) => row.sixKin === normalized);
  }
  const explicitCount = candidates.length;
  let hiddenCandidate = null;
  if (!candidates.length && normalized && !["世", "应"].includes(normalized)) {
    hiddenCandidate = resolveHiddenYongshen({
      rows,
      normalized,
      palaceName,
      palaceElement,
      dayStem,
      dayBranch,
      monthBranch,
      xunkong,
      shiIndex,
      yingIndex,
    });
  }
  if (!candidates.length && !hiddenCandidate) {
    candidates = rows.filter((row) => row.isShi);
  }
  const chosen = candidates
    .slice()
    .sort((left, right) => scoreCandidate(right, shiIndex, yingIndex) - scoreCandidate(left, shiIndex, yingIndex))[0];
  const chosenSource = hiddenCandidate ? "伏神" : "显神";
  const yongshenElement = hiddenCandidate?.branchElement || chosen?.branchElement || "";
  const yuanshenElement = generatorOf(yongshenElement);
  const jishenElement = controllerOf(yongshenElement);
  const choushenElement = generatorOf(jishenElement);
  const chosenIndex = hiddenCandidate ? -1 : chosen?.index ?? -1;
  const chosenLabel = hiddenCandidate
    ? `伏神${hiddenCandidate.label}${hiddenCandidate.sixKin}${hiddenCandidate.branch}${hiddenCandidate.branchElement}`
    : chosen
      ? `${chosen.label}${chosen.sixKin}${chosen.branch}${chosen.branchElement}`
      : "";

  return {
    preferred: preferredYongshen,
    normalizedPreferred: normalized,
    chosenIndex,
    chosenLabel,
    chosenSource,
    appearingCount: explicitCount,
    selectionReason: buildSelectionReason(normalized, explicitCount, hiddenCandidate, chosen),
    yongshenElement,
    yuanshenElement,
    jishenElement,
    choushenElement,
    hiddenCandidate,
  };
}

function scoreCandidate(row, shiIndex, yingIndex) {
  let score = 0;
  if (row.moving) score += 10;
  if (row.isShi || row.isYing) score += 6;
  if (row.isXunkong) score += 4;
  score -= Math.min(Math.abs(row.index - shiIndex), Math.abs(row.index - yingIndex));
  return score;
}

function decorateRoleSignals(rows, selection, options = {}) {
  const { markYongshenOnly = true } = options;
  return rows.map((row) => {
    let roleTag = "";
    if (row.index === selection.chosenIndex) {
      roleTag = "用神";
    } else if (!markYongshenOnly || row.branchElement) {
      if (row.branchElement === selection.yuanshenElement) roleTag = "元神";
      else if (row.branchElement === selection.jishenElement) roleTag = "忌神";
      else if (row.branchElement === selection.choushenElement) roleTag = "仇神";
    }
    const hiddenSpirit = selection.hiddenCandidate?.index === row.index
      ? {
          label: selection.hiddenCandidate.label,
          sixKin: selection.hiddenCandidate.sixKin,
          branch: selection.hiddenCandidate.branch,
          branchElement: selection.hiddenCandidate.branchElement,
          monthState: selection.hiddenCandidate.monthState,
          dayState: selection.hiddenCandidate.dayState,
          isXunkong: selection.hiddenCandidate.isXunkong,
          monthBroken: selection.hiddenCandidate.monthBroken,
          dayClash: selection.hiddenCandidate.dayClash,
          roleTag: selection.hiddenCandidate.roleTag || "",
        }
      : null;
    return {
      ...row,
      roleTag,
      hiddenSpirit,
      hiddenSpiritRelation: hiddenSpirit ? buildHiddenSpiritRelation(row, hiddenSpirit) : "",
    };
  });
}

function annotateChangingSignals(rows, counterpartRows, monthBranch, dayBranch, options = {}) {
  const { changedPerspective = false } = options;
  return rows.map((row, index) => {
    const counterpart = counterpartRows[index] || null;
    const baseStrength = row.monthState === "生" || row.monthState === "比和";
    const hiddenMoving = !changedPerspective && !row.moving && row.dayClash && baseStrength;
    const dayBroken = row.dayClash && (!baseStrength || row.monthBroken);
    const transformEffect = counterpart ? detectTransformEffect(row, counterpart) : "";
    const advanceRetreat = counterpart ? detectAdvanceRetreat(row, counterpart) : "";

    return {
      ...row,
      hiddenMoving,
      dayBroken,
      transformEffect,
      advanceRetreat,
      monthBroken: row.monthBroken || false,
      dayClash: row.dayClash || false,
      monthBranch: monthBranch || "",
      dayBranch: dayBranch || "",
    };
  });
}

function buildPalaceLookup() {
  const rows = {
    乾: ["乾为天", "天风姤", "天山遯", "天地否", "风地观", "山地剥", "火地晋", "火天大有"],
    坎: ["坎为水", "水泽节", "水雷屯", "水火既济", "泽火革", "雷火丰", "地火明夷", "地水师"],
    艮: ["艮为山", "山火贲", "山天大畜", "山泽损", "火泽睽", "天泽履", "风泽中孚", "风山渐"],
    震: ["震为雷", "雷地豫", "雷水解", "雷风恒", "地风升", "水风井", "泽风大过", "泽雷随"],
    巽: ["巽为风", "风天小畜", "风火家人", "风雷益", "天雷无妄", "火雷噬嗑", "山雷颐", "山风蛊"],
    离: ["离为火", "火山旅", "火风鼎", "火水未济", "山水蒙", "风水涣", "天水讼", "天火同人"],
    坤: ["坤为地", "地雷复", "地泽临", "地天泰", "雷天大壮", "泽天夬", "水天需", "水地比"],
    兑: ["兑为泽", "泽水困", "泽地萃", "泽山咸", "水山蹇", "地山谦", "雷山小过", "雷泽归妹"],
  };
  const positions = ["八纯", "一世", "二世", "三世", "四世", "五世", "游魂", "归魂"];
  const lookup = {};
  Object.entries(rows).forEach(([palace, names]) => {
    names.forEach((name, index) => {
      const meta = PALACE_POSITION_META[positions[index]];
      lookup[name] = {
        name: palace,
        element: PALACE_ELEMENTS[palace],
        position: meta.label,
        shiIndex: meta.shi,
        yingIndex: meta.ying,
      };
    });
  });
  return lookup;
}

function resolveHiddenYongshen({ rows, normalized, palaceName, palaceElement, dayStem, dayBranch, monthBranch, xunkong, shiIndex, yingIndex }) {
  const baseLines = buildPurePalaceLines(palaceName);
  if (!baseLines.length) return null;
  const baseRows = buildMountedRows({
    trigramLower: palaceName,
    trigramUpper: palaceName,
    palaceElement,
    dayStem,
    dayBranch,
    monthBranch,
    xunkong,
    shiIndex,
    yingIndex,
    lines: baseLines,
  });
  const matches = baseRows
    .filter((row) => row.sixKin === normalized)
    .map((row) => ({
      ...row,
      flyingSpirit: rows[row.index] || null,
    }))
    .filter((row) => row.flyingSpirit && row.flyingSpirit.sixKin !== normalized);
  if (!matches.length) return null;
  return matches
    .slice()
    .sort((left, right) => scoreCandidate(right, shiIndex, yingIndex) - scoreCandidate(left, shiIndex, yingIndex))[0];
}

function buildPurePalaceLines(palaceName) {
  const trigram = buildPureTrigramLines(palaceName);
  return trigram.length ? [...trigram, ...trigram] : [];
}

function buildPureTrigramLines(palaceName) {
  const target = {
    乾: "111",
    兑: "110",
    离: "101",
    震: "100",
    巽: "011",
    坎: "010",
    艮: "001",
    坤: "000",
  }[palaceName];
  if (!target) return [];
  return target.split("").map((bit) => (bit === "1" ? 7 : 8));
}

function buildSelectionReason(normalized, explicitCount, hiddenCandidate, chosen) {
  if (hiddenCandidate) {
    return `卦中${normalized}不现，改按本宫首卦取伏神，落在${hiddenCandidate.label}${hiddenCandidate.sixKin}${hiddenCandidate.branch}${hiddenCandidate.branchElement}。`;
  }
  if (explicitCount >= 2 && chosen) {
    return `卦中${normalized}两现以上，优先取${chosen.label}${chosen.sixKin}${chosen.branch}${chosen.branchElement}，因为它更接近世应或更能发用。`;
  }
  if (chosen) {
    return `${normalized}在卦中有显神，先取${chosen.label}${chosen.sixKin}${chosen.branch}${chosen.branchElement}。`;
  }
  return "卦中显神不稳，先暂借世爻落位。";
}

function buildHiddenSpiritRelation(flyingRow, hiddenSpirit) {
  const flying = flyingRow?.branchElement || "";
  const hidden = hiddenSpirit?.branchElement || "";
  if (!flying || !hidden) return "伏神";
  if (generates(flying, hidden)) return "飞来生伏";
  if (controls(flying, hidden)) return "飞来克伏";
  if (flying === hidden) return "伏飞比和";
  if (generates(hidden, flying)) return "伏去生飞";
  if (controls(hidden, flying)) return "伏去克飞";
  return "伏神";
}

function getPalaceInfo(hexagramName) {
  return PALACE_LOOKUP[hexagramName] || {
    name: "",
    element: "",
    position: "",
    shiIndex: 5,
    yingIndex: 2,
  };
}

function detectTransformEffect(primaryRow, changedRow) {
  if (!primaryRow?.moving) return "";
  const from = primaryRow.branchElement;
  const to = changedRow?.branchElement;
  if (!from || !to) return "";
  if (generates(to, from)) return "回头生";
  if (controls(to, from)) return "回头克";
  if (from === to) return "比和";
  if (generates(from, to)) return "化泄";
  if (controls(from, to)) return "化制";
  return "";
}

function detectAdvanceRetreat(primaryRow, changedRow) {
  if (!primaryRow?.moving) return "";
  const key = `${primaryRow.branch}->${changedRow?.branch || ""}`;
  if (ADVANCE_BRANCHES.has(key)) return "进神";
  if (RETREAT_BRANCHES.has(key)) return "退神";
  return "";
}

function isBranchOpposing(left, right) {
  if (!left || !right) return false;
  return OPPOSING_BRANCH[left] === right;
}

export function branchPairRelation(left, right) {
  if (!left || !right) return "";
  if (left === right) return "比和";
  if (BRANCH_COMBINATION[left] === right) return "六合";
  if (OPPOSING_BRANCH[left] === right) return "六冲";
  return "";
}

function resolveDayPillar(createdAt) {
  const date = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const jdn = julianDayNumber(year, month, day);
  const stemIndex = positiveMod(jdn + 9, 10);
  const branchIndex = positiveMod(jdn + 9, 12);
  return {
    stem: STEMS[stemIndex],
    branch: BRANCHES[branchIndex],
    stemIndex,
    branchIndex,
  };
}

function resolveMonthBuild(createdAt) {
  const date = createdAt ? new Date(createdAt) : new Date();
  if (Number.isNaN(date.getTime())) return { branch: "", element: "" };
  const month = date.getMonth() + 1;
  const day = date.getDate();
  let selected = MONTH_BUILD_BOUNDARIES[0];
  for (const item of MONTH_BUILD_BOUNDARIES) {
    if (month > item.month || (month === item.month && day >= item.day)) {
      selected = item;
    }
  }
  if (month === 1 && day < 6) {
    selected = { month: 12, day: 7, branch: "子" };
  }
  return {
    branch: selected.branch,
    element: BRANCH_ELEMENTS[selected.branch] || "",
  };
}

function computeXunkong(dayPillar) {
  const startBranchIndex = positiveMod(dayPillar.branchIndex - dayPillar.stemIndex, 12);
  return [
    BRANCHES[positiveMod(startBranchIndex + 10, 12)],
    BRANCHES[positiveMod(startBranchIndex + 11, 12)],
  ];
}

function julianDayNumber(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

function positiveMod(value, base) {
  return ((value % base) + base) % base;
}

const OPPOSING_BRANCH = {
  子: "午",
  午: "子",
  丑: "未",
  未: "丑",
  寅: "申",
  申: "寅",
  卯: "酉",
  酉: "卯",
  辰: "戌",
  戌: "辰",
  巳: "亥",
  亥: "巳",
};

const ADVANCE_BRANCHES = new Set([
  "寅->卯",
  "亥->子",
  "巳->午",
  "申->酉",
  "丑->辰",
  "辰->未",
  "未->戌",
]);

const RETREAT_BRANCHES = new Set([
  "卯->寅",
  "子->亥",
  "午->巳",
  "酉->申",
  "辰->丑",
  "未->辰",
  "戌->未",
]);
