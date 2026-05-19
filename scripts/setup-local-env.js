import { writeFile } from "node:fs/promises";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const DEFAULT_MODEL = "MiniMax-M2.5";
const DEFAULT_BASE_URL = "https://api.minimax.io/v1";

async function main() {
  const rl = readline.createInterface({ input, output });
  const provider = await ask(rl, "Provider", "minimax");
  const defaults = defaultsForProvider(provider);
  const model = await ask(rl, "Model", defaults.model);
  const baseUrl = await ask(rl, `${provider} base URL`, defaults.baseUrl);
  const apiKey = await askSecret(rl, `${provider} API key`);
  rl.close();

  if (!apiKey) {
    console.error("No API key provided. .env.local was not written.");
    process.exitCode = 1;
    return;
  }

  const content = [
    "PORT=4173",
    `INTERPRET_PROVIDER=${provider}`,
    `INTERPRET_MODEL=${model}`,
    `${defaults.baseUrlEnv}=${baseUrl}`,
    `${defaults.apiKeyEnv}=${apiKey}`,
    "",
  ].join("\n");

  await writeFile(".env.local", content, { encoding: "utf8", mode: 0o600 });
  console.log("\nWrote .env.local. The file is ignored by git.");
  console.log("Run `npm run config:check` to verify the configuration.");
}

async function ask(rl, label, defaultValue) {
  const answer = await rl.question(`${label} [${defaultValue}]: `);
  return answer.trim() || defaultValue;
}

async function askSecret(rl, label) {
  const mutableOutput = output;
  const originalWrite = mutableOutput.write;
  mutableOutput.write = function (chunk, encoding, callback) {
    if (String(chunk).includes(label)) {
      return originalWrite.call(this, chunk, encoding, callback);
    }
    return true;
  };
  const answer = await rl.question(`${label}: `);
  mutableOutput.write = originalWrite;
  console.log("");
  return answer.trim();
}

function defaultsForProvider(provider) {
  if (provider === "deepseek") {
    return {
      model: "deepseek-v4-flash",
      baseUrl: "https://api.deepseek.com",
      baseUrlEnv: "DEEPSEEK_BASE_URL",
      apiKeyEnv: "DEEPSEEK_API_KEY",
    };
  }

  if (provider === "openai") {
    return {
      model: "gpt-5.2",
      baseUrl: "https://api.openai.com/v1",
      baseUrlEnv: "OPENAI_BASE_URL",
      apiKeyEnv: "OPENAI_API_KEY",
    };
  }

  return {
    model: DEFAULT_MODEL,
    baseUrl: DEFAULT_BASE_URL,
    baseUrlEnv: "MINIMAX_BASE_URL",
    apiKeyEnv: "MINIMAX_API_KEY",
  };
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
