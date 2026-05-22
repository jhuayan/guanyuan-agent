import assert from "node:assert/strict";
import test from "node:test";
import { buildLiuyaoMounting } from "../src/lib/liuyao-mounting.js";
import { buildStructuredJudgment } from "../src/lib/liuyao-judgment.js";

test("builds structured judgment from mounted liuyao data", () => {
  const mounting = buildLiuyaoMounting({
    question: "去哪个城市发展更好？",
    type: "事业",
    lines: [6, 8, 8, 9, 8, 7],
    createdAt: "2026-04-26T10:45:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "去哪个城市发展更好？",
    type: "事业",
  });

  assert.equal(judgment.yongshen.preferred, "应爻");
  assert.match(judgment.yongshen.summary, /应爻|初爻父母未土/);
  assert.equal(judgment.shiYing.relation, "应生世");
  assert.match(judgment.movingLines.summary, /初爻父母未土|四爻兄弟酉金/);
  assert.ok(Array.isArray(judgment.supports));
  assert.ok(Array.isArray(judgment.constraints));
  assert.ok(judgment.supports.length || judgment.constraints.length);
  assert.ok(judgment.pairSignals);
  assert.ok(judgment.caseSignals);
  assert.ok(Array.isArray(judgment.caseSignals.entries));
  assert.match(judgment.caseSignals.summary, /类似卦例|经验/);
  assert.ok(judgment.caseRuleSignals);
  assert.ok(Array.isArray(judgment.caseRuleSignals.entries));
  assert.match(judgment.tendency.level, /偏有利|偏受阻|拉扯中/);
});

test("builds structured judgment for hidden yongshen cases", () => {
  const mounting = buildLiuyaoMounting({
    question: "工作能成吗？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "工作能成吗？",
    type: "事业",
  });

  assert.equal(mounting.yongshenSelection.chosenSource, "伏神");
  assert.match(judgment.yongshen.summary, /卦中官鬼爻不现|卦中官鬼不现|伏神/);
  assert.ok(judgment.constraints.some((item) => /伏神|飞神/.test(item)));
  assert.match(judgment.constraints.join(" "), /飞来克伏|飞神/);
  assert.match(judgment.caseRuleSignals.constraints.join(" "), /用神不现|伏神与飞神|被遮住/);
});

test("prioritizes case-rule signals in judgment ordering and tendency summary", () => {
  const mounting = buildLiuyaoMounting({
    question: "这场纠纷我能不能占上风？",
    type: "官非诉讼",
    lines: [8, 7, 8, 7, 8, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这场纠纷我能不能占上风？",
    type: "官非诉讼",
  });

  assert.match(judgment.constraints[0] || "", /案例规则提示|证据链|责任落点/);
  assert.match(judgment.tendency.summary, /类似卦例反复提醒|证据链|责任落点/);
});

test("uses foundational case-rule signals for timing and strength anchors", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    lines: [7, 8, 8, 7, 7, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
  });

  assert.match(judgment.caseRuleSignals.summary, /出空|出月|月份|独发动/);
  assert.match(judgment.caseRuleSignals.constraints.join(" "), /先看出空|出月|冲开飞神|最终落地月/);
});

test("promotes example-derived key-line and back-clash lessons into structured judgment", () => {
  const mounting = buildLiuyaoMounting({
    question: "这卦几层信号打架时该先看哪一层？",
    type: "其他",
    lines: [6, 6, 6, 6, 6, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这卦几层信号打架时该先看哪一层？",
    type: "其他",
  });

  assert.match(judgment.caseRuleSignals.supports.join(" "), /多动爻里先看|关键线/);
  assert.match(judgment.caseRuleSignals.constraints.join(" "), /动中带回头克|先松后紧/);
  assert.match(judgment.supports.join(" "), /多动爻里先看|关键线/);
  assert.match(judgment.constraints.join(" "), /动中带回头克|先松后紧/);
  assert.match(judgment.tendency.summary, /关键线|类似卦例反复提醒/);
});

test("uses key timing line when many moving lines compete", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    lines: [9, 8, 9, 7, 8, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个项目大概什么时候能落地？",
    type: "事业",
  });

  assert.match(judgment.caseRuleSignals.supports.join(" "), /应期遇多动爻时，先看|关键动线/);
  assert.match(judgment.caseRuleSignals.supports.join(" "), /过程波动|不先定最终时点/);
});

