import { LIUYAO_CASE_RULE_CARDS } from "./liuyao-case-rule-cards.js";

export const LIUYAO_KNOWLEDGE_CARDS = [
  {
    id: "foundation-one-matter-one-cast",
    domain: "foundation",
    title: "一事一卦",
    statement: "同一卦先围绕一个明确问题来断，不混问、不并问，避免用神漂移。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "foundation-line-order",
    domain: "foundation",
    title: "爻位顺序",
    statement: "六次摇卦自下而上记录，先定阴阳动静，再定主卦、变卦与动爻。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "foundation-mounting-sequence",
    domain: "foundation",
    title: "装卦顺序",
    statement: "先定主卦、变卦、卦宫与世应，再纳甲、装六亲六神，最后才进入吉凶判断。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "foundation-world-response-before-verdict",
    domain: "foundation",
    title: "世应先看立场",
    statement: "世爻先看自己，应爻先看对方或对象，先分清立场再谈成败，不可混断。",
    source: "六爻总论.pdf",
    weight: 8,
  },
  {
    id: "yongshen-select-first",
    domain: "yongshen",
    title: "先取用神",
    statement: "断卦第一步先定用神，再看元神、忌神、仇神，不能先凭卦名下结论。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "yongshen-hidden-appears",
    domain: "yongshen",
    title: "用神不现看伏神",
    statement: "卦中不用神时，到本宫首卦找伏神；伏神得生扶可用，受制空破则难显。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "yongshen-duplicate-priority",
    domain: "yongshen",
    title: "用神两现择一",
    statement: "用神两现时，优先看发动、临世应、离世应近、旺相得生扶者，不可两爻并断。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "yongshen-helper-chain",
    domain: "yongshen",
    title: "元忌仇神链条",
    statement: "生用神者为元神，克用神者为忌神，生忌神或克元神者为仇神，判断时要看整条生克链。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "strength-month-day-first",
    domain: "strength",
    title: "先看月建日辰",
    statement: "旺衰先看月建、再看日辰；月建掌月权，日辰可直接生克冲起诸爻。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "strength-void-real-false",
    domain: "strength",
    title: "旬空真假",
    statement: "旺相逢空为假空，出空仍可发力；休囚逢空为真空，眼下多有名无实。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "strength-transform-effects",
    domain: "strength",
    title: "回头生克",
    statement: "动化回头生、化进神多增力；动化回头克、化退神、化绝、化破多减力。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "strength-hidden-move",
    domain: "strength",
    title: "暗动与日破",
    statement: "静爻旺相被日冲多作暗动，静爻休囚被日冲多作日破，二者不可混看。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "strength-month-break",
    domain: "strength",
    title: "月破先弱后复",
    statement: "月破之爻当月无力，先看出月或逢合后再恢复，不宜在月破当下强判有成。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "timing-signal-priority",
    domain: "timing",
    title: "应期先看硬信号",
    statement: "应期优先看出空、出月、冲墓、动爻点期、伏神透出等硬信号，信号不硬时不强报月份。",
    source: "六爻装卦断卦手册.md",
    weight: 10,
  },
  {
    id: "timing-moving-line-month",
    domain: "timing",
    title: "独发动爻点期",
    statement: "独发卦多看动爻地支对应的月日；独静卦则看独静爻或用神对应时点。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "timing-void-release",
    domain: "timing",
    title: "旬空出空",
    statement: "用神逢空，常先看冲空、出空之时；未出空前多主事情悬着、难坐实。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "timing-hidden-release",
    domain: "timing",
    title: "伏神透出看时点",
    statement: "用神伏藏时，先看飞神何时被冲开、伏神何时得生扶，未透前不轻断立成。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "timing-release-before-point-month",
    domain: "timing",
    title: "先解锁再点月",
    statement: "应期多信号并见时，先看出空、出月、冲开飞神、伏神透出这类解锁信号，再看独发动爻点月；未解锁前，点月多只是起念或转机，不宜直接认成落地月。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 9,
  },
  {
    id: "examples-project-resistance",
    domain: "examples",
    title: "项目先看阻力落点",
    statement: "合作、项目、谈判类问题，往往先看官鬼、世应与兄弟爻是否形成阻力与顾虑，再判断成败。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 8,
  },
  {
    id: "examples-case-before-translation",
    domain: "examples",
    title: "先断卦后翻译",
    statement: "卦例判断时先忠实按卦象落结论，再翻译成人话，不可先有现实偏好再回头修卦。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 9,
  },
  {
    id: "examples-compare-real-outcome",
    domain: "examples",
    title: "案例要对照结果",
    statement: "卦例学习要看后来真实结果与断语是否一致，不能只摘一句像样的话当规则。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 8,
  },
  {
    id: "examples-approval-document",
    domain: "approval",
    title: "审批看父母文书",
    statement: "申报、审批、证书、合同、落户等，多先取父母爻为用神，再看文书是否得生扶、是否逢空破。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "examples-career-official-line",
    domain: "career",
    title: "工作看官鬼",
    statement: "换工作、岗位、升迁、职业压力，多先围绕官鬼爻看职位、制度、上级和责任压力，再配合世应判断自己能否承接。",
    source: "六爻装卦断卦手册.md",
    weight: 9,
  },
  {
    id: "examples-wealth-wife-wealth-line",
    domain: "wealth",
    title: "财运看妻财",
    statement: "收入、回款、分红、买卖等，通常先取妻财爻；若兄弟旺动或忌神牵制，多示分利、竞争或钱难落袋。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 9,
  },
  {
    id: "examples-relationship-world-response",
    domain: "relationship",
    title: "感情重世应",
    statement: "感情婚恋先看世应是否相生相克，再看用神是否生世、克世或偏向应方。",
    source: "六爻装卦断卦手册.md",
    weight: 8,
  },
  {
    id: "career-case-move-not-equal-resign-now",
    domain: "career",
    title: "能动不等于立刻辞",
    statement: "工作类卦若职位承接有路、但世爻仍受牵制，多主可以动念和试探，不等于眼下就适合马上裸辞。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 8,
  },
  {
    id: "project-brothers-block-agreement",
    domain: "project",
    title: "项目先看兄弟阻力",
    statement: "项目合作若兄弟爻旺动，常主同层竞争、资源分利、意见掣肘，先看这些阻力能否化解，再谈能否落地。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "project-world-response-settlement",
    domain: "project",
    title: "合作看世应承接",
    statement: "合作题除看官鬼外，还要看世应是否相生相合；世应相冲相克，多主条件难谈拢或顾虑未消。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "approval-parents-doc-flow",
    domain: "approval",
    title: "审批先看父母爻",
    statement: "审批、批文、合同、证照、落户等，多以父母爻为主，看文书流程能否坐实，再看官鬼与世应配合。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 9,
  },
  {
    id: "approval-empty-break-delays",
    domain: "approval",
    title: "空破多主拖延",
    statement: "父母爻逢空、月破、伏而不透时，常主材料未坐实、流程反复、批复时间后延，不宜轻断马上下来。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "approval-case-oral-loosen-not-equal-final-approval",
    domain: "approval",
    title: "松动不等于真批下",
    statement: "审批应期里先出现口头松动或内部通过，不等于正式批下；常要等父母爻出空、出月或批文坐实，结果才算落地。",
    source: "朱辰彬内部讲座六爻实战古筮真诠实战（728页）.pdf",
    weight: 8,
  },
  {
    id: "wealth-brothers-split-profit",
    domain: "wealth",
    title: "兄弟旺则分利",
    statement: "财题中兄弟爻旺动，常主分钱、竞争、成本增加或利润被分走，见财不等于财能落袋。",
    source: "六爻分类预测断语（王虎应）.txt",
    weight: 8,
  },
  {
    id: "wealth-parents-hold-money",
    domain: "wealth",
    title: "父母爻可卡回款",
    statement: "回款、分红、合同款若父母爻牵制财爻，常主流程、单据、合约条款卡住钱款兑现。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "relationship-official-or-wealth-define-role",
    domain: "relationship",
    title: "先分男女用神",
    statement: "感情题先分自己与对象，再依男女或关系定位取官鬼、妻财或应爻，不可只看世应一句带过。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "relationship-empty-or-conflict-cooldown",
    domain: "relationship",
    title: "空冲多主心气不定",
    statement: "感情里用神逢空、世应相冲或兄弟爻扰，多主态度摇摆、顾虑未消、关系难以马上坐实。",
    source: "王虎应老师问答录.doc",
    weight: 8,
  },
  {
    id: "relationship-case-brother-not-only-third-party",
    domain: "relationship",
    title: "兄弟爻未必就是第三者",
    statement: "感情题里兄弟爻旺动，不必急断成第三者，也常主朋友、家人、时间安排或现实掣肘在搅局。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "health-near-long-illness-different",
    domain: "health",
    title: "近病久病分开断",
    statement: "疾病题先分近病还是久病，近病重官鬼与子孙，久病更看元气、空破与回头克，不可一套话通断。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "health-doctor-medicine-parents",
    domain: "health",
    title: "医药看父母子孙",
    statement: "看医生、药物、检查与治疗方案时，父母爻多主医嘱文书，子孙爻多主药效缓解，要分层判断。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 8,
  },
  {
    id: "health-case-plan-set-not-equal-effect-visible",
    domain: "health",
    title: "方案已定不等于马上见效",
    statement: "健康治疗题里，父母爻先稳住方案，不等于子孙爻马上起效；方案落定和身体见效，往往是两层时间。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 7,
  },
  {
    id: "travel-return-date-moving-line",
    domain: "travel",
    title: "出行归期看动处",
    statement: "出行、调动、归期题常看用神与动爻落点，世应若冲合明显，可直接提示行程变动或归来节点。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "travel-direction-palace-element",
    domain: "travel",
    title: "迁移兼看方位",
    statement: "迁移、城市、方向题除了看成败，还要结合卦宫、五行与动变方向，看哪里更生扶自己。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "travel-case-schedule-shadow-not-yet-settled",
    domain: "travel",
    title: "行程有影不等于已坐实",
    statement: "归期、改期、调动题里，用神逢空、世应相冲或动而回头克时，常主行程口头有影，实际仍未最终坐实。",
    source: "王虎应老师问答录.doc",
    weight: 8,
  },
  {
    id: "lawsuit-official-line-main-axis",
    domain: "lawsuit",
    title: "官非先看官鬼",
    statement: "官司、处罚、责任追究多先看官鬼爻，再看世应谁受克、父母证据是否得力，不可只凭情绪断输赢。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "lawsuit-parents-evidence-matters",
    domain: "lawsuit",
    title: "父母爻主证据文书",
    statement: "官非题父母爻常主证据、文书、合同、记录；父母爻弱空破时，多主证据链不稳或手续有缺口。",
    source: "王虎应老师问答录.doc",
    weight: 8,
  },
  {
    id: "lawsuit-case-right-without-proof-not-enough",
    domain: "lawsuit",
    title: "有理无凭也难占优",
    statement: "官非题里世应旺衰与父母证据要一起看；就算自己有理，若证据链弱空破，眼下也未必能占上风。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 8,
  },
  {
    id: "property-house-look-parents",
    domain: "property",
    title: "房宅先看父母爻",
    statement: "房屋、住宅、租售、产权、家宅安宁，多先看父母爻与卦宫，再分吉凶与能否落定。",
    source: "六爻分类占验技法王虎应.doc",
    weight: 9,
  },
  {
    id: "property-lost-item-look-child-wealth",
    domain: "property",
    title: "失物要分财与子孙",
    statement: "失物题先分失的是财物、证件还是杂物，再看妻财或子孙是否被冲、被合、入墓，方向和找回概率都不同。",
    source: "王虎应－六爻卦例说真（整理）.doc",
    weight: 8,
  },
  {
    id: "property-case-house-force-not-equal-peaceful-living",
    domain: "property",
    title: "能成不等于住得安稳",
    statement: "房宅题里父母爻得力，常只说明事情能成；若卦宫相冲或世爻受制，仍可能出现能住、但住得不安稳的结果。",
    source: "王虎应-六爻的技法与运用（整理）.txt",
    weight: 7,
  },
  ...LIUYAO_CASE_RULE_CARDS,
];

