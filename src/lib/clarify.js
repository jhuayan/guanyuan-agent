const GENERIC_PATTERNS = [
  /^(我想)?问(一下)?(事业|工作|感情|关系|财运|钱|健康|学业|考试|人际|婚姻|复合|未来)$/,
  /^(事业|工作|感情|关系|财运|健康|学业|考试|人际|婚姻|未来)$/,
  /^(最近|现在|今年|明年)?(怎么样|如何|好不好|顺不顺|行不行)$/,
];

const TOPIC_RULES = [
  {
    id: "job-change",
    patterns: [/换工作|跳槽|辞职|离职|转岗|找工作|offer|求职/],
    type: "事业",
    label: "换工作",
    vagueOptions: [
      "我想看清换工作的时机、主要风险和下一步试探动作",
      "我想判断我想换工作的原因，更来自岗位环境、发展空间，还是自己的期待变化",
      "如果我先不立刻离开，未来 72 小时可以做什么来验证换工作方向",
    ],
    readyOptions: [
      "我更想聚焦换工作的时机和主要风险，而不是直接问要不要走",
      "我想先验证外部机会是否真实适合自己，再决定是否推进换工作",
    ],
  },
  {
    id: "relationship",
    patterns: [/感情|关系|复合|分手|结婚|婚姻|对象|伴侣/],
    type: "感情",
    label: "这段关系",
    vagueOptions: [
      "我想看清这段关系里最需要沟通或面对的真实问题",
      "我想判断自己在这段关系中最需要守住什么边界",
      "我想找到一个低压力的沟通动作，而不是急着给关系下结论",
    ],
    readyOptions: [
      "我更想聚焦这段关系里最关键的误解、期待或边界问题",
      "我想先找到一个能帮助我确认关系现状的小沟通动作",
    ],
  },
  {
    id: "money",
    patterns: [/投资|股票|基金|理财|收入|副业|赚钱|财务|借钱|贷款|加杠杆/],
    type: "财务",
    label: "这个财务选择",
    vagueOptions: [
      "我想看清这个财务选择的主要风险、信息缺口和可控范围",
      "我想判断这次决定是基于现实判断，还是基于焦虑、贪快或不甘心",
      "我想先做一个低风险验证动作，再决定是否投入更多资源",
    ],
    readyOptions: [
      "我更想聚焦这次财务决定的风险边界和信息缺口",
      "我想先确认有哪些现实证据支持这次财务判断，再决定是否行动",
    ],
  },
  {
    id: "study",
    patterns: [/考试|考研|申请|学习|读书|论文|面试|上岸|留学/],
    type: "学业",
    label: "这个学习选择",
    vagueOptions: [
      "我想看清当前学习选择里的主要阻碍和下一步行动",
      "我想判断自己更需要调整方法、节奏，还是目标期待",
      "我想找到一个这周就能验证效果的小学习实验",
    ],
    readyOptions: [
      "我更想聚焦当前学习卡点到底在方法、节奏还是目标选择",
      "我想先找到一个短周期动作，验证这条学习路径是否值得继续投入",
    ],
  },
  {
    id: "health",
    patterns: [/生病|治疗|手术|吃药|诊断|怀孕|身体|健康|症状|检查/],
    type: "健康",
    label: "这件健康问题",
    vagueOptions: [
      "我想梳理这件健康问题里需要确认的专业信息、现实安排和支持资源",
      "我想看清这件事里我能主动照顾自己的部分",
      "我想把担心拆成可确认的信息和需要求助的事项",
    ],
    readyOptions: [
      "我更想聚焦当前最需要确认的信息、支持资源和现实安排",
      "我想先把这件事拆成能问医生、能自我观察和需要外部支持的部分",
    ],
  },
  {
    id: "interpersonal",
    patterns: [/同事|老板|朋友|家人|沟通|冲突|合作|团队|相处|人际/],
    type: "人际",
    label: "这段互动",
    vagueOptions: [
      "我想看清这段互动里我可以主动调整的部分",
      "我想判断当前冲突主要来自事实分歧、期待落差还是边界问题",
      "我想找到一个既保护自己又不激化关系的沟通动作",
    ],
    readyOptions: [
      "我更想聚焦这段互动里最需要被澄清的误解、边界或期待",
      "我想先找到一个能改善沟通质量的小动作，而不是马上求结果",
    ],
  },
];

