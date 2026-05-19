import { createMockModelOutput } from "../lib/mock-interpret-api.js";
import { callDeepSeekChatCompletions } from "./deepseek-provider.js";
import { callOpenAIResponses } from "./openai-provider.js";
import { callMiniMaxChatCompletions } from "./minimax-provider.js";

export const SERVER_PROVIDER = {
  mock: "mock",
  openai: "openai",
  minimax: "minimax",
  deepseek: "deepseek",
  disabled: "disabled",
};

export function getServerConfig(env = process.env) {
  const provider = env.INTERPRET_PROVIDER || SERVER_PROVIDER.mock;
  const defaultModel =
    provider === SERVER_PROVIDER.minimax
      ? "MiniMax-M2.5"
      : provider === SERVER_PROVIDER.deepseek
        ? "deepseek-v4-flash"
        : "mock-local";
  return {
    provider,
    model: env.INTERPRET_MODEL || defaultModel,
    apiKey: apiKeyForProvider(provider, env),
    baseUrl: baseUrlForProvider(provider, env),
    apiConfigured: Boolean(apiKeyForProvider(provider, env)),
  };
}

export async function runPromptPackage(promptPackage, config = getServerConfig(), fetchImpl = globalThis.fetch) {
  if (!promptPackage) {
    throw createHttpError(400, "Missing prompt_package");
  }

  if (config.provider === SERVER_PROVIDER.mock) {
    return createMockModelOutput(promptPackage);
  }

  if (config.provider === SERVER_PROVIDER.openai) {
    return callOpenAIResponses(promptPackage, config, fetchImpl);
  }

  if (config.provider === SERVER_PROVIDER.minimax) {
    return callMiniMaxChatCompletions(promptPackage, config, fetchImpl);
  }

  if (config.provider === SERVER_PROVIDER.deepseek) {
    return callDeepSeekChatCompletions(promptPackage, config, fetchImpl);
  }

  if (config.provider === SERVER_PROVIDER.disabled) {
    throw createHttpError(503, "Remote interpretation provider is disabled.");
  }

  throw createHttpError(501, `Provider "${config.provider}" is not implemented yet.`);
}

export async function interpretPromptPackage(promptPackage, config = getServerConfig(), fetchImpl = globalThis.fetch) {
  return runPromptPackage(promptPackage, config, fetchImpl);
}

export function healthPayload(config = getServerConfig()) {
  return {
    ok: true,
    provider: config.provider,
    model: config.model,
    api_configured: config.apiConfigured,
    base_url:
      config.provider === SERVER_PROVIDER.openai ||
      config.provider === SERVER_PROVIDER.minimax ||
      config.provider === SERVER_PROVIDER.deepseek
        ? config.baseUrl
        : undefined,
    endpoints: ["/api/health", "/api/interpret", "/api/clarify"],
  };
}

export function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function baseUrlForProvider(provider, env) {
  if (provider === SERVER_PROVIDER.minimax) return env.MINIMAX_BASE_URL || "https://api.minimax.io/v1";
  if (provider === SERVER_PROVIDER.openai) return env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  if (provider === SERVER_PROVIDER.deepseek) return env.DEEPSEEK_BASE_URL || "https://api.deepseek.com";
  return "";
}

function apiKeyForProvider(provider, env) {
  if (provider === SERVER_PROVIDER.minimax) return env.MINIMAX_API_KEY || env.INTERPRET_API_KEY || "";
  if (provider === SERVER_PROVIDER.openai) return env.OPENAI_API_KEY || env.INTERPRET_API_KEY || "";
  if (provider === SERVER_PROVIDER.deepseek) return env.DEEPSEEK_API_KEY || env.INTERPRET_API_KEY || "";
  return env.INTERPRET_API_KEY || "";
}
