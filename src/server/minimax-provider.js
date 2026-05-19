import { parseModelJSON } from "../lib/llm-response.js";
import { validateOutputForPrompt } from "./prompt-contract.js";

const DEFAULT_BASE_URL = "https://api.minimax.io/v1";

export function buildMiniMaxChatRequest(promptPackage, config) {
  return {
    model: config.model,
    messages: promptPackage.messages.map((message) => ({
      role: message.role === "developer" ? "system" : message.role,
      content: message.content,
    })),
    temperature: 0.4,
    stream: false,
  };
}

export async function callMiniMaxChatCompletions(promptPackage, config, fetchImpl = globalThis.fetch) {
  if (!config.apiKey) {
    throw createProviderError(503, "MINIMAX_API_KEY is required for the MiniMax provider.");
  }
  if (!fetchImpl) {
    throw createProviderError(500, "fetch is required for the MiniMax provider.");
  }

  const baseUrl = config.baseUrl || DEFAULT_BASE_URL;
  const response = await fetchImpl(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal: timeoutSignal(config.timeoutMs),
    body: JSON.stringify(buildMiniMaxChatRequest(promptPackage, config)),
  });

  if (!response.ok) {
    const body = await response.text();
    throw createProviderError(response.status, `MiniMax API request failed: ${body}`);
  }

  const data = await response.json();
  const output = extractMiniMaxOutputJSON(data);
  return validateOutputForPrompt(promptPackage, output);
}

export function extractMiniMaxOutputJSON(response) {
  const content = response.choices?.[0]?.message?.content;
  if (!content) {
    throw createProviderError(502, "MiniMax response did not include message content.");
  }
  return parseModelJSON(content);
}

function createProviderError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function timeoutSignal(timeoutMs) {
  return timeoutMs && globalThis.AbortSignal?.timeout ? globalThis.AbortSignal.timeout(timeoutMs) : undefined;
}
