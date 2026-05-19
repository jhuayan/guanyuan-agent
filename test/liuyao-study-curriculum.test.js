import test from "node:test";
import assert from "node:assert/strict";

import { buildLiuyaoStudyCurriculum, renderLiuyaoStudyCurriculumMarkdown } from "../src/lib/liuyao-study-curriculum.js";

test("builds liuyao study curriculum from ledger", () => {
  const curriculum = buildLiuyaoStudyCurriculum({
    ledger: {
      domainCoverage: [
        {
          id: "foundation",
          name: "基础装卦",
          description: "装卦基础",
          structured: 1,
          knowledgeCards: 3,
          caseRuleCards: 1,
          core: 3,
          retrievalOnly: 2,
          unavailable: 0,
          maturity: "已有规则骨架+核心资料",
        },
        {
          id: "relationship",
          name: "婚恋感情",
          description: "婚恋断法",
          structured: 0,
          knowledgeCards: 2,
          caseRuleCards: 1,
          core: 2,
          retrievalOnly: 4,
          unavailable: 1,
          maturity: "核心资料待内化",
        },
      ],
      entries: [
        {
          filename: "六爻装卦断卦手册.md",
          domains: ["foundation"],
          absorptionStatus: "structured_rules",
          coreBoost: 26,
          coreRole: "handbook",
          note: "已结构化",
        },
        {
          filename: "六爻分类占验技法王虎应.doc",
          domains: ["relationship"],
          absorptionStatus: "core_retrieval",
          coreBoost: 22,
          coreRole: "rules",
          note: "待内化",
        },
      ],
    },
  });

  assert.equal(curriculum.phases.length, 3);
  assert.equal(curriculum.phases[0].domains[0].id, "foundation");
  assert.ok(curriculum.phases[2].domains.some((item) => item.id === "relationship"));
});

test("renders liuyao study curriculum markdown", () => {
  const markdown = renderLiuyaoStudyCurriculumMarkdown({
    generatedAt: "2026-05-04T00:00:00.000Z",
    totalDomains: 1,
    phases: [
      {
        id: "phase-1",
        name: "规则骨架补完",
        domains: [
          {
            id: "foundation",
            name: "基础装卦",
            maturity: "已有规则骨架+核心资料",
            focus: "继续补装卦规则。当前已沉淀出案例规则卡，下一步应继续把它们反哺成更硬的结构化判断件。",
            structured: 1,
            knowledgeCards: 3,
            caseRuleCards: 1,
            core: 2,
            retrievalOnly: 0,
            unavailable: 0,
            sources: [{ filename: "六爻装卦断卦手册.md", absorptionStatus: "structured_rules", coreRole: "handbook" }],
          },
        ],
      },
      { id: "phase-2", name: "案例体系内化", domains: [] },
      { id: "phase-3", name: "领域断法扩展", domains: [] },
    ],
  });

  assert.match(markdown, /六爻资料内化课程表/);
  assert.match(markdown, /基础装卦/);
  assert.match(markdown, /六爻装卦断卦手册\.md/);
  assert.match(markdown, /案例规则卡/);
});
