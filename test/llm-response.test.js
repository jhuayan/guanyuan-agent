import assert from "node:assert/strict";
import test from "node:test";
import { mergeModelOutputWithReading, parseModelJSON, validateModelOutput } from "../src/lib/llm-response.js";

const validOutput = {
  plain_conclusion: "现在先别急着定结论，先把节奏和信息校准。",
  meaning_for_you: "放到换工作这件事上，意思是先确认岗位和时机，再决定要不要动。",
  hexagram_summary: "本卦提示先校准节奏。",
  divination_process: {
    paigua_overview: "先排出本卦、变卦和动爻。",
    yongshen_focus: "先取官鬼爻为用神。",
    moving_line_focus: "重点看九三动爻带来的变化。",
    judgment_path: "先定用神，再看动变，最后落结论。",
  },
  source_basis: [{ source_id: "a", summary: "资料提示重视用神。" }],
  interpretation: "可以先做低风险验证。",
  coaching_questions: [{ title: "现实映射", question: "这对应哪个现实处境？" }],
  action_experiment: { action: "访谈一位同业朋友", success_criteria: "记录三个事实", risk_level: "low" },
  safety_notice: "仅供反思参考。",
};

test("parses json wrapped by code fences", () => {
  assert.deepEqual(parseModelJSON(`\`\`\`json\n${JSON.stringify(validOutput)}\n\`\`\``), validOutput);
});

test("validates required model output fields", () => {
  assert.doesNotThrow(() => validateModelOutput(validOutput));
  assert.throws(() => validateModelOutput({ interpretation: "x" }), /missing required/);
});

test("merges model output into reading shape", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "我最近适不适合换工作？",
      originalQuestion: "我最近适不适合换工作？",
      clarifiedQuestion: "我想看清换工作的时机和主要风险",
      type: "事业",
      lines: [7, 7, 9, 7, 7, 7],
      retrievedSources: [{ title: "资料A", body: "片段", chunkId: "a" }],
    },
    modelOutput: validOutput,
  });

  assert.match(reading.plainConclusion, /结论先看：/);
  assert.match(reading.plainConclusion, /换工作/);
  assert.match(reading.plainConclusion, /不适合马上换工作|适合换工作|先试探/);
  assert.equal(reading.meaningForYou, "放到换工作这件事上，意思是先确认岗位和时机，再决定要不要动。");
  assert.match(reading.interpretation, /承接条件|牵制|落空|推进/);
  assert.match(reading.divinationProcess.paiguaOverview, /^先排出本卦、变卦和动爻。/);
  assert.match(reading.divinationProcess.paiguaOverview, /月建|日|旬空|世爻|应爻/);
  assert.match(reading.action, /访谈一位同业朋友|顺着当前最有利的信号|把当前最明显的 1 个卡点拆开/);
  assert.equal(reading.coaching[0].body, "这对应哪个现实处境？");
  assert.equal(reading.modelSourceBasis[0].source_id, "a");
  assert.equal(reading.originalQuestion, "我最近适不适合换工作？");
  assert.equal(reading.clarifiedQuestion, "我想看清换工作的时机和主要风险");
});

test("merges timing verdict and timing basis into one lead paragraph for timing questions", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "沙特项目预计几月份获批？",
      type: "事业",
      lines: [7, 8, 8, 7, 7, 6],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "围绕这件事，这次更适合先看清局面，再决定下一步。",
      source_basis: [],
    },
  });

  assert.match(reading.plainConclusion, /结论先看：/);
  assert.match(reading.resultBasis, /应期依据：/);
  assert.match(reading.leadVerdict, /结论先看：/);
  assert.match(reading.leadVerdict, /先取|落在|所以|应期依据/);
});

test("falls back to plainer local copy when model output is too jargon-heavy", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "我最近适不适合换工作？",
      type: "事业",
      lines: [7, 7, 9, 7, 7, 7],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "本卦显示你需要结合动爻和变卦再看。",
      meaning_for_you: "卦象显示主卦与变卦之间的关系，需要结合爻辞来判断。",
      interpretation:
        "您问换工作这件事。主卦显示当前处境未定，变卦暗示后续仍有波动，爻辞也提示不要躁进。综合来看，先观察，再行动。",
    },
  });

  assert.match(reading.plainConclusion, /适合换工作|不适合马上换工作|先试探机会/);
  assert.match(reading.meaningForYou, /放到「我最近适不适合换工作？/);
  assert.match(reading.interpretation, /承接条件|牵制|落空|推进/);
});

test("falls back to retrieved source excerpts when model source basis is empty or title-only", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "今年的积分落户成功的概率大吗？",
      type: "事业",
      lines: [7, 8, 8, 7, 7, 6],
      retrievedSources: [
        {
          title: "六爻总论.pdf",
          body: "申报材料宜先核对齐全，再看时机，不可急进。",
          chunkId: "doc#1",
          matchedTerms: ["申报材料", "时机"],
        },
      ],
    },
    modelOutput: {
      ...validOutput,
      source_basis: [{ source_id: "doc#1", summary: "六爻总论.pdf" }],
    },
  });

  assert.equal(reading.modelSourceBasis[0].source_id, "doc#1");
  assert.match(reading.modelSourceBasis[0].summary, /命中词：申报材料、时机/);
  assert.match(reading.modelSourceBasis[0].summary, /申报材料宜先核对齐全/);
});