const DOMAIN_DEFAULTS = {
  事业: {
    label: "这个职业问题",
    vagueOptions: [
      "我想看清当前职业选择里的主要风险和下一步试探动作",
      "我想判断自己卡住的地方更来自环境、角色，还是期待变化",
      "我想知道接下来 72 小时可以做什么来验证职业方向",
    ],
    readyOptions: [
      "我更想聚焦这个职业问题里的风险、资源和下一步动作",
      "我想先找到一个现实验证动作，而不是马上逼自己做最终决定",
    ],
  },
  感情: {
    label: "这段关系",
    vagueOptions: [
      "我想看清这段关系里最需要沟通或面对的真实问题",
      "我想判断自己最在意的是关系走向、边界，还是行动选择",
      "我想找到一个低压力的沟通动作，而不是急着下结论",
    ],
    readyOptions: [
      "我更想聚焦这段关系里最关键的期待、边界或误解",
      "我想先找到一个能帮助我确认关系现状的小动作",
    ],
  },
  财务: {
    label: "这个财务问题",
    vagueOptions: [
      "我想看清这个财务问题的主要风险、信息缺口和可控范围",
      "我想判断这次决定是基于现实判断，还是基于焦虑和冲动",
      "我想先做一个低风险验证动作，再决定是否投入更多资源",
    ],
    readyOptions: [
      "我更想聚焦这个财务问题的风险边界和信息缺口",
      "我想先确认有哪些现实证据支持这次判断，再决定是否行动",
    ],
  },
  学业: {
    label: "这个学习问题",
    vagueOptions: [
      "我想看清当前学习问题里的主要阻碍和下一步行动",
      "我想判断自己更需要调整方法、节奏，还是目标期待",
      "我想找到一个这周就能验证效果的小学习实验",
    ],
    readyOptions: [
      "我更想聚焦这个学习问题里最关键的卡点和现实反馈",
      "我想先找到一个短周期动作，验证这条路径是否值得继续投入",
    ],
  },
  健康: {
    label: "这件健康问题",
    vagueOptions: [
      "我想梳理这件健康问题里需要确认的信息、支持资源和现实安排",
      "我想看清这件事里我能主动照顾自己的部分",
      "我想把担心拆成可确认的信息和需要求助的事项",
    ],
    readyOptions: [
      "我更想聚焦当前最需要确认的信息、支持资源和现实安排",
      "我想先把担心拆成能确认、能行动和需要求助的部分",
    ],
  },
  人际: {
    label: "这段互动",
    vagueOptions: [
      "我想看清这段互动里我可以主动调整的部分",
      "我想判断当前冲突主要来自事实分歧、期待落差还是边界问题",
      "我想找到一个既保护自己又不激化关系的沟通动作",
    ],
    readyOptions: [
      "我更想聚焦这段互动里最需要被澄清的误解、边界或期待",
      "我想先找到一个能改善沟通质量的小动作，而不是马上求结果",
    ],
  },
  其他: {
    label: "这个问题",
    vagueOptions: [
      "我想看清这个问题里最关键的风险、资源和下一步行动",
      "我想判断自己真正纠结的是结果、风险，还是行动选择",
      "我想先找到一个低风险验证动作，而不是马上做最终决定",
    ],
    readyOptions: [
      "我更想聚焦这个问题里最关键的风险、资源和下一步动作",
      "我想先做一个现实验证，再决定是否继续推进这个问题",
    ],
  },
};

export function buildClarification(question, type = "其他", risk = { highRisk: false }) {
  const normalized = question.trim();
  const context = inferClarifyContext(normalized, type);

  if (!normalized) {
    return {
      status: "empty",
      title: "Agent 建议先澄清",
      message: "先写下你想问的事。问题越具体，卦象越容易成为有用的反思入口。",
      options: context.vagueOptions.slice(0, 2),
    };
  }

  if (risk.highRisk) {
    return {
      status: "risk",
      title: "建议改写为可控问题",
      message: `「${context.label}」涉及较高现实风险，不适合让卦象直接替你做决定。更适合先澄清信息、风险和支持资源。`,
      options: [
        `我想先梳理关于${context.label}需要确认的专业信息、现实证据和支持资源`,
        `我想把${context.label}拆成信息收集、风险评估和低风险下一步`,
        `我想看清自己在${context.label}里当前能控制的部分，同时保留寻求专业帮助的空间`,
      ],
    };
  }

  if (isVagueQuestion(normalized)) {
    return {
      status: "needs-clarification",
      title: "Agent 建议先澄清",
      message: `围绕「${context.label}」，当前问题还比较宽。建议先收束成一个可观察、可行动的问题，再起卦。`,
      options: context.vagueOptions,
    };
  }

  return {
    status: "ready",
    title: "问题已经可以起卦",
    message: `我已经识别到你在问「${context.label}」。你可以直接起卦，也可以先把问题再收窄一层。`,
    options: context.readyOptions,
  };
}

export function isVagueQuestion(question) {
  const normalized = question.trim();
  if (normalized.length <= 6) return true;
  return GENERIC_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function inferClarifyContext(question, type = "其他") {
  const matched = TOPIC_RULES.find((rule) => rule.patterns.some((pattern) => pattern.test(question)));
  if (matched) return matched;
  return DOMAIN_DEFAULTS[type] || DOMAIN_DEFAULTS.其他;
}
