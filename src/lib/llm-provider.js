import { buildMountingJudgment, createReading } from "./agent.js";
import { buildStructuredJudgment } from "./liuyao-judgment.js";
import { buildHandbookGuidance } from "./liuyao-handbook.js";
import { buildLiuyaoMounting } from "./liuyao-mounting.js";
import { buildPromptPackage } from "./prompt-builder.js";
import { mergeModelOutputWithReading } from "./llm-response.js";

export const LLM_PROVIDER = {
  localRules: "local-rules",
  remoteApi: "remote-api",
};

export async function interpretWithProvider({
  provider = LLM_PROVIDER.localRules,
  payload,
  endpoint = "/api/interpret",
  fetchImpl = globalThis.fetch,
  remoteModel = "",
}) {
  if (provider === LLM_PROVIDER.localRules) {
    return createReading(payload);
  }

  if (provider === LLM_PROVIDER.remoteApi) {
    return interpretWithRemoteApi({ payload, endpoint, fetchImpl, remoteModel });
  }

  throw new Error(`Unknown LLM provider: ${provider}`);
}

export function buildInterpretPayload({ question, type, lines, sourceCount, retrievedSources = [], originalQuestion = "", clarifiedQuestion = "" }) {
  const effectiveQuestion = clarifiedQuestion || question;
  const liuyaoMounting = buildLiuyaoMounting({ question: effectiveQuestion, type, lines });
  return {
    question,
    originalQuestion,
    clarifiedQuestion: effectiveQuestion,
    type,
    lines,
    sourceCount,
    retrievedSources,
    handbookGuidance: buildHandbookGuidance({ question: effectiveQuestion, type, lines }),
    liuyaoMounting,
    mountingJudgment: buildMountingJudgment(liuyaoMounting, effectiveQuestion),
    structuredJudgment: buildStructuredJudgment({ mounting: liuyaoMounting, question: effectiveQuestion, type }),
    retrievalStrategy: retrievedSources[0]?.retrievalStrategy || "",
    retrievalProfile: retrievedSources[0]?.retrievalProfile || "",
  };
}

async function interpretWithRemoteApi({ payload, endpoint, fetchImpl, remoteModel }) {
  if (!fetchImpl) {
    throw new Error("Remote API provider requires fetch.");
  }

  const promptPackage = buildPromptPackage(payload);
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt_package: promptPackage, model: remoteModel || undefined }),
  });

  if (!response.ok) {
    throw new Error(`Remote interpret API failed: ${response.status}`);
  }

  const data = await response.json();
  return {
    ...mergeModelOutputWithReading({
      payload,
      modelOutput: data.output || data,
    }),
    _remoteMeta: {
      provider: data.provider || "remote-api",
      model: data.model || remoteModel || "",
    },
  };
}