const QUESTION_DOMAIN_RULES = [
  { domain: "career", pattern: /换工作|跳槽|离职|辞职|升职|主业|副业|岗位|工作/u },
  { domain: "project", pattern: /项目|合作|谈判|签约|老师|教练式|客户/u },
  { domain: "approval", pattern: /审批|获批|批复|申报|落户|积分|证书|合同|文书|考试/u },
  { domain: "wealth", pattern: /财|分红|回款|收入|买卖|奖金|回款|投资/u },
  { domain: "relationship", pattern: /感情|关系|对象|婚|复合|伴侣/u },
  { domain: "health", pattern: /病|健康|治疗|身体|手术|用药/u },
  { domain: "travel", pattern: /出行|归期|行程|搬迁|调动|城市|去哪|方向/u },
  { domain: "lawsuit", pattern: /官司|诉讼|纠纷|仲裁|责任|处罚/u },
  { domain: "property", pattern: /房|屋|住宅|租房|卖房|失物|家宅|遗失|丢失|找回|证件/u },
];

export function detectKnowledgeDomains({ question = "", type = "" } = {}) {
  const text = `${question || ""} ${type || ""}`;
  const domains = new Set(["foundation", "yongshen", "strength"]);

  if (/时间|何时|几月|多久|何年|归期|获批/.test(text)) domains.add("timing");
  if (/案例|卦例|实战/.test(text)) domains.add("examples");

  for (const rule of QUESTION_DOMAIN_RULES) {
    if (rule.pattern.test(text)) domains.add(rule.domain);
  }

  return Array.from(domains);
}

