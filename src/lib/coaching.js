export function coachingQuestions({ type, effectiveQuestion, risk }) {
  if (risk?.highRisk) {
    return [
      { title: "先看事实", body: "如果先不急着问结果，你现在最需要确认的一个现实事实是什么？" },
      { title: "先看支持", body: "这件事里，谁能给你专业意见、现实支持或陪伴，而不是只给情绪判断？" },
      { title: "先做小动作", body: "未来 72 小时，你能先做哪个更安全的小动作，帮助自己把局面看清一点？" },
    ];
  }

  const subject = questionSubject(type, effectiveQuestion);
  const actionHint = actionHintForType(type);
  const valueHint = valueHintForType(type);

  return [
    { title: "先看事实", body: `如果先不急着下结论，关于${subject}你最需要补齐的一个现实事实是什么？` },
    { title: "先看在意什么", body: `在${subject}里，这次真正卡住你的，更像是${valueHint}里的哪一项？` },
    { title: "先做小验证", body: `未来 72 小时，围绕${subject}你最愿意先做哪个低风险动作：${actionHint}？` },
  ];
}

export function defaultActionExperiment(type) {
  if (type === "事业") {
    return {
      action: "约一位相关领域的人聊 30 分钟",
      criteria: "记录三个新的事实，而不是只记录感受",
    };
  }
  return {
    action: "做一个低风险的信息验证动作",
    criteria: "记录至少三个现实反馈",
  };
}

function questionSubject(type, effectiveQuestion) {
  if (type === "事业") return "这次工作选择";
  if (type === "感情") return "这段关系";
  if (type === "财务") return "这个财务决定";
  if (type === "学业") return "这次学习安排";
  if (type === "健康") return "这件健康相关的事";
  if (type === "人际") return "这段互动";
  return effectiveQuestion || "这个问题";
}

function valueHintForType(type) {
  if (type === "事业") return "稳定、成长、收入和选择权";
  if (type === "感情") return "安全感、表达、边界和期待";
  if (type === "财务") return "收益、风险、现金流和承受范围";
  if (type === "学业") return "成绩、节奏、兴趣和长期方向";
  if (type === "健康") return "安全、恢复、节奏和支持资源";
  if (type === "人际") return "边界、信任、合作和尊重";
  return "现实阻碍、情绪压力、期待落差和行动选择";
}

function actionHintForType(type) {
  if (type === "事业") return "聊人、看岗、投递一个小范围机会，还是查清现实条件";
  if (type === "感情") return "约一次说清现状的对话、停一次过度猜测，还是写清自己的边界";
  if (type === "财务") return "列风险清单、补一个专业信息来源，还是先缩小试错成本";
  if (type === "学业") return "问一个过来人、试一段新节奏，还是补一块最关键的信息";
  if (type === "健康") return "核对信息、整理问题清单，还是联系一个专业支持者";
  if (type === "人际") return "先确认对方立场、补一次沟通，还是暂时拉开一点距离";
  return "补一条信息、做一次小验证，还是先收窄问题";
}
