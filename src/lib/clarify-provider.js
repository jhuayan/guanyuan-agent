import { buildClarification } from "./clarify.js";
import { buildClarifyPromptPackage } from "./clarify-prompt.js";
import { mergeClarifyModelOutput } from "./clarify-response.js";
import { LLM_PROVIDER } from "./llm-provider.js";

export async function clarifyWithProvider({
  provider = LLM_PROVIDER.localRules,
  question,
  type,
  risk,
  endpoint = "/api/clarify",
  fetchImpl = globalThis.fetch,
  remoteModel = "",
}) {
  if (provider === LLM_PROVIDER.localRules || !question.trim()) {
    return buildClarification(question, type, risk);
  }

  if (provider === LLM_PROVIDER.remoteApi) {
    return clarifyWithRemoteApi({ question, type, endpoint, fetchImpl, remoteModel });
  }

  throw new Error(`Unknown LLM provider: ${provider}`);
}

async function clarifyWithRemoteApi({ question, type, endpoint, fetchImpl, remoteModel }) {
  if (!fetchImpl) {
    throw new Error("Remote clarify provider requires fetch.");
  }

  const promptPackage = buildClarifyPromptPackage({ question, type });
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt_package: promptPackage, model: remoteModel || undefined }),
  });

  if (!response.ok) {
    throw new Error(`Remote clarify API failed: ${response.status}`);
  }

  const data = await response.json();
  return mergeClarifyModelOutput(data.output || data);
}