export function selectKnowledgeCards({ question = "", type = "", limit = 8 } = {}) {
  const domains = detectKnowledgeDomains({ question, type });
  const domainOrder = orderDomains(domains);
  const promptText = `${question || ""} ${type || ""}`;
  const prefersExamples = /案例|卦例|实战|断法|怎么裁|如何裁/u.test(promptText);
  const selectionOrder = orderSelectionDomains(domainOrder, promptText);
  const domainBuckets = new Map(
    domainOrder.map((domain) => [
      domain,
      LIUYAO_KNOWLEDGE_CARDS
        .filter((card) => card.domain === domain)
        .sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN")),
    ]),
  );

  const chosen = [];
  const chosenIds = new Set();

  for (const domain of selectionOrder) {
    const first = domainBuckets.get(domain)?.[0];
    if (first && !chosenIds.has(first.id) && chosen.length < limit) {
      chosen.push(first);
      chosenIds.add(first.id);
    }
  }

  const overflow = Array.from(domainBuckets.values())
    .flat()
    .filter((card) => !chosenIds.has(card.id))
    .sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN"));

  for (const card of overflow) {
    if (chosen.length >= limit) break;
    chosen.push(card);
    chosenIds.add(card.id);
  }

  const specialtyDomains = domainOrder.filter(
    (domain) => !["foundation", "yongshen", "strength", "timing", "examples"].includes(domain),
  );
  const hasSpecialtyCaseLearned = chosen.some(
    (card) => specialtyDomains.includes(card.domain) && isLearnedFromCasesCard(card),
  );
  if (!hasSpecialtyCaseLearned && specialtyDomains.length) {
    const candidate = LIUYAO_KNOWLEDGE_CARDS
      .filter((card) => specialtyDomains.includes(card.domain) && isLearnedFromCasesCard(card))
      .sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN"))[0];

    if (candidate) {
      const replaceIndex = chosen.findIndex((card) =>
        !specialtyDomains.includes(card.domain) && !["timing"].includes(card.domain),
      );
      if (replaceIndex >= 0) {
        chosen.splice(replaceIndex, 1, candidate);
      } else if (chosen.length < limit) {
        chosen.push(candidate);
      } else {
        chosen[chosen.length - 1] = candidate;
      }
    }
  }

  if (prefersExamples && domainOrder.includes("examples")) {
    const selectedExampleCount = chosen.filter((card) => card.domain === "examples").length;
    if (selectedExampleCount < Math.min(2, limit)) {
      const exampleCandidates = LIUYAO_KNOWLEDGE_CARDS
        .filter((card) => card.domain === "examples" && !chosenIds.has(card.id))
        .sort((a, b) => b.weight - a.weight || a.title.localeCompare(b.title, "zh-Hans-CN"));
      for (const candidate of exampleCandidates) {
        if (chosen.filter((card) => card.domain === "examples").length >= Math.min(2, limit)) break;
        const replaceIndex = chosen.findIndex((card) => card.domain !== "examples");
        if (replaceIndex >= 0) {
          chosenIds.delete(chosen[replaceIndex].id);
          chosen.splice(replaceIndex, 1, candidate);
          chosenIds.add(candidate.id);
        } else if (chosen.length < limit) {
          chosen.push(candidate);
          chosenIds.add(candidate.id);
        }
      }
    }
  }

  return uniqueCards(chosen);
}

