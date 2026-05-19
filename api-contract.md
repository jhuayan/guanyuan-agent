# API 契约：POST /api/interpret

当前前端默认使用本地规则解读，不会调用远程 API。

当切换到 `remote-api` provider 时，前端会请求：

```text
POST /api/interpret
Content-Type: application/json
```

本地开发时，`npm run dev` 会启动一个 mock `/api/interpret`，用于验证前端远程链路。这个 mock 不调用真实模型，只返回符合契约的结构化结果。

健康检查：

```text
GET /api/health
```

示例响应：

```json
{
  "ok": true,
  "provider": "mock",
  "model": "mock-local",
  "api_configured": false,
  "endpoints": ["/api/health", "/api/interpret"]
}
```

本地环境变量可参考 `.env.example`：

```text
INTERPRET_PROVIDER=mock
INTERPRET_MODEL=mock-local
INTERPRET_API_KEY=
OPENAI_API_KEY=
OPENAI_BASE_URL=https://api.openai.com/v1
MINIMAX_API_KEY=
MINIMAX_BASE_URL=https://api.minimax.io/v1
```

本地真实配置请写入 `.env.local`，不要提交：

```text
INTERPRET_PROVIDER=minimax
INTERPRET_MODEL=MiniMax-M2.5
MINIMAX_API_KEY=你的新 key
MINIMAX_BASE_URL=https://api.minimax.io/v1
```

检查配置：

```bash
npm run config:check
```

可选 provider：

- `mock`：默认，本地假模型，不发起外部网络请求。
- `openai`：调用 OpenAI Responses API，需要设置 `OPENAI_API_KEY`，并把 `INTERPRET_MODEL` 设置为要使用的模型。
- `minimax`：调用 MiniMax OpenAI-compatible Chat Completions API，需要设置 `MINIMAX_API_KEY`，默认 base URL 为 `https://api.minimax.io/v1`。
- `disabled`：禁用远程解释。

## 请求体

```json
{
  "prompt_package": {
    "version": "prompt-package-v1",
    "messages": [],
    "context": {},
    "expected_schema": {}
  }
}
```

其中：

- `messages`：可直接传给 LLM 的 system/developer/user 消息。
- `context`：调试用结构化上下文，包含问题、卦象、资料片段和安全边界。
- `expected_schema`：模型期望输出 JSON 结构。

## 响应体

后端可以直接返回模型 JSON：

```json
{
  "hexagram_summary": "string",
  "source_basis": [
    {
      "source_id": "string",
      "summary": "string"
    }
  ],
  "interpretation": "string",
  "coaching_questions": [
    {
      "title": "string",
      "question": "string"
    }
  ],
  "action_experiment": {
    "action": "string",
    "success_criteria": "string",
    "risk_level": "low"
  },
  "safety_notice": "string"
}
```

也可以包一层 `output`：

```json
{
  "output": {
    "hexagram_summary": "string",
    "source_basis": [],
    "interpretation": "string",
    "coaching_questions": [],
    "action_experiment": {
      "action": "string",
      "success_criteria": "string",
      "risk_level": "low"
    },
    "safety_notice": "string"
  }
}
```

## 解析规则

前端会：

1. 校验必填字段。
2. 将模型输出合并回现有 `reading` 数据结构。
3. 保留原始卦象和资料来源，不允许模型覆盖起卦结果。
4. 如果远程 API 不可用，当前版本不会自动启用远程 provider。
