export function createDiagnosticsState() {
  return {
    health: {
      status: "checking",
      provider: "",
      model: "",
      detail: "正在检测远程接口状态",
    },
    benchmark: {
      status: "idle",
      pill: "待检测",
      detail: "默认生产候选模型是 deepseek-v4-flash，检测到远程模型后会显示评测结论。",
    },
    clarify: {
      route: "local",
      status: "idle",
      detail: "当前将使用本地规则澄清问题",
    },
    interpret: {
      route: "local",
      status: "idle",
      detail: "当前将使用本地规则生成解读",
    },
  };
}

export function healthFromResponse(health) {
  return {
    status: health?.ok ? "ready" : "error",
    provider: health?.provider || "",
    model: health?.model || "",
    detail: health?.ok ? `远程接口可用：${health.provider} / ${health.model}` : "远程接口不可用",
  };
}

export function healthFromError() {
  return {
    status: "error",
    provider: "",
    model: "",
    detail: "远程接口不可用，远程模式会自动回退本地规则",
  };
}

export function benchmarkFromContext({ providerMode, model }) {
  if (providerMode !== "remote-api") {
    return {
      status: "idle",
      pill: "远程未启用",
      detail: "当前页面使用本地规则；如果切到远程模式，默认生产候选模型仍是 deepseek-v4-flash。",
    };
  }

  if (!model) {
    return {
      status: "idle",
      pill: "待检测",
      detail: "默认生产候选模型是 deepseek-v4-flash，检测到远程模型后会显示评测结论。",
    };
  }

  if (model === "deepseek-v4-flash") {
    return {
      status: "recommended",
      pill: "默认候选",
      detail: "2026-04-27 快评中，deepseek-v4-flash 成功率 100%，平均耗时约 8.5 秒，当前更适合作为默认远程模型。",
    };
  }

  if (model === "deepseek-v4-pro") {
    return {
      status: "watch",
      pill: "待观察",
      detail: "2026-04-27 快评中，deepseek-v4-pro 的解释链路在 28 秒仍发生超时，当前不建议作为默认远程模型。",
    };
  }

  return {
    status: "idle",
    pill: "未评测",
    detail: `当前模型 ${model} 暂无本地评测结论；默认生产候选模型仍是 deepseek-v4-flash。`,
  };
}

export function diagnosticTone(value) {
  if (value === "remote" || value === "ready" || value === "recommended") return "green";
  if (value === "fallback" || value === "error" || value === "watch") return "gold";
  return "";
}