test("treats one moving line as dominant and others as background for non-timing questions", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [9, 8, 9, 7, 7, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个项目能不能成？",
    type: "事业",
  });

  assert.match(judgment.movingLines.summary, /主导动线/);
  assert.match(judgment.movingLines.summary, /背景波动/);
  assert.match(judgment.movingLines.summary, /上爻官鬼未土/);
});

test("keeps unlock priority ahead of key timing line when many moving lines coexist", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个项目大概什么时候能落地？",
    type: "事业",
  });

  assert.match(judgment.caseRuleSignals.supports.join(" "), /关键动线/);
  assert.match(judgment.caseRuleSignals.summary, /先看出空|再把二爻官鬼巳火这条关键动线点出的时点当成真正落地月/);
});

test("marks dominant moving line recoil as a real caution for non-timing questions", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [7, 8, 9, 7, 8, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个项目能不能成？",
    type: "事业",
  });

  assert.equal(judgment.movingLines.dominantLabel, "三爻兄弟亥水");
  assert.deepEqual(judgment.movingLines.backgroundLabels, ["上爻妻财午火"]);
  assert.equal(judgment.movingLines.dominantSignal, "回头克");
  assert.equal(judgment.movingLines.dominantTarget, "other");
  assert.match(judgment.movingLines.summary, /主导线动中带回头克/);
});

test("marks when dominant moving line directly touches yongshen", () => {
  const mounting = buildLiuyaoMounting({
    question: "今年落户能成吗？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "今年落户能成吗？",
    type: "审批",
  });

  assert.equal(judgment.movingLines.dominantLabel, "上爻父母未土");
  assert.equal(judgment.movingLines.dominantTarget, "yongshen");
  assert.match(judgment.movingLines.summary, /直接碰到用神/);
});

test("promotes stage progression into structured judgment for settlement-heavy questions", () => {
  const mounting = buildLiuyaoMounting({
    question: "今年落户能成吗？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "今年落户能成吗？",
    type: "审批",
  });

  assert.equal(judgment.stageProgression.domain, "approval");
  assert.match(judgment.stageProgression.formalStage, /正式审核|受理编号|文书流程/);
  assert.match(judgment.stageProgression.finalStage, /最后批复/);
  assert.match(judgment.stageProgression.summary, /阶段判断/);
  assert.ok(
    judgment.stageProgression.currentState === "尚停在口头或阶段推进前"
    || judgment.stageProgression.currentState === "已见节点前信号，但未进正式节点"
    || judgment.stageProgression.currentState === "已进正式节点，待最终落地"
    || judgment.stageProgression.currentState === "节点与落地仍在拉扯"
  );
});

test("promotes timing progression into structured judgment for timing-heavy questions", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    lines: [7, 8, 8, 7, 7, 6],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
  });

  assert.equal(judgment.timingProgression.domain, "approval");
  assert.match(judgment.timingProgression.formalStage, /正式审核|受理编号|文书流程/);
  assert.match(judgment.timingProgression.finalStage, /最后批复/);
  assert.equal(Array.isArray(judgment.timingProgression.hardSignals), true);
  assert.equal(Array.isArray(judgment.timingProgression.unlockOrder), true);
  assert.match(judgment.timingProgression.summary, /应期判断/);
  assert.match(
    judgment.timingProgression.pointMonthState,
    /点月更像节点后继续坐实时点|点月更像先起波动、后面反复|点月可作主时点参考|暂无独立点月主线/
  );
});

test("builds conflict priority ladder for signal-heavy questions", () => {
  const mounting = buildLiuyaoMounting({
    question: "这个项目现在到底先看结果、先看过程，还是先看哪条线主导？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    createdAt: "2026-05-02T10:00:00+08:00",
  });

  const judgment = buildStructuredJudgment({
    mounting,
    question: "这个项目现在到底先看结果、先看过程，还是先看哪条线主导？",
    type: "事业",
  });

  assert.equal(judgment.conflictPriority.domain, "project");
  assert.ok(Array.isArray(judgment.conflictPriority.gates));
  assert.match(judgment.conflictPriority.dominantAxis, /主导动线|用神|自己这一侧|对面\/流程端/);
  assert.match(judgment.conflictPriority.summary, /总裁决顺序/);
  assert.match(judgment.conflictPriority.summary, /再按|最后再看应期|最后再看点月/);
  assert.ok(
    judgment.constraints.some((item) => /总裁决规则提示/.test(item))
    || judgment.supports.some((item) => /总裁决规则提示/.test(item))
  );
});
