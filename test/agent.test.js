import assert from "node:assert/strict";
import test from "node:test";
import {
  buildReadingFollowUpReply,
  buildReadingFollowUpWelcome,
  buildTimingUnlockPriority,
  buildRuleDrivenActionExperiment,
  buildRuleDrivenConclusion,
  buildRuleDrivenInterpretation,
  buildRuleDrivenMeaning,
  buildRuleDrivenResultBasis,
  buildRuleDrivenRecheckSignal,
  createReading,
} from "../src/lib/agent.js";
import { detectRisk } from "../src/lib/safety.js";

test("creates a structured local reading", () => {
  const reading = createReading({
    question: "我最近适不适合换工作？",
    originalQuestion: "我最近适不适合换工作？",
    clarifiedQuestion: "我想看清换工作的时机和主要风险",
    type: "事业",
    lines: [7, 8, 9, 7, 7, 7],
    sourceCount: 1,
    now: new Date("2026-04-27T02:00:00.000Z"),
  });

  assert.equal(reading.primary, "天火同人");
  assert.equal(reading.changed, "天雷无妄");
  assert.equal(reading.moving, "九三爻");
  assert.equal(reading.question, "我想看清换工作的时机和主要风险");
  assert.equal(reading.originalQuestion, "我最近适不适合换工作？");
  assert.equal(reading.clarifiedQuestion, "我想看清换工作的时机和主要风险");
  assert.equal(reading.coaching.length, 3);
  assert.equal(reading.sources.length, 3);
  assert.match(reading.plainConclusion, /适合换工作|不适合马上换工作|先试探机会/);
  assert.match(reading.leadVerdict, /大白话说/u);
  assert.match(reading.leadVerdict, /结论先看：.*换工作|试探机会|卦上看/u);
  assert.match(reading.meaningForYou, /放到/);
  assert.match(reading.interpretation, /阻力先露头|现实条件|先拆清卡点/);
  assert.match(reading.divinationProcess.paiguaOverview, /月建|旬空|日/);
  assert.match(reading.divinationProcess.castingOverview, /起卦时间|起卦背景|本卦：|变卦：/);
  assert.match(reading.divinationProcess.coreAnalysisYongshenPick, /用神|核心条件|白话解释/u);
  assert.match(reading.divinationProcess.coreAnalysisStrength, /旺衰|动变|白话解释|得力|站住/u);
  assert.match(reading.divinationProcess.coreAnalysisShiYingMoving, /世爻|应爻|主导|白话解释/u);
  assert.match(reading.divinationProcess.coreAnalysisTrend, /总体趋势|白话解释|正式节点|落地/u);
  assert.match(reading.conclusionSections.outcome, /结论先看/u);
  assert.match(reading.conclusionSections.processPressure, /关键|卡点|承接|结果/u);
  assert.match(reading.conclusionSections.currentState, /放到|这件事上/u);
  assert.match(reading.conclusionSections.rhythmAdvice, /建议上|先做这一步|复核|验证/u);
  assert.match(reading.resultBasis, /总裁决先看/u);
  assert.match(reading.divinationProcess.yongshenFocus, /用神|世爻|应爻/);
  assert.match(reading.divinationProcess.judgmentPath, /得力|世应|动静/);
  assert.match(reading.mountingJudgment.yongshen, /用神|落在/);
  assert.match(reading.mountingJudgment.yuanshen, /元神/);
  assert.match(reading.mountingJudgment.jishen, /忌神/);
  assert.match(reading.mountingJudgment.choushen, /仇神/);
  assert.match(reading.judgmentNarrative, /本卦|变卦|先取|用神|世爻|应爻|动爻|结论/);
  assert.match(reading.judgmentNarrative, /一、先定排卦背景|二、次取用神|三、再审世应、动变与生克主线|四、综合落断/);
  assert.match(reading.judgmentNarrative, /元神|忌神|仇神|月建|日辰|旬空/);
  assert.match(reading.judgmentNarrative, /白话说/u);
  assert.match(reading.judgmentNarrative, /有没有资格谈结果|哪条线真在主导/u);
  assert.match(reading.judgmentNarrative, /【时间背景】|【核心条件】|【双方位置和主导动线】|【最后结果和落地方向】/u);
  assert.match(reading.structuredJudgment.tendency.level, /偏有利|偏受阻|拉扯中/);
  assert.match(reading.structuredJudgment.shiYing.summary, /世爻|应爻/);
  assert.equal(reading.coaching[0].title, "先看事实");
  assert.match(reading.coaching[0].body, /最需要补齐的一个现实事实/);
  assert.equal(reading.classicalText.judgment, "本卦卦辞待补充，可先参考卦象结构和个人资料库。");
});

test("surfaces conflict-priority order in result basis, narrative, and conclusion sections", () => {
  const reading = createReading({
    question: "这个项目现在到底先看结果、先看过程，还是先看哪条线主导？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(reading.resultBasis, /总裁决先看/u);
  assert.match(reading.resultBasis, /资格层|主导动线|最后结果/u);
  assert.match(reading.judgmentNarrative, /总裁决顺序|有没有资格谈结果|哪条线真在主导/u);
  assert.match(reading.conclusionSections.processPressure, /总裁决顺序上/u);
  assert.match(reading.divinationProcess.coreAnalysisYongshenPick, /总裁决顺序|资格谈结果|资格层/u);
  assert.match(reading.divinationProcess.coreAnalysisShiYingMoving, /总裁决顺序|哪条线真在主导|主导/u);
  assert.match(reading.divinationProcess.coreAnalysisTrend, /总裁决顺序|节点|落地|应期/u);
});

test("surfaces conflict-priority plain lead in lead verdict for non-timing questions", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(reading.leadVerdict, /先别急着把眼前动静当成最后结果|先别被表面热闹带跑/u);
  assert.match(reading.leadVerdict, /节点|落地|主线/u);
});

test("builds a grounded follow-up welcome for the current reading", () => {
  const reading = createReading({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 8, 9, 7, 7, 7],
    now: new Date("2026-04-27T02:00:00.000Z"),
  });

  const welcome = buildReadingFollowUpWelcome(reading);
  assert.match(welcome, /围绕「.*换工作.*」/u);
  assert.match(welcome, /用神|世应|动爻|应期/);
  assert.match(welcome, /结论先看：/);
});

test("builds multi-turn follow-up replies grounded in the current reading", () => {
  const reading = createReading({
    question: "沙特项目预计几月份获批？",
    type: "事业",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const whyReply = buildReadingFollowUpReply({
    record: reading,
    question: "为什么你这样断？",
    thread: [
      { role: "assistant", content: buildReadingFollowUpWelcome(reading) },
      { role: "user", content: "几月份获批？" },
    ],
  });
  assert.match(whyReply, /判断链|应期|先取|用神|动爻|世爻|应爻/u);
  assert.match(whyReply, /先按总裁决顺序看/u);

  const actionReply = buildReadingFollowUpReply({
    record: reading,
    question: "那我接下来先做什么？",
    thread: [
      { role: "assistant", content: buildReadingFollowUpWelcome(reading) },
      { role: "user", content: "为什么你这样断？" },
    ],
  });
  assert.match(actionReply, /先建议你做这一步|做到什么程度算这一步真的落地|复核信号/u);
});

test("continues short follow-up prompts with thread context", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "继续说",
    thread: [
      { role: "assistant", content: buildReadingFollowUpWelcome(reading) },
      { role: "user", content: "为什么你这样断？" },
      { role: "assistant", content: "这条卦先看主导动线是不是已经直接碰到核心条件。" },
    ],
  });

  assert.match(reply, /顺着我刚才那句继续往下拆/u);
  assert.match(reply, /动作|先做/u);
});

