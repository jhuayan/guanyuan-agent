export function parseClarifyModelOutput(raw) {
  if (typeof raw === "object" && raw !== null) return raw;
  if (typeof raw !== "string") {
    throw new Error("Clarify response must be a JSON string or object.");
  }

  const trimmed = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    throw new Error(`Failed to parse clarify JSON: ${error.message}`);
  }
}

export function validateClarifyModelOutput(output) {
  const required = ["status", "title", "message", "options"];
  const missing = required.filter((key) => output[key] == null);
  if (missing.length) {
    throw new Error(`Clarify output missing required field(s): ${missing.join(", ")}`);
  }
  if (!Array.isArray(output.options) || !output.options.length) {
    throw new Error("Clarify output options must be a non-empty array.");
  }
}

export function mergeClarifyModelOutput(output) {
  const parsed = parseClarifyModelOutput(output);
  validateClarifyModelOutput(parsed);

  return {
    status: parsed.status,
    title: parsed.title,
    message: parsed.message,
    options: parsed.options.map((item) => (typeof item === "string" ? item : item.text || item.label || "")).filter(Boolean),
  };
}
