import { normalizeLibraryFilename } from "./core-library.js";

export const LIUYAO_STRUCTURED_SOURCES = [
  {
    filename: "六爻装卦断卦手册.md",
    status: "structured_rules",
    domains: ["foundation", "yongshen", "strength", "timing", "career", "approval", "wealth", "relationship", "health", "travel"],
    coverage: [
      "取用神",
      "元神/忌神/仇神",
      "月建/日辰/旬空/月破",
      "回头生克/进退神",
      "常见场景断法",
      "应期判断",
    ],
    note: "已拆成结构化规则表，并直接参与装卦、判断、应期与 prompt 约束。",
  },
];

export const LIUYAO_SEMISTRUCTURED_SOURCES = [
  {
    filename: "《古筮真诠》总论篇-20220410-终版.doc",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength", "examples"],
    coverage: ["古筮框架", "总论", "断卦方法"],
    note: "核心白名单资料，当前主要以检索与 prompt grounding 形式参与。",
  },
  {
    filename: "《古筮真诠》易理篇-20220410-终版.doc",
    status: "core_retrieval",
    domains: ["foundation", "strength", "examples"],
    coverage: ["易理框架", "象理判断"],
    note: "核心白名单资料，尚未拆成程序化规则。",
  },
  {
    filename: "古筮真诠.doc",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength", "examples"],
    coverage: ["古筮规则", "总论/案例"],
    note: "作为补充检索资料使用。",
  },
  {
    filename: "六爻总论.pdf",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength"],
    coverage: ["装卦基础", "六亲世应", "断卦总纲"],
    note: "核心基础资料，当前通过检索与结论 grounding 使用。",
  },
  {
    filename: "六爻知识点总结.pdf",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength", "timing"],
    coverage: ["知识点速查", "口诀整理"],
    note: "偏知识点浓缩，适合继续抽规则。",
  },
  {
    filename: "六爻初级知识.txt",
    status: "core_retrieval",
    domains: ["foundation"],
    coverage: ["基础装卦", "入门概念"],
    note: "适合补装卦校验规则。",
  },
  {
    filename: "六爻分类占验技法王虎应.doc",
    status: "core_retrieval",
    domains: ["career", "project", "approval", "wealth", "relationship", "health", "travel", "lawsuit", "property"],
    coverage: ["分类断法", "题型专项"],
    note: "高价值专项资料，建议优先继续拆成题型规则。",
  },
  {
    filename: "六爻分类预测断语（王虎应）.txt",
    status: "core_retrieval",
    domains: ["career", "project", "approval", "wealth", "relationship", "health", "travel", "lawsuit", "property"],
    coverage: ["断语模板", "分类判断"],
    note: "适合继续抽取问题语义 -> 结论翻译层。",
  },
  {
    filename: "六爻卦象解密王虎应.pdf",
    status: "core_retrieval",
    domains: ["foundation", "examples", "career", "project", "relationship"],
    coverage: ["卦象断法", "象意落点"],
    note: "适合继续内化为卦象主导信号。",
  },
  {
    filename: "王虎应-六爻的技法与运用（整理）.txt",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength", "timing", "career", "project", "approval", "wealth", "relationship", "health", "travel", "lawsuit", "property"],
    coverage: ["技法", "实战运用"],
    note: "适合继续抽程序化判断件。",
  },
  {
    filename: "王虎应-理象思维篇.txt",
    status: "core_retrieval",
    domains: ["foundation", "examples"],
    coverage: ["理象思维", "判断顺序"],
    note: "对提升断语贴卦性有帮助，尚未程序化。",
  },
  {
    filename: "王虎应老师问答录.doc",
    status: "core_retrieval",
    domains: ["examples", "yongshen", "strength", "timing"],
    coverage: ["答疑", "边界判断"],
    note: "适合做规则冲突校验语料。",
  },
  {
    filename: "王虎应－六爻卦例说真（整理）.doc",
    status: "core_retrieval",
    domains: ["examples", "career", "project", "approval", "wealth", "relationship", "health", "travel", "lawsuit", "property"],
    coverage: ["卦例", "实战案例"],
    note: "很适合下一步做案例知识图谱。",
  },
  {
    filename: "王虎应增删卜易评释（整理）.txt",
    status: "core_retrieval",
    domains: ["foundation", "examples", "timing"],
    coverage: ["评释", "增删体系"],
    note: "当前主要作为补充检索资料。",
  },
  {
    filename: "朱辰彬-第二期摇钱古易函授应用班教材.pdf",
    status: "core_retrieval",
    domains: ["foundation", "yongshen", "strength", "timing", "examples"],
    coverage: ["古易教材", "系统框架"],
    note: "适合继续抽系统性规则。",
  },
  {
    filename: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    status: "core_retrieval",
    domains: ["examples", "career", "project", "approval", "wealth", "relationship", "health", "travel", "lawsuit", "property"],
    coverage: ["实战案例", "古筮实战"],
    note: "案例价值高，适合做断卦案例索引。",
  },
  {
    filename: "深海讲义~朱辰彬弟子.docx",
    status: "core_retrieval",
    domains: ["examples", "career", "project", "approval", "wealth"],
    coverage: ["弟子讲义", "实战补充"],
    note: "可作为补充检索来源。",
  },
];

const SOURCE_INDEX = new Map(
  [...LIUYAO_STRUCTURED_SOURCES, ...LIUYAO_SEMISTRUCTURED_SOURCES].map((item) => [
    normalizeLibraryFilename(item.filename),
    item,
  ]),
);

export function lookupLiuyaoKnowledgeSource(filename = "") {
  return SOURCE_INDEX.get(normalizeLibraryFilename(filename)) || null;
}