test("upgrades generic conclusion and meaning with source-grounded wording", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "今年的创业是否能拿到分红",
      type: "财务",
      lines: [8, 8, 6, 8, 8, 9],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "围绕这件事，这次更适合先看清局面，再决定下一步。",
      meaning_for_you: "放到你的问题里，更适合先做一个小范围验证，再看接下来怎么推进。",
      source_basis: [
        {
          source_id: "a",
          summary: "妻财爻未临世，收获不直接；世应相克，分红需协调。",
        },
      ],
    },
  });

  assert.match(reading.plainConclusion, /结论先看：/);
  assert.match(reading.plainConclusion, /分红/);
  assert.match(reading.plainConclusion, /分配规则|兑现条件|内部拉扯|前提条件/);
  assert.match(reading.meaningForYou, /分配规则|利润归属|合作张力|兑现条件/);
});

test("upgrades settlement question with material-focused conclusion", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "今年的积分落户成功的概率大吗",
      type: "事业",
      lines: [7, 8, 8, 7, 7, 6],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "围绕这件事，这次更适合先看清局面，再决定下一步。",
      meaning_for_you: "放到你的问题里，更适合先做一个小范围验证，再看接下来怎么推进。",
      source_basis: [
        {
          source_id: "a",
          summary: "随卦强调顺势而为，无妄卦强调真实不虚，申报材料需有官方证明支撑。",
        },
      ],
    },
  });

  assert.equal(reading.plainConclusion, "结论先看：今年落户能成。关键不在分数够不够，而在材料和审核能不能稳稳过关。");
  assert.match(reading.meaningForYou, /把材料真实性、政策对照和每一分的依据都坐实/);
});

test("prefers rule-driven conclusion over generic remote wording when mounting already gives a hard judgment", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "我的主业5月份集中办公是否会推迟",
      type: "其他",
      lines: [7, 7, 7, 7, 8, 7],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "围绕这件事，这次更适合先看清局面，再决定下一步。",
      meaning_for_you: "放到你的问题里，更适合先做一个小范围验证，再看接下来怎么推进。",
      source_basis: [],
    },
  });

  assert.equal(reading.plainConclusion, "结论先看：5月集中办公不会推迟。当前更像按原计划走。");
  assert.match(reading.meaningForYou, /更像先维持原安排|正式通知|执行细节/);
});

test("upgrades project question with concern-focused conclusion", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "过两天要聊的“教练式老师”项目是否能成功",
      type: "事业",
      lines: [8, 7, 6, 7, 7, 7],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      plain_conclusion: "现在更重要的不是立刻决定走不走，而是先把关键信息补齐。",
      meaning_for_you: "放到你的问题里，就是先去确认岗位、机会和风险，而不是只凭当下的不满或冲动做决定。",
      source_basis: [
        {
          source_id: "a",
          summary: "六爻里动爻给出关键信息，这次成败更看一条关键回应能不能被说透。",
        },
      ],
    },
  });

  assert.equal(reading.plainConclusion, "结论先看：这个项目不成。关键阻力还没化开，眼下先别急着往成局上推。");
  assert.match(reading.meaningForYou, /对方最在意的顾虑会不会被说透/);
});

test("upgrades generic interpretation with rule-grounded wording", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "我的主业5月份集中办公是否会推迟",
      type: "其他",
      lines: [7, 7, 7, 7, 8, 7],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      interpretation: "先观察，再行动。",
    },
  });

  assert.match(reading.interpretation, /维持原节奏|正式通知|延期信号|执行条件/);
});

test("upgrades generic action experiment with rule-grounded wording", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "今年的积分落户成功的概率大吗",
      type: "其他",
      lines: [7, 8, 8, 7, 7, 6],
      retrievedSources: [],
    },
    modelOutput: {
      ...validOutput,
      action_experiment: {
        action: "找一位了解该领域的人聊 30 分钟，并记录事实信息",
        success_criteria: "记录至少三个新的现实事实，以及一个下一步判断标准",
        risk_level: "low",
      },
    },
  });

  assert.match(reading.action, /积分表|证明材料|审核/);
  assert.match(reading.criteria, /材料缺口|审核节点|分数依据/);
});

test("enhances remote divination process with mounting facts when key terms are missing", () => {
  const reading = mergeModelOutputWithReading({
    payload: {
      question: "今年的积分落户成功的概率大吗",
      type: "事业",
      lines: [7, 8, 8, 7, 7, 6],
    },
    modelOutput: {
      ...validOutput,
      divination_process: {
        paigua_overview: "先排出本卦和变卦。",
        yongshen_focus: "先看核心对象是否得力。",
        moving_line_focus: "重点看变化点。",
        judgment_path: "先看结构，再落结论。",
      },
    },
  });

  assert.match(reading.divinationProcess.paiguaOverview, /月建|日|旬空|世爻|应爻/);
  assert.match(reading.divinationProcess.yongshenFocus, /用神|元神/);
  assert.match(reading.divinationProcess.movingLineFocus, /动爻|发动/);
  assert.match(reading.divinationProcess.judgmentPath, /忌神|仇神|月建|旬空/);
});
