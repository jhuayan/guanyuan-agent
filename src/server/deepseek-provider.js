import { parseClarifyModelOutput } from "../lib/clarify-response.js";
import { parseModelJSON } from "../lib/llm-response.js";
import { isClarifyPromptPackage, validateOutputForPrompt } from "./prompt-contract.js";

const DEFAULT_BASE_URL = "https://api.deepseek.com";

export function buildDeepSeekChatRequest(promptPackage, config) {
  return {
    model: config.model,
    messages: promptPackage.messages.map((message) => ({
      role: message.role === "developer" ? "system" : message.role,
      content: message.content,
    })),
    temperature: 0.4,
    stream: false,
    response_format: {
      type: "json_object",
    },
  };
}

export async function callDeepSeekChatCompletions(promptPackage, config, fetchImpl = globalThis.fetch) {
  if (!config.apiKey) {
    throw createProviderError(503, "DEEPSEEK_API_KEY is required for the DeepSeek provider.");
  }
  if (!fetchImpl) {
    throw createProviderError(500, "fetch is required for the DeepSeek provider.");
  }

  const baseUrl = config.baseUrl || DEFAULT_BASE_URL;
  const response = await fetchImpl(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal: timeoutSignal(config.timeoutMs),
    body: JSON.stringify(buildDeepSeekChatRequest(promptPackage, config)),
  });

  if (!response.ok) {
    const body = await response.text();
    throw createProviderError(response.status, `DeepSeek API request failed: ${body}`);
  }

  const data = await response.json();
  const rawOutput = extractDeepSeekOutputJSON(data);
  const output = isClarifyPromptPackage(promptPackage)
    ? normalizeDeepSeekClarifyOutput(rawOutput)
    : normalizeDeepSeekInterpretOutput(rawOutput);
  return validateOutputForPrompt(promptPackage, output);
}

export function extractDeepSeekOutputJSON(response) {
  const content = response.choices?.[0]?.message?.content;
  if (!content) {
    throw createProviderError(502, "DeepSeek response did not include message content.");
  }
  return parseModelJSON(content);
}

export function normalizeDeepSeekInterpretOutput(output) {
  const overview = output["卦象概览"] || {};
  const source = output["资料依据"] || output.source_basis || {};
  const interpretation = output["问题解读"] || {};
  const process = output["断卦过程"] || output.divination_process || {};
  const action = output["行动实验"] || output.action_experiment || {};
  const questions = output["教练式追问"] || output.coaching_questions || [];

  return {
    hexagram_summary: normalizeHexagramSummary(output.hexagram_summary, overview),
    divination_process: normalizeDivinationProcess(process, overview, interpretation),
    source_basis: buildSourceBasis(source),
    interpretation: normalizeInterpretation(output.interpretation, interpretation),
    coaching_questions: buildCoachingQuestions(questions),
    action_experiment: {
      action: action.action || action["建议"] || action["行动"] || "请结合现实信息设计一个小范围、低风险的验证动作。",
      success_criteria:
        action.success_criteria || action["目的"] || action["成功标准"] || "完成行动并记录新的事实、感受与风险判断。",
      risk_level: normalizeRiskLevel(action.risk_level || action["风险等级"] || action["风险级别"]),
    },
    safety_notice:
      output.safety_notice || output["安全提醒"] || output["安全提示"] || "本解读仅供参考，请结合现实信息独立判断。",
  };
}

function normalizeDivinationProcess(process, overview, interpretation) {
  if (!process || typeof process !== "object") {
    process = {};
  }

  return {
    paigua_overview:
      process.paigua_overview ||
      process["排卦过程"] ||
      process["排卦"] ||
      [
        overview["主卦"] ? `本卦：${overview["主卦"]}` : "",
        overview["变卦"] ? `变卦：${overview["变卦"]}` : "",
        overview["动爻"] ? `动爻：${overview["动爻"]}` : "",
      ].filter(Boolean).join("，"),
    yongshen_focus:
      process.yongshen_focus ||
      process["用神"] ||
      process["用神判断"] ||
      interpretation["取用神"] ||
      "请先围绕这次问题最关键的用神、世应关系和六亲定位来判断。",
    moving_line_focus:
      process.moving_line_focus ||
      process["动爻分析"] ||
      process["世应动爻"] ||
      overview["动爻原文"] ||
      "请重点看动爻带出的变化方向，再判断它是回头生、回头克还是引出新的阻力。",
    judgment_path:
      process.judgment_path ||
      process["断卦逻辑"] ||
      process["结论链"] ||
      interpretation["判断链"] ||
      "请先定用神，再看旺衰、世应、动变和场景规则，最后落到吉凶与行动判断。",
  };
}

