export const LIUYAO_KNOWLEDGE_DOMAINS = [
  {
    id: "foundation",
    name: "基础装卦",
    description: "排卦、装卦、纳甲、六亲、六神、卦宫、世应、动变。",
  },
  {
    id: "yongshen",
    name: "用神体系",
    description: "取用神、用神两现、不现取伏、元神忌神仇神。",
  },
  {
    id: "strength",
    name: "旺衰生克",
    description: "月建、日辰、旬空、月破、日破、暗动、回头生克、进退神。",
  },
  {
    id: "timing",
    name: "应期判断",
    description: "何时应、何时成、冲空出空、出月、独发动爻点期。",
  },
  {
    id: "career",
    name: "事业工作",
    description: "换工作、升职、跳槽、主业、副业、岗位去留。",
  },
  {
    id: "project",
    name: "项目合作",
    description: "项目推进、谈判、合作成败、顾虑与阻力。",
  },
  {
    id: "approval",
    name: "审批文书",
    description: "落户、申报、合同、批复、考试、证书、流程审核。",
  },
  {
    id: "wealth",
    name: "财运交易",
    description: "收入、分红、回款、买卖、投资、失财得财。",
  },
  {
    id: "relationship",
    name: "婚恋感情",
    description: "关系推进、复合、对象态度、婚姻吉凶。",
  },
  {
    id: "health",
    name: "疾病健康",
    description: "疾病、用药、医生、近病久病、病势转变。",
  },
  {
    id: "travel",
    name: "出行迁移",
    description: "出行、归期、搬迁、调动、城市方向、行人归期。",
  },
  {
    id: "lawsuit",
    name: "官非诉讼",
    description: "官司、是非、惩罚、纠纷、责任归属。",
  },
  {
    id: "property",
    name: "房宅失物",
    description: "房屋、住宅、租售、失物、家宅事项。",
  },
  {
    id: "examples",
    name: "卦例案例",
    description: "真实断例、讲课记录、答疑和案例对照。",
  },
];

export function listKnowledgeDomainNames() {
  return LIUYAO_KNOWLEDGE_DOMAINS.map((item) => item.name);
}