export function summarizeKnowledgeCards(cards = []) {
  const grouped = new Map();
  for (const card of cards) {
    if (!grouped.has(card.domain)) grouped.set(card.domain, []);
    grouped.get(card.domain).push({
      title: card.title,
      statement: card.statement,
      source: card.source,
    });
  }
  return Array.from(grouped.entries()).map(([domain, items]) => ({
    domain,
    count: items.length,
    items,
  }));
}

export function orderDomains(domains = []) {
  const priority = {
    foundation: 100,
    yongshen: 95,
    strength: 90,
    timing: 85,
    examples: 80,
    career: 70,
    project: 70,
    approval: 70,
    wealth: 70,
    relationship: 70,
    health: 70,
    travel: 70,
    lawsuit: 70,
    property: 70,
  };

  return Array.from(new Set(domains)).sort(
    (a, b) => (priority[b] ?? 0) - (priority[a] ?? 0) || a.localeCompare(b, "zh-Hans-CN"),
  );
}

function isLearnedFromCasesCard(card) {
  return /case-|案例|卦例|问答录|实战/u.test(`${card.id} ${card.source}`);
}

function orderSelectionDomains(domains = [], text = "") {
  const prefersExamples = /案例|卦例|实战|断法|怎么裁|如何裁/u.test(text);
  const specialty = domains.filter((domain) => !["foundation", "yongshen", "strength", "timing", "examples"].includes(domain));
  const timing = domains.filter((domain) => domain === "timing");
  const base = domains.filter((domain) => ["foundation", "yongshen", "strength"].includes(domain));
  const examples = domains.filter((domain) => domain === "examples");
  return prefersExamples ? [...examples, ...specialty, ...timing, ...base] : [...specialty, ...timing, ...base, ...examples];
}

function uniqueCards(cards = []) {
  const seen = new Set();
  return cards.filter((card) => {
    if (seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
}