export function normalizeDeepSeekClarifyOutput(output) {
  const parsed = parseClarifyModelOutput(output);
  const options = parsed.options || parsed["建议"] || parsed["改写建议"] || parsed["定问建议"] || parsed["options"] || [];
  return {
    status: normalizeClarifyStatus(parsed.status || parsed["状态"], options),
    title: parsed.title || parsed["标题"] || "Agent 建议先澄清",
    message:
      parsed.message ||
      parsed["说明"] ||
      parsed["消息"] ||
      parsed["焦点"] ||
      "我先帮你把问题收束成一个更适合起卦与行动验证的定问。",
    options: normalizeClarifyOptions(options),
  };
}

function buildSourceBasis(source) {
  if (Array.isArray(source)) {
    return source
      .map((item, index) => {
        if (!item || typeof item !== "object") return null;
        return {
          source_id: item.source_id || item.id || item.title || `source-${index + 1}`,
          summary: item.summary || item.excerpt || item.body || item.title || "基于模型整合的资料摘要。",
        };
      })
      .filter(Boolean);
  }

  if (!source || typeof source !== "object") {
    return [];
  }

  const summary = [source["摘要"], source["说明"]].filter(Boolean).join(" ");
  if (!source["来源"] && !summary) {
    return [];
  }

  return [
    {
      source_id: source["来源"] || "deepseek-source",
      summary: summary || "基于模型整合的资料摘要。",
    },
  ];
}

function buildCoachingQuestions(questions) {
  if (!Array.isArray(questions) || !questions.length) {
    return [
      {
        title: "继续澄清",
        question: "如果把这个决定拆成一个低风险的小验证，你最想先验证哪一部分？",
      },
    ];
  }

  return questions
    .map((item, index) => {
      if (typeof item === "string") {
        return {
          title: `追问 ${index + 1}`,
          question: item,
        };
      }

      if (item && typeof item === "object") {
        return {
          title: item.title || item["标题"] || `追问 ${index + 1}`,
          question: item.question || item.body || item["问题"] || item["内容"] || "",
        };
      }

      return null;
    })
    .filter((item) => item && item.question);
}

function looksLikeStandardModelOutput(output) {
  return Boolean(
    output &&
      typeof output === "object" &&
      output.hexagram_summary &&
      Array.isArray(output.source_basis) &&
      typeof output.interpretation === "string" &&
      Array.isArray(output.coaching_questions) &&
      output.action_experiment &&
      output.safety_notice
  );
}

function normalizeHexagramSummary(summary, overview) {
  if (typeof summary === "string" && summary.trim()) {
    return summary;
  }

  return [
    overview["主卦"] ? `主卦：${overview["主卦"]}` : "",
    overview["变卦"] ? `变卦：${overview["变卦"]}` : "",
    overview["动爻"] ? `动爻：${overview["动爻"]}` : "",
    overview["卦象变化"] ? `卦象变化：${overview["卦象变化"]}` : "",
    overview["动爻原文"] ? `动爻原文：${overview["动爻原文"]}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizeInterpretation(text, interpretation) {
  if (typeof text === "string" && text.trim()) {
    return text;
  }

  return [interpretation["当前处境"] || "", interpretation["换工作建议"] || interpretation["建议"] || ""]
    .filter(Boolean)
    .join("\n\n");
}

function normalizeRiskLevel(level) {
  if (level === "medium" || level === "high" || level === "low") {
    return level;
  }
  if (typeof level === "string") {
    if (/高/.test(level)) return "high";
    if (/中/.test(level)) return "medium";
  }
  return "low";
}

function looksLikeClarifyOutput(output) {
  return Boolean(
    output &&
      typeof output === "object" &&
      output.status &&
      output.title &&
      output.message &&
      Array.isArray(output.options)
  );
}

function normalizeClarifyOptions(options) {
  if (!Array.isArray(options) || !options.length) {
    return [{ text: "我想先把这个问题收束成一个更具体、低风险、可验证的定问" }];
  }

  return options
    .map((item) => {
      if (typeof item === "string") return { text: item };
      if (item && typeof item === "object") {
        return { text: item.text || item.label || item["内容"] || item["问题"] || "" };
      }
      return null;
    })
    .filter((item) => item && item.text);
}

function inferClarifyStatus(options) {
  const count = Array.isArray(options) ? options.length : 0;
  return count >= 2 ? "needs-clarification" : "ready";
}

function normalizeClarifyStatus(status, options) {
  if (typeof status === "string") {
    const normalized = status.trim().toLowerCase();
    if (["empty", "ready", "risk"].includes(normalized)) {
      return normalized;
    }
    if (["needs-clarification", "needs_clarification", "clarify"].includes(normalized)) {
      return "needs-clarification";
    }
    if (["success", "ok", "complete", "completed"].includes(normalized)) {
      return "ready";
    }
  }

  return inferClarifyStatus(options);
}

function createProviderError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function timeoutSignal(timeoutMs) {
  return timeoutMs && globalThis.AbortSignal?.timeout ? globalThis.AbortSignal.timeout(timeoutMs) : undefined;
}
