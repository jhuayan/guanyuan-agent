import { loadEnvFiles, redacted } from "../src/server/env.js";
import { getServerConfig } from "../src/server/provider.js";

const loaded = loadEnvFiles();
const config = getServerConfig();

console.log("Loaded env files:", loaded.length ? loaded.join(", ") : "(none)");
console.log("Provider:", config.provider);
console.log("Model:", config.model);
console.log("Base URL:", config.baseUrl || "(none)");
console.log("API configured:", config.apiConfigured ? "yes" : "no");
console.log("API key:", redacted(config.apiKey));
console.log("NODE_ENV:", process.env.NODE_ENV || "(not set)");
console.log("Bootstrap admin username:", process.env.AGENT_BOOTSTRAP_ADMIN_USERNAME || "admin");
console.log(
  "Bootstrap admin password:",
  process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD ? "(set)" : process.env.NODE_ENV === "production" ? "(missing in production)" : "(using local default)"
);
console.log(
  "Demo account enabled:",
  process.env.AGENT_ENABLE_DEMO_ACCOUNT == null
    ? process.env.NODE_ENV === "production"
      ? "no (production default)"
      : "yes (development default)"
    : process.env.AGENT_ENABLE_DEMO_ACCOUNT
);

if (config.provider === "minimax" && !config.apiConfigured) {
  console.log("Tip: set MINIMAX_API_KEY in .env.local to enable MiniMax.");
}

if (config.provider === "deepseek" && !config.apiConfigured) {
  console.log("Tip: set DEEPSEEK_API_KEY in .env.local to enable DeepSeek.");
}

if (process.env.NODE_ENV === "production" && !process.env.AGENT_BOOTSTRAP_ADMIN_PASSWORD) {
  console.log("Tip: set AGENT_BOOTSTRAP_ADMIN_PASSWORD in production so the initial admin account can be created safely.");
}