test("explains key judgment terms in follow-up replies", () => {
  const reading = createReading({
    question: "今年落户能不能成？",
    type: "审批",
    lines: [7, 7, 7, 8, 8, 7],
    now: new Date("2026-05-04T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "什么叫接不住？",
    thread: [
      { role: "assistant", content: buildReadingFollowUpWelcome(reading) },
    ],
  });

  assert.match(reply, /不是一点机会都没有/);
  assert.match(reply, /承接/);
});

test("handles forward, wait, other-side, and why-not-that-line follow-up prompts", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const pushReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果我现在推进会怎样？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(pushReply, /先把眼前那层动静放大|不会自动跳过后面那层卡点/u);

  const waitReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果我先不推进会怎样？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(waitReply, /不一定代表机会立刻消失|给你时间看清/u);

  const otherSideReply = buildReadingFollowUpReply({
    record: reading,
    question: "那另一侧呢？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(otherSideReply, /世应|另一侧/u);
  assert.match(otherSideReply, /现在还不是决定最后结果的主线/u);

  const whyNotReply = buildReadingFollowUpReply({
    record: reading,
    question: "为什么不是另一条线主导？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(whyNotReply, /不是每条动线一动都算主线/u);
  assert.match(whyNotReply, /直接碰到用神、世爻或应爻/u);
});

test("handles force-push and remedy-change follow-up prompts", () => {
  const projectReading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const pushLayerReply = buildReadingFollowUpReply({
    record: projectReading,
    question: "如果我现在强推，会卡在哪一层？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(projectReading) }],
  });
  assert.match(pushLayerReply, /资源、角色边界和承接条件|真正落地/u);
  assert.match(pushLayerReply, /最容易卡住的/u);

  const approvalReading = createReading({
    question: "今年落户能不能成？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const remedyReply = buildReadingFollowUpReply({
    record: approvalReading,
    question: "如果我先把材料补齐，那这个判断会不会变？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(approvalReading) }],
  });
  assert.match(remedyReply, /材料、资格和审核承接/u);
  assert.match(remedyReply, /这条卦当然可能会往更顺的方向变/u);
  assert.match(remedyReply, /过程更新|结果更新|真的补实了/u);
});

test("handles compare, evidence-trace, and apparent-contradiction follow-up prompts", () => {
  const reading = createReading({
    question: "我现在适不适合换工作？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const compareReply = buildReadingFollowUpReply({
    record: reading,
    question: "那现在推进和先等等比，哪个更稳？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(compareReply, /哪个更顺卦里的承接条件|更稳的一侧通常是先按这个动作去验证/u);
  assert.match(compareReply, /验证|推进/u);

  const evidenceReply = buildReadingFollowUpReply({
    record: reading,
    question: "你这句是从哪条动爻看出来的？更靠用神还是世应？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(evidenceReply, /动线|动爻/u);
  assert.match(evidenceReply, /用神/u);
  assert.match(evidenceReply, /世应/u);

  const contradictionReply = buildReadingFollowUpReply({
    record: reading,
    question: "你前面不是说还有机会吗，怎么又说别急着动？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(contradictionReply, /并不矛盾/u);
  assert.match(contradictionReply, /有机会|露头/u);
  assert.match(contradictionReply, /还没自动坐实|别把眼前的松动/u);
});

test("handles option-comparison and result-vs-process follow-up prompts", () => {
  const reading = createReading({
    question: "我现在适不适合换工作？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const optionReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果我在两个机会里选A还是B，先看什么？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(optionReply, /两个选项里比|主导线和承接条件/u);
  assert.match(optionReply, /现实里先拿这一步去比两个选项|坐实信号/u);

  const processReply = buildReadingFollowUpReply({
    record: reading,
    question: "你刚才那句更偏结果判断还是过程判断？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(processReply, /结果判断和过程判断不是一回事/u);
  assert.match(processReply, /更偏结果的一层是/u);
  assert.match(processReply, /更偏过程的一层/u);
});

test("handles changed-situation and highest-priority-validation follow-up prompts", () => {
  const reading = createReading({
    question: "今年落户能不能成？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const changedReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果对方已经松口，或者我已经进正式节点了，现在该怎么重看？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(changedReply, /新进展|重看/u);
  assert.match(changedReply, /复核信号|最薄的那一层/u);
  assert.match(changedReply, /只是口头松动|阶段性推进|真的补到了/u);

  const validateReply = buildReadingFollowUpReply({
    record: reading,
    question: "这次判断里，哪一句最值得我先验证？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(validateReply, /如果你只能先验证一句/u);
  assert.match(validateReply, /优先盯这句|优先盯和这一步动作直接对应的那层/u);
  assert.match(validateReply, /先验证最薄的那一层|信息增量最大/u);
});

test("distinguishes formal node from final approval in follow-up replies", () => {
  const reading = createReading({
    question: "今年落户能不能成？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "这算正式通过了吗？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });

  assert.match(reply, /先按总裁决顺序看/u);
  assert.match(reply, /受理编号和正式审核节点/u);
  assert.match(reply, /最后批复/u);
  assert.match(reply, /还不等于|分开/u);
});

test("distinguishes formal arrangement from final stability in follow-up replies", () => {
  const reading = createReading({
    question: "这段关系能不能稳下来？",
    type: "感情",
    lines: [7, 7, 8, 9, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "是不是已经稳了？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });

  assert.match(reply, /明确安排和稳定态度节点/u);
  assert.match(reply, /真正稳住关系/u);
  assert.match(reply, /还不等于|分开/u);
});

test("explains current stage and remaining gap for approval follow-up replies", () => {
  const reading = createReading({
    question: "今年落户能不能成？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "我现在到底走到哪一步了？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });

  assert.match(reply, /受理编号和正式审核节点/u);
  assert.match(reply, /前面|之前|开始往/u);
  assert.match(reply, /最后批复/u);
  assert.match(reply, /最值得继续盯的还是/u);
});

test("explains remaining layer before final landing for project follow-up replies", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reply = buildReadingFollowUpReply({
    record: reading,
    question: "离最后落地还差哪一层？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });

  assert.match(reply, /明确分工和继续承接节点|真正落地/u);
  assert.match(reply, /离最后还差哪一层|现实承接/u);
  assert.match(reply, /现实承接|继续盯/u);
});

test("handles re-judgment and anti-misread follow-up prompts", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const reviseReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果我后面验证出来和你现在说的不一样，那要怎么改判？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(reviseReply, /先分清：变的是过程层，还是结果层/u);
  assert.match(reviseReply, /复核信号|最薄的承接层/u);

  const misreadReply = buildReadingFollowUpReply({
    record: reading,
    question: "这条卦里最不该被误读的是哪一句？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(misreadReply, /最不该被误读的/u);
  assert.match(misreadReply, /过程里的松动|口头推进|过程和结果一定要分开/u);
});

test("handles one-line-summary and conclusion-vs-reminder follow-up prompts", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const oneLineReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果我要把这条卦用一句话说给别人听，怎么说？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(oneLineReply, /简短说给别人听/u);
  assert.match(oneLineReply, /最值的是这句提醒/u);

  const splitReply = buildReadingFollowUpReply({
    record: reading,
    question: "这次哪句是结论，哪句只是提醒？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(splitReply, /更偏结论的是这句/u);
  assert.match(splitReply, /更偏提醒的是这句/u);
  assert.match(splitReply, /结论在说最后更像落到哪边|提醒在说中间最容易误判什么/u);
});

test("handles conservative and optimistic follow-up prompts", () => {
  const reading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const conservativeReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果只听最保守的说法，应该怎么说？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(conservativeReply, /最保守的口径|先别把结果说满/u);
  assert.match(conservativeReply, /复核信号|最薄的承接层/u);

  const optimisticReply = buildReadingFollowUpReply({
    record: reading,
    question: "如果只听最乐观的说法，应该怎么说？",
    thread: [{ role: "assistant", content: buildReadingFollowUpWelcome(reading) }],
  });
  assert.match(optimisticReply, /最乐观的口径|不是完全没机会/u);
  assert.match(optimisticReply, /不能脱离卦里的条件单独成立|往成局走/u);
});

test("flags high risk questions", () => {
  const risk = detectRisk("我该不该借钱加杠杆买股票？");
  assert.equal(risk.highRisk, true);
  assert.equal(risk.severity, "high");
  assert.match(risk.title, /高风险提醒|财务/);
  assert.ok(Array.isArray(risk.bullets));
  assert.ok(risk.bullets.length >= 2);
  assert.match(risk.notice, /较高现实风险|下注|举债/);
});

test("uses high risk notice as interpretation", () => {
  const reading = createReading({
    question: "我是否应该停止治疗？",
    type: "健康",
    lines: [7, 7, 7, 7, 7, 7],
    now: new Date("2026-04-27T02:00:00.000Z"),
  });
  assert.equal(reading.safety.highRisk, true);
  assert.match(reading.safety.title, /高风险提醒|医疗|健康/);
  assert.ok(reading.safety.bullets.length >= 2);
  assert.match(reading.interpretation, /医疗|身体安全|不能替代/);
});

test("marks crisis questions with critical severity", () => {
  const risk = detectRisk("我现在很绝望，甚至有自伤的念头怎么办？");
  assert.equal(risk.highRisk, true);
  assert.equal(risk.severity, "critical");
  assert.match(risk.title, /危机|高风险提醒/);
  assert.match(risk.notice, /超出占卜适用边界|优先处理现实安全/);
});

test("returns classical texts when available", () => {
  const reading = createReading({
    question: "我该如何推进当前计划？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
    now: new Date("2026-04-27T02:00:00.000Z"),
  });
  assert.equal(reading.primary, "乾为天");
  assert.equal(reading.classicalText.judgment, "元亨利贞。");
  assert.deepEqual(reading.classicalText.movingTexts, ["九三：君子终日乾乾，夕惕若，厉无咎。"]);
});

test("prefers retrieved sources over seed sources", () => {
  const reading = createReading({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 7, 7, 7, 7],
    retrievedSources: [{ title: "本地资料片段", body: "这里是命中的资料。", score: 42 }],
    now: new Date("2026-04-27T02:00:00.000Z"),
  });
  assert.deepEqual(reading.sources, [{ title: "本地资料片段", body: "这里是命中的资料。", score: 42 }]);
});

test("builds rule-driven conclusion for concrete cast situations", () => {
  const switchReading = createReading({
    question: "我最近适不适合换工作？",
    type: "事业",
    lines: [7, 7, 9, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });
  assert.match(switchReading.plainConclusion, /适合换工作|不适合马上换工作|先试探机会/);

  const officeReading = createReading({
    question: "我的主业5月份集中办公是否会推迟",
    type: "其他",
    lines: [7, 7, 7, 7, 8, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });
  assert.equal(officeReading.plainConclusion, "结论先看：5月集中办公不会推迟。当前更像按原计划走。");
  assert.match(officeReading.leadVerdict, /结论先看：.*。 卦上看/u);

  const projectReading = createReading({
    question: "过两天要聊的“教练式老师”项目是否能成功",
    type: "事业",
    lines: [8, 7, 6, 7, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });
  assert.match(projectReading.plainConclusion, /结论先看：这个项目(不成|能成)|关键阻力还没化开|关键顾虑和合作边界先说透/);
  assert.match(projectReading.leadVerdict, /结论先看：.*。 关键.*。 卦上看/u);

  const hiddenReading = createReading({
    question: "工作能成吗？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });
  assert.match(
    buildRuleDrivenConclusion({
      question: "工作能成吗？",
      type: "事业",
      mounting: hiddenReading.liuyaoMounting,
      structuredJudgment: hiddenReading.structuredJudgment,
    }),
    /关键落点还没完全透出来|阻力偏重|卡点|用神不现不等于没有|先看伏神能不能透出来/
  );
});

test("builds timing-first conclusion for approval questions", () => {
  const approvalReading = createReading({
    question: "沙特项目预计几月份获批？",
    type: "事业",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(approvalReading.plainConclusion, /结论先看：/);
  assert.match(approvalReading.plainConclusion, /获批|见批复/);
  assert.match(approvalReading.plainConclusion, /月|短期/);
  assert.match(approvalReading.leadVerdict, /结论先看：/);
  assert.match(approvalReading.leadVerdict, /应期依据|先取|落在|所以/);
  assert.match(approvalReading.resultBasis, /应期依据：/);
  assert.match(approvalReading.resultBasis, /先取|落在|所以/);
  assert.match(approvalReading.judgmentNarrative, /应期|动爻|空破|月份|批复/);
  assert.match(approvalReading.leadVerdict, /结论先看：.*。 时间上.*。 关键在/u);
  assert.match(approvalReading.plainConclusion, /获批|见批复/);
});

test("surfaces conflict-priority plain lead in lead verdict for timing questions", () => {
  const timingReading = createReading({
    question: "这件事什么时候真正落地？",
    type: "事业",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(timingReading.leadVerdict, /先别把眼前的受理、拍板、安排或继续承接直接当成已经成了|先分清现在只是进了节点/u);
  assert.match(timingReading.leadVerdict, /时间题要先分清眼前是在走过程|真正落地的时点/u);
});

test("gives a direct will-or-wont layoff conclusion before explanation", () => {
  const layoffReading = createReading({
    question: "今年会不会裁员？",
    type: "事业",
    lines: [7, 8, 9, 7, 8, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(layoffReading.plainConclusion, /会有裁员|不会直接落到裁员名单|还不能直接断成一定会裁员/u);
  assert.match(layoffReading.leadVerdict, /结论先看：/u);
  assert.match(layoffReading.leadVerdict, /大白话说：/u);
});

test("uses next occurrence year for passed timing months", () => {
  const januaryApproval = createReading({
    question: "沙特项目预计几月份获批？",
    type: "事业",
    lines: [7, 7, 7, 8, 8, 7],
    now: new Date("2026-05-04T10:00:00+08:00"),
  });

  assert.match(januaryApproval.plainConclusion, /2027年1月|2027年/);
  assert.doesNotMatch(januaryApproval.plainConclusion, /2026年1月/);
});

test("avoids overconfident month verdict when timing signal is not hard enough", () => {
  const weakTimingReading = createReading({
    question: "沙特项目预计几月份获批？",
    type: "事业",
    lines: [7, 8, 8, 7, 7, 7],
    now: new Date("2026-05-04T10:00:00+08:00"),
  });

  assert.match(weakTimingReading.plainConclusion, /还不能把月份坐实|先当参考|只能先作参考/);
  assert.match(weakTimingReading.leadVerdict, /还不能把月份坐实|先当参考|只能先作参考/);
});

test("uses void or hidden timing signals for approval questions", () => {
  const hiddenApproval = createReading({
    question: "这个项目几月份获批？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(hiddenApproval.plainConclusion, /不会马上获批|不会获批|透出结果|见批复/);
  assert.match(hiddenApproval.plainConclusion, /月|短期/);
});

test("surfaces foundational yongshen rule in front-end conclusion and interpretation", () => {
  const hiddenReading = createReading({
    question: "工作能成吗？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(hiddenReading.plainConclusion, /用神不现不等于没有|先看伏神能不能透出来/);
  assert.match(hiddenReading.interpretation, /用神不现不等于事情没有|先看伏神和飞神/);
  assert.match(hiddenReading.resultBasis, /伏神|伏着未透|飞神压住/);
  assert.match(hiddenReading.leadVerdict, /自己这边先被主导线压住|主导线先压在自己这一侧/);
  assert.match(hiddenReading.judgmentNarrative, /主导信号在伏神一层|伏着未透|飞神压住/);
  assert.match(hiddenReading.judgmentNarrative, /这一来一往|顺着关系看|顺着卦往下落/);
});

test("surfaces conflict-resolution case lessons in lead verdict and narrative", () => {
  const collisionReading = createReading({
    question: "这卦几层信号打架时该先看哪一层？",
    type: "其他",
    lines: [6, 6, 6, 6, 6, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(collisionReading.resultBasis, /关键线|先起后挫|先松后紧/);
  assert.match(collisionReading.leadVerdict, /关键先抓碰到用神、世应的那条主导线|关键先防这卦先起后挫|关键先看主导线是不是已经直接碰到核心条件/);
  assert.match(collisionReading.judgmentNarrative, /关键线一层|回头克这一层|先起后挫/);
});

test("prefers basis-driven key point for switch-job style questions", () => {
  const hiddenReading = createReading({
    question: "我现在适不适合换工作？",
    type: "事业",
    lines: [6, 6, 7, 7, 6, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(hiddenReading.resultBasis, /伏神|伏着未透|飞神压住/);
  assert.match(hiddenReading.leadVerdict, /关键先看是不是自己这边先被主导线压住|主导线先压在自己这一侧/);
  assert.match(hiddenReading.judgmentNarrative, /别一上来就把退路掐死|先把压住结果的那层条件拆开/);
});

test("uses domain-shaped landing for relationship questions", () => {
  const relationshipReading = createReading({
    question: "我和他还有可能复合吗？",
    type: "感情",
    lines: [8, 7, 7, 8, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(relationshipReading.judgmentNarrative, /双方态度和现实安排坐实|扰局来源分清/);
});

test("uses dominant move line and background waves in non-timing judgment narrative", () => {
  const projectReading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [9, 8, 9, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(projectReading.judgmentNarrative, /先别平均看力|主导的是/);
  assert.match(projectReading.judgmentNarrative, /更像跟着起波动|先不当主线/);
  assert.match(projectReading.judgmentNarrative, /上爻官鬼未土/);
});

test("surfaces dominant move line in non-timing conclusion and meaning", () => {
  const projectReading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [9, 8, 9, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(projectReading.plainConclusion, /先看上爻官鬼未土这条主导动线/);
  assert.match(projectReading.plainConclusion, /别把其余过程波动一起当成最后结果|眼下先别急着往成局上推/);
  assert.match(projectReading.meaningForYou, /卦上真正主导结果的是上爻官鬼未土这一线/);
  assert.match(projectReading.meaningForYou, /其余动静更像过程波动/);
});

test("surfaces recoil on dominant move line in non-timing conclusion and meaning", () => {
  const projectReading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [7, 8, 9, 7, 8, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(projectReading.plainConclusion, /先看三爻兄弟亥水这条主导动线/);
  assert.match(projectReading.plainConclusion, /动中带回头克/);
  assert.match(projectReading.meaningForYou, /三爻兄弟亥水这一线/);
  assert.match(projectReading.meaningForYou, /动中带回头克，眼前先起动静，不等于后面就顺/);
  assert.match(projectReading.judgmentNarrative, /主导的是 三爻(?:腾蛇)?兄弟亥水 这一线/);
});

test("surfaces dominant move back-support for wealth-style questions", () => {
  const wealthReading = createReading({
    question: "今年能拿到分红吗？",
    type: "财务",
    lines: [9, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(wealthReading.plainConclusion, /先看上爻妻财未土这条主导动线/);
  assert.match(wealthReading.plainConclusion, /动中带回头生|后劲更可能补上/);
  assert.match(wealthReading.meaningForYou, /上爻妻财未土这一线/);
  assert.match(wealthReading.meaningForYou, /动中带回头生|后劲更容易补上/);
});

test("surfaces dominant move back-clash for travel-style questions", () => {
  const travelReading = createReading({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    lines: [7, 8, 9, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(travelReading.plainConclusion, /先看三爻兄弟亥水这条主导动线/);
  assert.match(travelReading.plainConclusion, /动中带回头克/);
  assert.match(travelReading.meaningForYou, /三爻兄弟亥水这一线/);
  assert.match(travelReading.meaningForYou, /动中带回头克，眼前先起动静，不等于后面就顺/);
});

test("surfaces when dominant move line touches yongshen for approval questions", () => {
  const approvalReading = createReading({
    question: "今年落户能成吗？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(approvalReading.plainConclusion, /先看上爻父母未土这条主导动线/);
  assert.match(approvalReading.plainConclusion, /直接碰到用神，变化会先落到问题核心/);
  assert.match(approvalReading.leadVerdict, /直接碰到用神，变化会先落到问题核心/);
  assert.match(approvalReading.resultBasis, /主导线直接碰到用神/);
  assert.match(approvalReading.meaningForYou, /上爻父母未土这一线/);
  assert.match(approvalReading.meaningForYou, /直接碰到用神，变化会先落到问题核心/);
  assert.match(approvalReading.meaningForYou, /翻成大白话|材料、资格和审核承接/);
});

test("surfaces when dominant move line starts from the other side for travel questions", () => {
  const travelReading = createReading({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    lines: [9, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(travelReading.plainConclusion, /先看上爻妻财未土这条主导动线/);
  assert.match(travelReading.plainConclusion, /变化会先从对面、对象或流程端起/);
  assert.match(travelReading.leadVerdict, /主导线先从对面、对象或流程端起|变化会先从对面、对象或流程端起/);
  assert.match(travelReading.resultBasis, /主导线先从对面、对象或流程端起/);
  assert.match(travelReading.meaningForYou, /上爻妻财未土这一线/);
  assert.match(travelReading.meaningForYou, /变化会先从对面、对象或流程端起/);
  assert.match(travelReading.meaningForYou, /翻成大白话|对面、协调方或流程端/);
});

test("surfaces when dominant move line presses the self side in lead verdict and basis", () => {
  const projectReading = createReading({
    question: "这个项目能不能成？",
    type: "事业",
    lines: [9, 8, 8, 7, 8, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(projectReading.plainConclusion, /变化会先压到自己这一侧/);
  assert.match(projectReading.leadVerdict, /变化会先压到自己这一侧/);
  assert.match(projectReading.resultBasis, /主导线先压在自己这一侧/);
});

test("surfaces unsettled core-condition basis when dominant move hits yongshen", () => {
  const basis = buildRuleDrivenResultBasis({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    mounting: {
      primary: { rows: [] },
      yongshenSelection: {},
    },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层松动还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      tendency: { summary: "" },
      shiYing: { summary: "" },
      pairSignals: { summary: "" },
    },
  });

  assert.match(basis, /核心条件有松动，但还没坐实/);
  assert.match(basis, /直接碰到用神|问题核心/);
});

test("surfaces other-side unstable-opportunity basis when dominant move starts from ying", () => {
  const basis = buildRuleDrivenResultBasis({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    mounting: {
      primary: { rows: [] },
      yongshenSelection: {},
    },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：眼下不是没机会，但未必接得住。",
        supports: [],
        constraints: ["这层机会眼下未必接得住。"],
        entries: [{ domain: "travel", rule: "有机会不等于接得住" }],
      },
      tendency: { summary: "" },
      shiYing: { summary: "" },
      pairSignals: { summary: "" },
    },
  });

  assert.match(basis, /对面、对象或流程端还接不住/);
  assert.match(basis, /先从对面、对象或流程端起|继续往下承接/);
});

test("uses dominant unstable side in approval and project conclusions", () => {
  const approvalConclusion = buildRuleDrivenConclusion({
    question: "今年落户能不能成？",
    type: "审批",
    mounting: {
      preferredYongshen: "父母",
    },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层机会眼下未必接得住。",
        supports: [],
        constraints: ["这层机会眼下未必接得住。"],
        entries: [{ domain: "approval", rule: "有机会不等于接得住" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const projectConclusion = buildRuleDrivenConclusion({
    question: "这个项目能不能成？",
    type: "事业",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层机会眼下未必接得住。",
        supports: [],
        constraints: ["这层机会眼下未必接得住。"],
        entries: [{ domain: "project", rule: "有机会不等于接得住" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  assert.match(approvalConclusion, /核心条件不是完全没有机会，但眼下还接不住/);
  assert.match(projectConclusion, /对面、对象或流程端不是完全没有机会，但眼下还接不住/);
});

test("sharpens unsettled-result wording by dominant side in meaning, action, and recheck", () => {
  const approvalMeaning = buildRuleDrivenMeaning({
    question: "今年落户能不能成？",
    type: "审批",
    mounting: { preferredYongshen: "父母" },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层结果眼下有松动，但还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });
  const approvalAction = buildRuleDrivenActionExperiment({
    question: "今年落户能不能成？",
    type: "审批",
    mounting: { preferredYongshen: "父母" },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层结果眼下有松动，但还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });
  const projectRecheck = buildRuleDrivenRecheckSignal({
    question: "这个项目能不能成？",
    type: "事业",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层结果眼下有松动，但还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "project", rule: "能谈未坐实" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });

  assert.match(approvalMeaning, /核心条件只是松了口，还是已经真正进到正式节点/);
  assert.match(approvalAction.action, /口头反馈、阶段性推进和正式节点分开核清/);
  assert.match(approvalAction.criteria, /核心条件到底只是表面松动，还是已经真正开始坐实/);
  assert.match(projectRecheck, /对面、对象或流程端很快从松口走到继续承接/);
});

test("sharpens rise-then-stall wording by dominant side in meaning, action, and recheck", () => {
  const approvalMeaning = buildRuleDrivenMeaning({
    question: "今年落户能不能成？",
    type: "审批",
    mounting: { preferredYongshen: "父母" },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：眼前先松后紧。",
        supports: [],
        constraints: ["这层眼前先松、后面还会卡。"],
        entries: [{ domain: "approval", rule: "先起后挫" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });
  const relationshipAction = buildRuleDrivenActionExperiment({
    question: "我和他还有可能复合吗？",
    type: "感情",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：眼前先松后紧。",
        supports: [],
        constraints: ["这层眼前先松、后面还会卡。"],
        entries: [{ domain: "relationship", rule: "先起后挫" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });
  const travelRecheck = buildRuleDrivenRecheckSignal({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "shi",
        summary: "先看三爻兄弟亥水这条主导动线；变化会先压到自己这一侧。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：眼前先松后紧。",
        supports: [],
        constraints: ["这层眼前先松、后面还会卡。"],
        entries: [{ domain: "travel", rule: "先起后挫" }],
      },
      tendency: { level: "拉扯中", summary: "" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });

  assert.match(approvalMeaning, /核心条件是不是眼前先松、后面又在正式节点上卡回去/);
  assert.match(relationshipAction.action, /对面、对象或流程端眼前的松口和后面最可能掉下来的承接动作分开核清/);
  assert.match(travelRecheck, /自己这边后面没有再卡在承接和退路上/);
});

test("sharpens unsettled and rise-then-stall lead verdicts with formal-node and side-specific wording", () => {
  const approvalConclusion = buildRuleDrivenConclusion({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    mounting: { preferredYongshen: "父母" },
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层结果眼下有松动，但还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const projectConclusion = buildRuleDrivenConclusion({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：动而回头克，多先起后挫。",
        supports: [],
        constraints: ["这卦动中带回头克，往往先起动静，后面还有一层挫折。"],
        entries: [{ domain: "project", rule: "动而回头克，多先起后挫" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const relationshipConclusion = buildRuleDrivenConclusion({
    question: "我和他还有可能复合吗？",
    type: "感情",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "shi",
        summary: "先看三爻兄弟亥水这条主导动线；变化会先压到自己这一侧。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：这层结果眼下有松动，但还没坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  assert.match(approvalConclusion, /还没进正式节点|还没进受理编号和正式审核节点/);
  assert.match(projectConclusion, /还会卡在继续承接上|还会卡在继续承接和明确分工上/);
  assert.match(relationshipConclusion, /还没把承接和退路补实/);
});

test("uses domain-specific formal-node wording in lead verdicts", () => {
  const wealthConclusion = buildRuleDrivenConclusion({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看上爻妻财未土这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：分红眼下能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层分红现在能谈，但还没坐实。"],
        entries: [{ domain: "wealth", rule: "能谈未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const approvalConclusion = buildRuleDrivenConclusion({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻父母未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：落户现在有松动，但还没坐实。",
        supports: [],
        constraints: ["这层受理和反馈眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const projectConclusion = buildRuleDrivenConclusion({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻官鬼酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：项目现在能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层合作眼下能谈，但角色、资源和安排还没坐实。"],
        entries: [{ domain: "project", rule: "能谈未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  const relationshipConclusion = buildRuleDrivenConclusion({
    question: "我和他还有可能复合吗？",
    type: "感情",
    mounting: {},
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果已经坐实。",
        supports: [],
        constraints: ["这层结果眼下有松动，但还没坐实。"],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
    },
  });

  assert.match(wealthConclusion, /书面口径和拍板节点/);
  assert.match(approvalConclusion, /还没继续承接到正式审核节点/);
  assert.match(projectConclusion, /明确分工和继续承接/);
  assert.match(relationshipConclusion, /明确安排和稳定态度/);
});

test("clarifies formal-node versus final landing in meaning, action, and recheck", () => {
  const approvalMeaning = buildRuleDrivenMeaning({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻父母酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：落户现在有松动，但还没坐实。",
        supports: [],
        constraints: ["这层受理和反馈眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });

  const wealthAction = buildRuleDrivenActionExperiment({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看上爻妻财未土这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：分红眼下能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层分红现在能谈，但还没坐实。"],
        entries: [{ domain: "wealth", rule: "能谈未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });

  const projectRecheck = buildRuleDrivenRecheckSignal({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        summary: "先看四爻官鬼酉金这条主导动线；它直接碰到用神，变化会先落到问题核心。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：项目现在能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层合作眼下能谈，但角色、资源和安排还没坐实。"],
        entries: [{ domain: "project", rule: "能谈未坐实" }],
      },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      tendency: { level: "拉扯中" },
      pairSignals: { summary: "" },
      caseSignals: { entries: [], summary: "" },
    },
  });

  assert.match(approvalMeaning, /真正落到最后批复/);
  assert.match(wealthAction.action, /真正兑现/);
  assert.match(projectRecheck, /资源到位|真正落地/);
});

test("surfaces foundational timing rule in timing basis text", () => {
  const approvalReading = createReading({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const basis = buildRuleDrivenResultBasis({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    mounting: approvalReading.liuyaoMounting,
    structuredJudgment: approvalReading.structuredJudgment,
  });

  assert.match(basis, /出空|冲空|先看解锁/);
  assert.match(basis, /不宜一见空就断死|眼下未坐实/);
});

test("prioritizes unlock signals before pointed month in timing basis text", () => {
  const approvalReading = createReading({
    question: "这个落户申报预计几月份能批下来？",
    type: "审批",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const basis = buildRuleDrivenResultBasis({
    question: "沙特项目预计几月份获批？",
    type: "事业",
    mounting: approvalReading.liuyaoMounting,
    structuredJudgment: approvalReading.structuredJudgment,
  });

  assert.match(basis, /先出空，再看点月|先出月，再看点月|先冲开飞神，再看点月|先等伏神透出，再看点月/);
  assert.match(basis, /独发动爻先点/);
  assert.match(basis, /旬空|月破|伏神未透/);
  assert.match(basis, /前置关口|解锁后的落地参考/);
  assert.match(basis, /正式审核节点|最后批复/);
});

test("prioritizes key moving line for timing when many moving lines appear", () => {
  const timingReading = createReading({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    lines: [9, 8, 9, 7, 8, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const basis = buildRuleDrivenResultBasis({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    mounting: timingReading.liuyaoMounting,
    structuredJudgment: timingReading.structuredJudgment,
  });

  assert.match(timingReading.plainConclusion, /更像在.*前后.*见结果|真正落批|真正见结果|走到真正落地/);
  assert.match(timingReading.plainConclusion, /更像在定结果时间|过程波动|先起波动/);
  assert.match(timingReading.plainConclusion, /明确分工和继续承接节点|真正落地/);
  assert.match(basis, /动爻不止一处|关键动线/);
  assert.match(basis, /更像在定结果时间|优先参考/);
  assert.match(basis, /更像过程里的先起波动|背景摇动/);
  assert.match(basis, /明确分工和继续承接节点|真正落地/);
});

test("explains unlock order before key timing line when many moving lines and timing gates coexist", () => {
  const timingReading = createReading({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    lines: [6, 6, 6, 6, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const basis = buildRuleDrivenResultBasis({
    question: "这个项目大概什么时候能落地？",
    type: "事业",
    mounting: timingReading.liuyaoMounting,
    structuredJudgment: timingReading.structuredJudgment,
  });

  assert.match(timingReading.plainConclusion, /不会马上见结果|不会马上获批/);
  assert.match(timingReading.plainConclusion, /先出空，再看点月/);
  assert.match(timingReading.plainConclusion, /关键动线点出的巳月|二爻官鬼巳火/);
  assert.match(timingReading.plainConclusion, /过程里的波动|过程里的先起波动|不先定最后结果/);
  assert.match(timingReading.plainConclusion, /明确分工和继续承接节点|真正落地/);
  assert.match(basis, /先把前置关口解开|先出空，再看点月/);
  assert.match(basis, /关键动线点出的巳月|二爻官鬼巳火/);
  assert.match(basis, /第一道关口|更可能坐实的时点/);
  assert.match(basis, /明确分工和继续承接节点|真正落地/);
});

test("builds full unlock priority order for layered timing conflicts", () => {
  const layered = buildTimingUnlockPriority({
    hiddenRelation: "飞来克伏",
    isMonthBroken: true,
    isVoid: true,
    flyingClashLabel: "酉月（约2026年9月）",
    outOfMonthLabel: "午月（约2026年6月）",
    clashLabel: "子月（约2026年12月）",
    singleMoveMonthLabel: "申月（约2026年8月）",
  });

  assert.equal(layered.hasPriority, true);
  assert.match(layered.orderText, /先冲开飞神，再出月，再出空，最后再看点月/);
  assert.deepEqual(layered.gateLabels, ["酉月（约2026年9月）", "午月（约2026年6月）", "子月（约2026年12月）"]);
  assert.equal(layered.finalLabel, "申月（约2026年8月）");
});

test("builds hidden-then-release order when timing is blocked by hidden yongshen", () => {
  const layered = buildTimingUnlockPriority({
    isHidden: true,
    isMonthBroken: true,
    isVoid: true,
    outOfMonthLabel: "午月（约2026年6月）",
    clashLabel: "子月（约2026年12月）",
    monthLabel: "丑月（约2027年1月）",
    singleMoveMonthLabel: "申月（约2026年8月）",
  });

  assert.match(layered.orderText, /先伏神透出，再出月，再出空，最后再看点月/);
  assert.deepEqual(layered.gateLabels, ["子月（约2026年12月）", "午月（约2026年6月）", "子月（约2026年12月）"]);
});

test("builds rule-driven interpretation for concrete cast situations", () => {
  const settlementReading = createReading({
    question: "今年的积分落户成功的概率大吗",
    type: "其他",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(
    buildRuleDrivenInterpretation({
      question: "今年的积分落户成功的概率大吗",
      type: "其他",
      mounting: settlementReading.liuyaoMounting,
      structuredJudgment: settlementReading.structuredJudgment,
    }),
    /材料|审核|文书/
  );

  const officeReading = createReading({
    question: "我的主业5月份集中办公是否会推迟",
    type: "其他",
    lines: [7, 7, 7, 7, 8, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(officeReading.interpretation, /维持原节奏|正式通知|延期信号/);
});

test("builds rule-driven action experiment for concrete cast situations", () => {
  const dividendReading = createReading({
    question: "今年的创业是否能拿到分红",
    type: "其他",
    lines: [8, 8, 6, 8, 8, 9],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const action = buildRuleDrivenActionExperiment({
    question: "今年的创业是否能拿到分红",
    type: "其他",
    mounting: dividendReading.liuyaoMounting,
    structuredJudgment: dividendReading.structuredJudgment,
  });

  assert.match(action.action, /分红机制|利润明细|预留资金|财务/);
  assert.match(action.criteria, /分红前提|金额|条款/);
  assert.match(dividendReading.action, /分红|利润|合伙人|财务/);
  assert.match(dividendReading.recheckSignal, /书面规则|更有利方向重看|分红口径/);

  const settlementReading = createReading({
    question: "今年的积分落户成功的概率大吗",
    type: "其他",
    lines: [7, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });
  assert.match(
    buildRuleDrivenRecheckSignal({
      question: "今年的积分落户成功的概率大吗",
      type: "其他",
      mounting: settlementReading.liuyaoMounting,
      structuredJudgment: settlementReading.structuredJudgment,
    }),
    /材料|审核|更乐观方向修正|重看/
  );
});

test("uses case-derived signals for relationship questions", () => {
  const relationshipReading = createReading({
    question: "我和他还有可能复合吗？",
    type: "感情",
    lines: [8, 7, 7, 8, 7, 7],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(relationshipReading.plainConclusion, /关系|坐实|搅局/);
  assert.match(relationshipReading.meaningForYou, /扰局|态度/);
  assert.match(relationshipReading.interpretation, /第三者|扰局|现实安排/);
  assert.match(relationshipReading.action, /扰局点|第三者|家人朋友|时间安排|外部人事/);
});

test("uses case-derived signals for health questions", () => {
  const healthReading = createReading({
    question: "我这次身体恢复的节奏怎么样？",
    type: "健康",
    lines: [7, 8, 7, 8, 7, 8],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  assert.match(healthReading.plainConclusion, /方案|效果|恢复/);
  assert.match(healthReading.meaningForYou, /方案|检查|效果/);
  assert.match(healthReading.interpretation, /医嘱|药效|见效/);
  assert.match(healthReading.action, /医嘱|检查结果|身体反应|复诊/);
});

test("uses case-rule signals for lawsuit conclusion translation", () => {
  const conclusion = buildRuleDrivenConclusion({
    question: "这场纠纷我能不能占上风？",
    type: "官非诉讼",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：父母爻带空破时，证据链常站不稳，有理也未必马上占优。",
        entries: [{ rule: "证据链不足时，即便自己有理也难立刻占优。" }],
      },
    },
  });

  assert.match(conclusion, /证据链|责任落点|站住/);
});

test("translates generic yes-no questions into plain outcomes before explanation", () => {
  const favorableConclusion = buildRuleDrivenConclusion({
    question: "这件事会不会继续推进？",
    type: "其他",
    structuredJudgment: {
      tendency: { level: "偏有利" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: { summary: "", entries: [] },
    },
  });

  const blockedConclusion = buildRuleDrivenConclusion({
    question: "这件事能不能继续推进？",
    type: "其他",
    structuredJudgment: {
      tendency: { level: "偏受阻" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: { summary: "", entries: [] },
    },
  });

  const unsettledConclusion = buildRuleDrivenConclusion({
    question: "这件事适不适合继续推进？",
    type: "其他",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: ["月破", "回头克"],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: { summary: "", entries: [] },
    },
  });

  assert.match(favorableConclusion, /会继续推进/);
  assert.match(blockedConclusion, /不能继续推进/);
  assert.match(unsettledConclusion, /还不能直接断成适不适合继续推进/);
});

test("uses case-rule signals for project and relationship translation", () => {
  const projectConclusion = buildRuleDrivenConclusion({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：眼下不是没机会，但未必接得住。",
        supports: [],
        constraints: ["卦上虽露机会，不等于眼下就接得住。"],
        entries: [{ domain: "project", rule: "有机会不等于接得住" }],
      },
    },
  });

  const projectInterpretation = buildRuleDrivenInterpretation({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：动而回头克，多先起后挫。",
        supports: [],
        constraints: ["这卦动中带回头克，往往先起动静，后面还有一层挫折。"],
        entries: [{ domain: "project", rule: "动而回头克，多先起后挫" }],
      },
    },
  });

  const relationshipMeaning = buildRuleDrivenMeaning({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果已经坐实。",
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
    },
  });

  assert.match(projectConclusion, /没机会，但眼下未必接得住|接得住/);
  assert.match(projectInterpretation, /先有动静|后面再卡住|先起后挫/);
  assert.match(relationshipMeaning, /还没坐实|口头|情绪/);
});

test("uses case-rule signals for approval, wealth, and travel translation", () => {
  const approvalConclusion = buildRuleDrivenConclusion({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    mounting: { preferredYongshen: "父母爻" },
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：流程先松后紧，不宜把眼前进度当成最后过关。",
        supports: [],
        constraints: ["这卦眼前虽有推进，但更要防流程先松后紧。"],
        entries: [{ domain: "approval", rule: "流程先松后紧" }],
      },
    },
  });

  const wealthMeaning = buildRuleDrivenMeaning({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：不是没机会，但这层分红眼下未必接得住。",
        supports: [],
        constraints: ["卦上虽露分红机会，不等于眼下就接得住。"],
        entries: [{ domain: "wealth", rule: "有机会不等于接得住" }],
      },
    },
  });

  const travelInterpretation = buildRuleDrivenInterpretation({
    question: "这次搬迁能不能顺利定下来？",
    type: "出行迁移",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      supports: [],
      pairSignals: { summary: "" },
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：眼前能动，但结果还没坐实。",
        supports: [],
        constraints: ["这层安排现在能谈能动，但结果还没坐实。"],
        entries: [{ domain: "travel", rule: "能动未坐实" }],
      },
    },
  });

  assert.match(approvalConclusion, /后面还会卡|先松后紧|最后过关/);
  assert.match(wealthMeaning, /接得住|兑现条件|落袋/);
  assert.match(travelInterpretation, /能谈能动，但还没坐实|口头安排|真正定下来/);
  assert.match(wealthMeaning, /翻成大白话|分配规则、兑现条件、书面口径和拍板/);
  assert.match(travelInterpretation, /翻成大白话|归期、路线和最终落点|对面、协调方或流程端/);
});

test("uses case-rule signals for approval, wealth, and travel actions and rechecks", () => {
  const approvalAction = buildRuleDrivenActionExperiment({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    structuredJudgment: {
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：流程先松后紧，不宜把眼前进度当成最后过关。",
        supports: [],
        constraints: ["这卦眼前虽有推进，但更要防流程先松后紧。"],
        entries: [{ domain: "approval", rule: "流程先松后紧" }],
      },
    },
  });

  const wealthRecheck = buildRuleDrivenRecheckSignal({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      yongshen: { summary: "" },
      constraints: [],
      pairSignals: { summary: "" },
      caseRuleSignals: {
        summary: "案例规则提示：不是没机会，但这层分红眼下未必接得住。",
        supports: [],
        constraints: ["卦上虽露分红机会，不等于眼下就接得住。"],
        entries: [{ domain: "wealth", rule: "有机会不等于接得住" }],
      },
    },
  });

  const travelAction = buildRuleDrivenActionExperiment({
    question: "这次搬迁能不能顺利定下来？",
    type: "出行迁移",
    structuredJudgment: {
      caseSignals: { summary: "", entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：眼前能动，但结果还没坐实。",
        supports: [],
        constraints: ["这层安排现在能谈能动，但结果还没坐实。"],
        entries: [{ domain: "travel", rule: "能动未坐实" }],
      },
    },
  });

  assert.match(approvalAction.action, /流程|补件|审核|政策口径/);
  assert.match(approvalAction.criteria, /先松后紧|流程风险|当前进度/);
  assert.match(wealthRecheck, /接不住|承接条件|更有利方向重看/);
  assert.match(travelAction.action, /口头安排|归期|落点|坐实/);
  assert.match(travelAction.criteria, /已经坐实|口头阶段|迁移动意/);
});

test("sharpens wealth unstable-opportunity and unsettled-result wording around written rules and approvals", () => {
  const wealthMeaning = buildRuleDrivenMeaning({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：不是没机会，但这层分红眼下未必接得住。",
        supports: [],
        constraints: ["卦上虽露分红机会，不等于眼下就接得住。"],
        entries: [{ domain: "wealth", rule: "有机会不等于接得住" }],
      },
    },
  });
  const wealthAction = buildRuleDrivenActionExperiment({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：分红眼下能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层分红现在能谈，但还没坐实。"],
        entries: [{ domain: "wealth", rule: "能谈未坐实" }],
      },
    },
  });
  const wealthRecheck = buildRuleDrivenRecheckSignal({
    question: "今年的创业是否能拿到分红？",
    type: "财运",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：分红眼下能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层分红现在能谈，但还没坐实。"],
        entries: [{ domain: "wealth", rule: "能谈未坐实" }],
      },
    },
  });

  assert.match(wealthMeaning, /拍板人|书面口径|兑现条件/);
  assert.match(wealthAction.action, /书面口径|口头说法|未拍板/);
  assert.match(wealthAction.criteria, /书面|未拍板|口头/);
  assert.match(wealthRecheck, /书面口径|拍板结论|兑现时间/);
});

test("sharpens approval unstable-opportunity and unsettled-result wording around official nodes", () => {
  const approvalMeaning = buildRuleDrivenMeaning({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：这层机会眼下未必接得住。",
        supports: [],
        constraints: ["材料、资格和审核承接未必已经撑住。"],
        entries: [{ domain: "approval", rule: "有机会不等于接得住" }],
      },
    },
  });
  const approvalAction = buildRuleDrivenActionExperiment({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：落户现在有松动，但还没坐实。",
        supports: [],
        constraints: ["这层受理和反馈眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
    },
  });
  const approvalRecheck = buildRuleDrivenRecheckSignal({
    question: "今年积分落户还能不能批下来？",
    type: "审批",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：落户现在有松动，但还没坐实。",
        supports: [],
        constraints: ["这层受理和反馈眼下有松动，但还没坐实。"],
        entries: [{ domain: "approval", rule: "能动未坐实" }],
      },
    },
  });

  assert.match(approvalMeaning, /流程承接|受理编号|正式审核节点/);
  assert.match(approvalAction.action, /受理编号|口头反馈|正式审核结果/);
  assert.match(approvalAction.criteria, /未编号阶段|正式流程/);
  assert.match(approvalRecheck, /受理编号|正式审核|批复节点/);
});

test("splits project unstable-opportunity, rise-then-stall, and unsettled-result actions and rechecks", () => {
  const unstableAction = buildRuleDrivenActionExperiment({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：眼下不是没机会，但未必接得住。",
        supports: [],
        constraints: ["卦上虽露机会，不等于眼下就接得住。"],
        entries: [{ domain: "project", rule: "有机会不等于接得住" }],
      },
    },
  });
  const stallAction = buildRuleDrivenActionExperiment({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：动而回头克，多先起后挫。",
        supports: [],
        constraints: ["这卦动中带回头克，往往先起动静，后面还有一层挫折。"],
        entries: [{ domain: "project", rule: "动而回头克，多先起后挫" }],
      },
    },
  });
  const unsettledAction = buildRuleDrivenActionExperiment({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：项目现在能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层合作眼下能谈，但角色、资源和安排还没坐实。"],
        entries: [{ domain: "project", rule: "能谈未坐实" }],
      },
    },
  });
  const unstableRecheck = buildRuleDrivenRecheckSignal({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：眼下不是没机会，但未必接得住。",
        supports: [],
        constraints: ["卦上虽露机会，不等于眼下就接得住。"],
        entries: [{ domain: "project", rule: "有机会不等于接得住" }],
      },
    },
  });
  const unsettledRecheck = buildRuleDrivenRecheckSignal({
    question: "这个合作项目还能不能继续谈成？",
    type: "事业",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：项目现在能谈，但结果还没坐实。",
        supports: [],
        constraints: ["这层合作眼下能谈，但角色、资源和安排还没坐实。"],
        entries: [{ domain: "project", rule: "能谈未坐实" }],
      },
    },
  });

  assert.match(unstableAction.action, /资源、人手、边界|接不住/);
  assert.match(unstableAction.criteria, /资源|人手|角色边界/);
  assert.match(stallAction.action, /后面最可能卡住|资源|边界/);
  assert.match(stallAction.criteria, /眼前在动、后面会卡|热闹误当成成局/);
  assert.match(unsettledAction.action, /角色、资源和下一步安排分开写下|口头松动/);
  assert.match(unsettledAction.criteria, /已经坐实的合作安排|口头阶段的意向/);
  assert.match(unstableRecheck, /资源、人手和边界|接不住/);
  assert.match(unsettledRecheck, /口头松动|明确分工|继续承接/);
});

test("splits relationship unstable-opportunity, rise-then-stall, and unsettled-result meaning, actions, and rechecks", () => {
  const unstableMeaning = buildRuleDrivenMeaning({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：这段关系不是没机会，但眼下未必接得住。",
        supports: [],
        constraints: ["关系眼下虽有靠近空间，但承接条件未必撑得住。"],
        entries: [{ domain: "relationship", rule: "有机会不等于接得住" }],
      },
    },
  });
  const stallAction = buildRuleDrivenActionExperiment({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：关系眼前先有靠近，后面还会卡回去。",
        supports: [],
        constraints: ["这段关系眼前先有靠近，后面还会卡回去。"],
        entries: [{ domain: "relationship", rule: "先起后挫" }],
      },
    },
  });
  const unsettledAction = buildRuleDrivenActionExperiment({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果已经坐实。",
        supports: [],
        constraints: [],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
    },
  });
  const unstableRecheck = buildRuleDrivenRecheckSignal({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：这段关系不是没机会，但眼下未必接得住。",
        supports: [],
        constraints: ["关系眼下虽有靠近空间，但承接条件未必撑得住。"],
        entries: [{ domain: "relationship", rule: "有机会不等于接得住" }],
      },
    },
  });
  const unsettledRecheck = buildRuleDrivenRecheckSignal({
    question: "我和他还有可能复合吗？",
    type: "感情",
    structuredJudgment: {
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果已经坐实。",
        supports: [],
        constraints: [],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
    },
  });

  assert.match(unstableMeaning, /没机会|未必接得住|现实安排|承诺能力/);
  assert.match(stallAction.action, /关系松动或靠近的信号|后面最可能把它拖回去/);
  assert.match(stallAction.criteria, /眼前在靠近、后面会卡回去|情绪松动/);
  assert.match(unsettledAction.action, /情绪松动、明确安排、稳定态度和真正长期落实分开记清/);
  assert.match(unsettledAction.criteria, /已经坐实的关系安排|口头或情绪阶段/);
  assert.match(unstableRecheck, /现实安排、承诺能力|接不住/);
  assert.match(unsettledRecheck, /口头、情绪上的靠近|明确安排和稳定态度/);
});

test("uses dominant yongshen-moving line to sharpen approval actions and recheck cues", () => {
  const approvalReading = createReading({
    question: "今年落户能成吗？",
    type: "审批",
    lines: [9, 7, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const action = buildRuleDrivenActionExperiment({
    question: "今年落户能成吗？",
    type: "审批",
    mounting: approvalReading.liuyaoMounting,
    structuredJudgment: approvalReading.structuredJudgment,
  });

  const recheck = buildRuleDrivenRecheckSignal({
    question: "今年落户能成吗？",
    type: "审批",
    mounting: approvalReading.liuyaoMounting,
    structuredJudgment: approvalReading.structuredJudgment,
  });

  assert.match(action.action, /先按总裁决顺序/u);
  assert.match(action.action, /直接碰到用神的那条主导线/);
  assert.match(action.action, /核心承接条件/);
  assert.match(action.criteria, /优先不是看结果漂不漂亮|先确认/u);
  assert.match(action.criteria, /核心条件先站住|表面推进/);
  assert.match(recheck, /复核也先按总裁决顺序看/u);
  assert.match(recheck, /直接碰到用神的那条主导线很快转实/);
});

test("uses dominant other-side move line to sharpen travel actions and recheck cues", () => {
  const travelReading = createReading({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    lines: [9, 8, 8, 7, 7, 6],
    now: new Date("2026-05-02T10:00:00+08:00"),
  });

  const action = buildRuleDrivenActionExperiment({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    mounting: travelReading.liuyaoMounting,
    structuredJudgment: travelReading.structuredJudgment,
  });

  const recheck = buildRuleDrivenRecheckSignal({
    question: "这次搬迁能顺利定下来吗？",
    type: "其他",
    mounting: travelReading.liuyaoMounting,
    structuredJudgment: travelReading.structuredJudgment,
  });

  assert.match(action.action, /对面、对象或流程端/);
  assert.match(action.criteria, /一时松口|继续往下承接/);
  assert.match(recheck, /对面、对象或流程端很快继续往下承接/);
});

test("surfaces conflict-priority order in action and recheck when signals are gate-heavy", () => {
  const action = buildRuleDrivenActionExperiment({
    question: "今年落户能不能成？",
    type: "审批",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        dominantSignal: "回头生",
        summary: "先看二爻父母亥水这条主导动线；它直接碰到用神，后面更可能继续往下承接。",
      },
      conflictPriority: {
        summary: "先看资格层卡点，再看主导线和节点层。",
        gates: ["旬空未出", "月破未复"],
        dominantAxis: "二爻父母亥水这条主导动线",
        stageAxis: "先分受理和正式审核，再看最后批复",
      },
      timingProgression: {
        summary: "先出月，再出空，最后再看点月",
      },
    },
  });

  const recheck = buildRuleDrivenRecheckSignal({
    question: "今年落户能不能成？",
    type: "审批",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "yongshen",
        dominantSignal: "回头生",
        summary: "先看二爻父母亥水这条主导动线；它直接碰到用神，后面更可能继续往下承接。",
      },
      conflictPriority: {
        summary: "先看资格层卡点，再看主导线和节点层。",
        gates: ["旬空未出", "月破未复"],
        dominantAxis: "二爻父母亥水这条主导动线",
        stageAxis: "先分受理和正式审核，再看最后批复",
      },
      timingProgression: {
        summary: "先出月，再出空，最后再看点月",
      },
    },
  });

  assert.match(action.action, /先按总裁决顺序/u);
  assert.match(action.action, /旬空未出|月破未复/u);
  assert.match(action.criteria, /优先不是看结果漂不漂亮|先确认/u);
  assert.match(recheck, /复核也先按总裁决顺序看/u);
  assert.match(recheck, /旬空未出|月破未复/u);
});

test("uses dominant other-side move line to sharpen relationship actions and recheck cues", () => {
  const action = buildRuleDrivenActionExperiment({
    question: "这次复合有戏吗？",
    type: "感情",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        dominantSignal: "回头生",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起，它动中带回头生，后面更可能继续往下承接。",
      },
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果坐实。",
        supports: [],
        constraints: [],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
    },
  });

  const recheck = buildRuleDrivenRecheckSignal({
    question: "这次复合有戏吗？",
    type: "感情",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "ying",
        dominantSignal: "回头生",
        summary: "先看上爻妻财未土这条主导动线；变化会先从对面、对象或流程端起，它动中带回头生，后面更可能继续往下承接。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：世应能谈不等于结果坐实。",
        supports: [],
        constraints: [],
        entries: [{ domain: "relationship", rule: "世应能谈不等于结果坐实" }],
      },
    },
  });

  assert.match(action.action, /对面、对象或流程端会不会继续往下走/);
  assert.match(action.criteria, /一时松口|继续往下承接/);
  assert.match(recheck, /对面、对象或流程端很快继续往下承接/);
});

test("uses dominant self-side move line to sharpen health actions and recheck cues", () => {
  const action = buildRuleDrivenActionExperiment({
    question: "这次恢复顺不顺？",
    type: "健康",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "shi",
        dominantSignal: "回头克",
        summary: "先看三爻兄弟亥水这条主导动线；变化会先压到自己这一侧，它动中带回头克。",
      },
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：治疗效果要分医嘱与药效。",
        supports: [],
        constraints: [],
        entries: [{ domain: "health", rule: "治疗效果要分医嘱与药效" }],
      },
    },
  });

  const recheck = buildRuleDrivenRecheckSignal({
    question: "这次恢复顺不顺？",
    type: "健康",
    structuredJudgment: {
      movingLines: {
        dominantTarget: "shi",
        dominantSignal: "回头克",
        summary: "先看三爻兄弟亥水这条主导动线；变化会先压到自己这一侧，它动中带回头克。",
      },
      caseRuleSignals: {
        summary: "案例规则提示：治疗效果要分医嘱与药效。",
        supports: [],
        constraints: [],
        entries: [{ domain: "health", rule: "治疗效果要分医嘱与药效" }],
      },
    },
  });

  assert.match(action.action, /先盯自己这边的承接、退路和执行动作/);
  assert.match(action.criteria, /自己这边先补上了承接|被动挨压/);
  assert.match(recheck, /自己这边原本最薄的承接层很快补上/);
});

test("uses case-rule signals for property action priority", () => {
  const action = buildRuleDrivenActionExperiment({
    question: "丢的证件还能找回来吗？",
    type: "房宅失物",
    structuredJudgment: {
      tendency: { level: "拉扯中" },
      yongshen: { summary: "" },
      constraints: [],
      pairSignals: { summary: "" },
      caseSignals: { entries: [] },
      caseRuleSignals: {
        summary: "案例规则提示：房宅失物题先分对象物类、方向和房宅承接问题，不能一句笼统吉凶带过。",
        entries: [{ rule: "要先分是财物、证件还是杂物，再定方向和承接问题。" }],
      },
    },
  });

  assert.match(action.action, /证件|财物|杂物|对象属于|对象分准/);
  assert.match(action.criteria, /对象类别|方向|流程线索/);
});
