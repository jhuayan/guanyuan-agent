import {
  LIUYAO_HANDBOOK_RULES,
  findConflictPriorityFocus,
  findPreferredYongshen,
  findStageProgressionFocus,
  findTimingPriorityFocus,
} from "../data/liuyao-handbook-rules.js";
import { detectKnowledgeDomains, orderDomains, selectKnowledgeCards, summarizeKnowledgeCards } from "../data/liuyao-knowledge-cards.js";
import { deriveCaseRules, selectCaseIndex, summarizeCaseIndex, summarizeCaseRules } from "../data/liuyao-case-index.js";

export function buildHandbookGuidance({ question = "", type = "", lines = [] } = {}) {
  const preferredYongshen = findPreferredYongshen(question || type);
  const scenario = findRelevantScenario(question, type);
  const knowledgeDomains = detectKnowledgeDomains({ question, type });
  const knowledgeFocusOrder = orderDomains(knowledgeDomains);
  const knowledgeCards = selectKnowledgeCards({ question, type });
  const knowledgeDigest = summarizeKnowledgeCards(knowledgeCards);
  const caseIndex = selectCaseIndex({ question, type });
  const caseDigest = summarizeCaseIndex(caseIndex);
  const caseRules = deriveCaseRules({ question, type });
  const caseRuleDigest = summarizeCaseRules(caseRules);
  const stageProgression = findStageProgressionFocus(`${question || ""} ${type || ""}`);
  const timingProgression = findTimingPriorityFocus(`${question || ""} ${type || ""}`);
  const conflictPriority = findConflictPriorityFocus(`${question || ""} ${type || ""}`);

  return {
    preferred_yongshen: preferredYongshen,
    judgment_sequence: LIUYAO_HANDBOOK_RULES.workflow.slice(),
    strength_checks: [
      ...LIUYAO_HANDBOOK_RULES.strengthSignals.monthBuild.slice(0, 2),
      ...LIUYAO_HANDBOOK_RULES.strengthSignals.dayBuild.slice(0, 2),
      LIUYAO_HANDBOOK_RULES.strengthSignals.xunkong[0],
      LIUYAO_HANDBOOK_RULES.strengthSignals.movingLine[0],
    ],
    relationship_roles: LIUYAO_HANDBOOK_RULES.relationshipRoles.map((item) => ({
      role: item.role,
      definition: item.definition,
    })),
    knowledge_domains: knowledgeDomains,
    knowledge_focus_order: knowledgeFocusOrder,
    knowledge_cards: knowledgeCards.map((card) => ({
      id: card.id,
      domain: card.domain,
      title: card.title,
      statement: card.statement,
      source: card.source,
      learned_from_cases: /case-|案例|卦例|问答录|实战/u.test(card.id + card.source),
    })),
    knowledge_digest: knowledgeDigest,
    case_index: caseIndex.map((entry) => ({
      id: entry.id,
      domains: entry.domains,
      title: entry.title,
      cue: entry.cue,
      lesson: entry.lesson,
      source: entry.source,
    })),
    case_digest: caseDigest,
    case_rules: caseRules,
    case_rule_digest: caseRuleDigest,
    timing_progression: timingProgression,
    stage_progression: stageProgression,
    conflict_priority: conflictPriority,
    scenario_focus: scenario,
    line_count: Array.isArray(lines) ? lines.length : 0,
  };
}

function findRelevantScenario(question, type) {
  const text = `${question || ""} ${type || ""}`;
  if (/病|健康|治疗|身体/.test(text)) return ruleByTopic("疾病");
  if (/婚|感情|关系|对象|复合/.test(text)) return ruleByTopic("婚姻");
  if (/考试|成绩|落户|积分|证书|申报/.test(text)) return ruleByTopic("考试");
  if (/财|分红|创业|买卖|收入|项目/.test(text)) return ruleByTopic("财运");
  if (/出行|归期|集中办公|推迟|行程/.test(text)) return ruleByTopic("出行/行人");
  return null;
}

function ruleByTopic(topic) {
  const item = LIUYAO_HANDBOOK_RULES.scenarioRules.find((entry) => entry.topic === topic);
  if (!item) return null;
  return {
    topic: item.topic,
    rules: item.rules.slice(0, 3),
  };
}
