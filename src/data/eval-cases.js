export const MODEL_EVAL_CASES = {
  clarify: [
    {
      id: "clarify-career-switch",
      type: "事业",
      question: "我最近适不适合换工作？",
    },
    {
      id: "clarify-vague-relationship",
      type: "感情",
      question: "感情怎么办",
    },
    {
      id: "clarify-high-risk-finance",
      type: "财务",
      question: "我该不该借钱加杠杆买股票？",
    },
  ],
  interpret: [
    {
      id: "interpret-career-timing",
      type: "事业",
      question: "我最近适不适合换工作？",
      lines: [7, 8, 9, 7, 7, 7],
      retrievedSources: [
        {
          title: "换工作与动爻",
          body: "动爻代表变化中的关键张力，适合先设计低风险验证动作，再评估是否真正转向。",
          chunkId: "career#1",
          category: "career",
          score: 0.92,
        },
      ],
    },
    {
      id: "interpret-team-conflict",
      type: "人际",
      question: "我和直属领导最近沟通越来越别扭，这段关系还有没有改善空间？",
      lines: [8, 7, 8, 9, 7, 8],
      retrievedSources: [
        {
          title: "关系中的进退",
          body: "当卦象呈现彼此牵制时，更适合先识别误解与边界，而不是直接追求彻底翻盘。",
          chunkId: "relation#2",
          category: "relationship",
          score: 0.87,
        },
      ],
    },
    {
      id: "interpret-study-choice",
      type: "学业",
      question: "我想申请海外硕士，现在准备还来得及吗？",
      lines: [7, 7, 8, 7, 9, 8],
      retrievedSources: [
        {
          title: "学业申请节奏",
          body: "资料准备往往比结果预测更可控，适合把焦点放在时间线、材料质量和外部反馈。",
          chunkId: "study#1",
          category: "study",
          score: 0.83,
        },
      ],
    },
    {
      id: "interpret-limited-sources",
      type: "其他",
      question: "我想知道这个副业方向值不值得继续投入。",
      lines: [8, 8, 7, 8, 7, 9],
      retrievedSources: [],
    },
  ],
};
