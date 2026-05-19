import { parseModelJSON, validateModelOutput } from "../lib/llm-response.js";
import { validateOutputForPrompt } from "./prompt-contract.js";

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export function buildOpenAIResponsesRequest(promptPackage, config) {
  return {
    model: config.model,
    input: promptPackage.messages.map((message) => ({
      role: message.role === "developer" ? "developer" : message.role,
      content: message.content,
    })),
    text: {
      format: {
        type: "json_schema",
        name: "iching_coach_reading",
        strict: true,
        schema: modelOutputJSONSchema(),
      },
    },
  };
}

export async function callOpenAIResponses(promptPackage, config, fetchImpl = globalThis.fetch) {
  if (!config.apiKey) {
    throw createProviderError(503, "OPENAI_API_KEY is required for the OpenAI provider.");
  }
  if (!fetchImpl) {
    throw createProviderError(500, "fetch is required for the OpenAI provider.");
  }

  const baseUrl = config.baseUrl || DEFAULT_BASE_URL;
  const response = await fetchImpl(`${baseUrl}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal: timeoutSignal(config.timeoutMs),
    body: JSON.stringify(buildOpenAIResponsesRequest(promptPackage, config)),
  });

  if (!response.ok) {
    const body = await response.text();
    throw createProviderError(response.status, `OpenAI API request failed: ${body}`);
  }

  const data = await response.json();
  const output = extractResponsesOutputJSON(data);
  return validateOutputForPrompt(promptPackage, output);
}

export function extractResponsesOutputJSON(response) {
  if (response.output_text) {
    return parseModelJSON(response.output_text);
  }

  const texts = [];
  for (const item of response.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        texts.push(content.text);
      }
    }
  }

  if (!texts.length) {
    throw createProviderError(502, "OpenAI response did not include output text.");
  }
  return parseModelJSON(texts.join("\n"));
}

export function modelOutputJSONSchema() {
  return {
    type: "object",
    additionalProperties: false,
    required: ["hexagram_summary", "source_basis", "interpretation", "coaching_questions", "action_experiment", "safety_notice"],
    properties: {
      hexagram_summary: { type: "string" },
      source_basis: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["source_id", "summary"],
          properties: {
            source_id: { type: "string" },
            summary: { type: "string" },
          },
        },
      },
      interpretation: { type: "string" },
      coaching_questions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "question"],
          properties: {
            title: { type: "string" },
            question: { type: "string" },
          },
        },
      },
      action_experiment: {
        type: "object",
        additionalProperties: false,
        required: ["action", "success_criteria", "risk_level"],
        properties: {
          action: { type: "string" },
          success_criteria: { type: "string" },
          risk_level: { type: "string", enum: ["low", "medium", "high"] },
        },
      },
      safety_notice: { type: "string" },
    },
  };
}

function createProviderError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function timeoutSignal(timeoutMs) {
  return timeoutMs && globalThis.AbortSignal?.timeout ? globalThis.AbortSignal.timeout(timeoutMs) : undefined;
}
