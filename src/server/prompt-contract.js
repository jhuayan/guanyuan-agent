import { validateClarifyModelOutput } from "../lib/clarify-response.js";
import { validateModelOutput } from "../lib/llm-response.js";

export const PROMPT_VERSION = {
  interpret: "prompt-package-v1",
  clarify: "clarify-prompt-v1",
};

export function isClarifyPromptPackage(promptPackage) {
  return promptPackage?.version === PROMPT_VERSION.clarify;
}

export function validateOutputForPrompt(promptPackage, output) {
  if (isClarifyPromptPackage(promptPackage)) {
    validateClarifyModelOutput(output);
    return output;
  }

  validateModelOutput(output);
  return output;
}
