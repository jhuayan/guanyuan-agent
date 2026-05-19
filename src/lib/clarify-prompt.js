import { detectRisk } from "./safety.js";

export function buildClarifyPromptPackage({ question, type = "其他" }) {
  const risk = detectRisk(question);
  const context = {
    question,
    type,
    safety: risk,
  };

  return {
    version: "clarify-prompt-v1",
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "developer", content: developerPrompt() },
      { role: "user", content: userPrompt(context) },
    ],
    context,
    expected_schema: expectedSchema(),
  };
}

function systemPrompt() {
  return [
    "你是一个以《周易》六爻起卦为基础，并结合教练式沟通的文化反思 Agent。",
    "你的当前任务不是解卦，而是帮助用户在起卦前把问题澄清得更具体、更可行动。",
    "你不能替用户做决定，也不能输出宿命式、绝对化表达。",
    "涉及医疗、法律、投资、心理健康等高风险问题时，要引导用户改写成信息收集、风险评估和支持资源相关的问题。",
  ].join("\n");
}

function developerPrompt() {
  return [
    "输出必须是 JSON，不要输出 Markdown。",
    "只允许使用以下顶层键名：status、title、message、options。",
    "options 必须是数组，数组每一项使用 {\"text\":\"...\"}。",
    "请基于用户原始问题，生成 2 到 3 条紧贴原问题的澄清改写建议。",
    "改写建议必须能直接作为定问使用，语气自然，不要泛泛而谈。",
    "如果问题已经较具体，也可以继续帮助用户再收窄一层，而不是重复原句。",
    "message 要简短，说明你识别到用户真正想问的焦点是什么。",
    "请优先返回与 expected_schema 完全匹配的 JSON 对象，不要改用中文键名。",
  ].join("\n");
}

function userPrompt(context) {
  return JSON.stringify(
    {
      task: "请基于以下问题，生成起卦前的澄清建议。",
      context,
      output_contract: {
        required_top_level_keys: ["status", "title", "message", "options"],
        options_item_shape: { text: "string" },
      },
    },
    null,
    2
  );
}

function expectedSchema() {
  return {
    status: "empty | needs-clarification | ready | risk",
    title: "string",
    message: "string",
    options: [{ text: "string" }],
  };
}
