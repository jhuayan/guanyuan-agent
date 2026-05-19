# 开发与部署流程

## 1. 当前交付形态

当前项目是一个无依赖的静态前端 MVP：

- `index.html`：交互原型 + 前端业务逻辑。
- `src/styles.css`：页面样式。
- `src/app.js`：页面交互入口。
- `src/lib/hexagram.js`：摇卦、变卦、本卦和变卦计算。
- `src/lib/agent.js`：本地规则版解读生成器。
- `src/lib/llm-provider.js`：LLM 接入预留层，当前默认走本地规则。
- `src/lib/clarify-provider.js`：起卦前问题澄清的本地 / 远程 provider 切换。
- `src/lib/coaching.js`：教练式追问和行动实验模板。
- `src/lib/safety.js`：高风险问题识别。
- `src/lib/storage.js`：本地存储封装。
- `src/lib/retrieval.js`：浏览器端本地 chunk 检索。
- `src/lib/library-status.js`：浏览器端读取资料处理状态。
- `src/lib/prompt-builder.js`：LLM 接入前的 Prompt package 编排。
- `src/lib/clarify-prompt.js`：问题澄清专用 Prompt package 编排。
- `src/lib/llm-response.js`：模型 JSON 返回解析与 reading 结构合并。
- `src/lib/clarify-response.js`：模型澄清 JSON 返回解析与标准化。
- `src/server/provider.js`：服务端模型 provider 配置、健康检查和解释入口。
- `src/server/openai-provider.js`：OpenAI Responses API 请求构造和响应解析。
- `src/server/minimax-provider.js`：MiniMax OpenAI-compatible Chat Completions 请求构造和响应解析。
- `src/server/env.js`：本地 `.env.local` 加载和密钥脱敏工具。
- `src/server/state-store.js`：服务端状态持久化，当前使用 SQLite 结构化表存储 `history / current / draft / library / remoteModel`。
- `src/data/hexagrams.js`：八卦、64 卦矩阵、文王卦序和基础资料片段。
- `test/`：核心规则测试。
- `data/raw/`：原始 PDF、DOC、DOCX 等资料。
- `data/processed/`：后续文本抽取、切分结果目录。
- `scripts/scan-documents.js`：扫描原始资料并生成 manifest。
- `scripts/extract-documents.js`：抽取 TXT、DOC、DOCX 文本，PDF 依赖 `pdftotext`。
- `scripts/chunk-documents.js`：把抽取文本切分为检索 chunk。
- `scripts/search-documents.js`：本地关键词检索 chunk。
- `scripts/preview-prompt.js`：预览将来传给 LLM 的 prompt package。
- `scripts/dev-server.js`：静态页面开发服务器，并提供 mock `/api/interpret`。
- `scripts/dev-server.js`：静态页面开发服务器，并提供 `/api/interpret` 与 `/api/clarify`。
- `scripts/check-config.js`：检查 provider/model/key 配置，输出会自动脱敏。
- `scripts/setup-local-env.js`：交互式写入本地 `.env.local`。
- `scripts/smoke-interpret.js`：用当前 provider 做一次命令行解释试跑。
- `scripts/backup-runtime.js`：创建一份当前 SQLite 运行库快照。
- `scripts/prune-runtime-backups.js`：按默认保留策略清理旧备份。
- `scripts/restore-runtime-backup.js`：把指定备份文件恢复成当前运行库。
- `scripts/eval-models.js`：用固定样例对比两个模型的澄清 / 解读表现，并输出 JSON / Markdown 报告。
- `docs-data-import.md`：PDF / Word 资料导入说明。
- `api-contract.md`：远程 LLM API 契约。
- `.env.example`：本地服务端 provider 配置示例。
- `.gitignore`：忽略本地密钥和资料处理产物。
- `prd.md`：产品需求文档。
- `development.md`：开发与部署流程。
- `package.json`：本地开发和测试脚本。

当前版本已经实现：

- 自动摇卦。
- 手动输入六爻。
- 动态定问澄清，根据问题模糊度、问题类型和高风险场景给出改写建议。
- 切换到远程 API 时，定问澄清可优先走 LLM，失败后自动回退本地规则。
- 起卦结果、历史卦例和模型 prompt 会同时保留原始问题与澄清后的定问。
- 行动实验保存后会自动生成 72 小时复盘时间，历史页支持按待复盘 / 已复盘筛选并快速继续该卦例。
- 历史页已支持按当前筛选结果导出 Markdown，可沉淀卦例、行动实验和复盘记录。
- 起卦页已加入诊断面板，可直接看到远程配置状态，以及澄清 / 解读实际走了本地规则、远程模型还是回退链路。
- 诊断面板会同步显示当前远程模型的评测结论；当前默认生产候选模型是 `deepseek-v4-flash`。
- 近期相似问题重复起卦提醒，引导用户先查看上次卦例或完成行动实验后复盘。
- 本卦 / 变卦 / 动爻计算。
- 结构化解读生成。
- 教练式追问。
- 行动实验保存。
- 历史卦例本地保存。
- 资料库上传与本地索引模拟。

当前版本会把关键状态同时保存在浏览器缓存和服务端 SQLite 文件中，浏览器不再是唯一存储位置；真正上线时仍建议迁移到正式数据库。
服务端当前已加入最基础的匿名用户 / 会话层：浏览器首次访问会自动获得一个 session cookie，`/api/state`、`/api/cases` 和单条卦例详情都会按该 session 对应的 owner 隔离，避免所有本地访问者共用同一份后端状态。
服务端当前还会把运行时错误按 NDJSON 形式落盘到 `data/runtime/logs/server-errors.ndjson`，管理员页里的“运行状态”会显示最近几条错误摘要，便于服务重启后继续排查。
历史复盘页当前会先显示本地缓存，再用 `GET /api/cases` 刷新服务端筛选结果；点击单条卦例时，如果浏览器本地没有完整 payload，会继续调用 `GET /api/cases/:id` 拉回详情并补写到本地缓存。
历史列表项当前也会显示这条卦例当时的解读来源，例如本地规则、远程模型，或远程失败后的本地回退。
历史列表项支持“展开摘要”，可直接查看核心解读、行动实验和复盘摘记；若本地只有摘要信息，会先向服务端补拉详情再展开。
历史展开摘要里提供“补写复盘 / 查看复盘”快捷入口，可直接把对应卦例带到复盘表单。
历史列表项当前还会用标签直接显示关键信号，例如边界提醒、资料命中数，以及本地 / 远程 / 回退状态。
结果页与 Markdown 导出当前也会展示解读来源，方便回看时区分本地规则、远程模型与回退链路。
结果页、历史列表与 Markdown 导出当前也会展示定问来源，方便区分用户直接定问、本地规则澄清、远程澄清，以及远程失败后的本地回退。
结果页当前已调整为“先讲人话结论，再讲卦象提醒和现实含义”的顺序，卦辞、象辞、动爻与资料依据放在后面展开查看，减少首次阅读门槛。
远程模型返回后，前端还会做一层“用户语言”整理：术语过重、开场先复述主卦/变卦/爻辞、或现实含义不够直白时，会优先回退到更清楚的本地表达。
教练式追问当前也已改成更贴题的用户语言，默认围绕“先看事实 / 先看在意什么 / 先做小验证”展开，按钮会把追问直接带回定问区继续思考。
结果页的资料依据当前默认只展示标题与标签，点击某一条“查看详情”后，会直接在该条来源卡片下方展开命中片段；再次点击同一条可收起，卡片统一只保留一个“去资料库”入口，避免重复按钮打断阅读。
卦象依据当前也默认收起卦辞、象辞和动爻原文，只先显示一段简明说明；用户需要时再点击查看细节，减少结果页一次性信息压力。
结果页的行动实验当前已改成小计划卡，分成“72 小时动作”和“完成标志”两栏，保存按钮固定在卡片底部，方便用户把建议直接改成自己的下一步。
历史复盘页当前也做了信息层级整理：卡片顶部先显示问题与状态，再显示卦象、类型、时间、复盘提示和来源链路，展开摘要时更容易快速扫读。
复盘记录表单当前已改成三步引导卡，按“实际发生了什么 / 哪部分有帮助 / 现在怎样重新理解”组织，减少纯输入表单的压迫感。

## 2. 本地运行

最简单方式：

```bash
open index.html
```

如果浏览器限制本地文件能力，可以用静态服务：

```bash
npm run dev
```

然后访问：

```text
http://localhost:4173
```

运行测试：

```bash
npm test
```

创建运行时备份：

```bash
npm run ops:backup
```

清理旧备份（默认保留最近 10 份，并清掉 30 天前旧备份）：

```bash
npm run ops:backup:prune
```

从某一份备份恢复运行库：

```bash
npm run ops:backup:restore -- data/runtime/backups/app-state-20260512T090807.sqlite
```

相关文档：

- `docs/deploy-runbook.md`：部署、备份、恢复、回滚最小流程。
- `docs/internal-beta-checklist.md`：内测上线清单。
- `docs/tencent-lighthouse-hk-deploy.md`：腾讯云 Lighthouse（中国香港）部署步骤、systemd、nginx 模板。
- `data/processed/evals/internal-beta-cases.template.json`：内测样本记录模板。

扫描本地资料：

```bash
npm run scan:docs
```

抽取本地资料文本：

```bash
npm run extract:docs
```

切分资料：

```bash
npm run chunk:docs
```

本地检索：

```bash
npm run search:docs -- 用神 动爻
```

预览 LLM Prompt：

```bash
npm run prompt:preview -- 我最近适不适合换工作
```

检查本地 provider 配置：

```bash
npm run config:check
```

交互式配置本地 MiniMax：

```bash
npm run setup:local
```

命令行试跑解释链路：

```bash
npm run smoke:interpret -- 我最近适不适合换工作
```

服务端状态接口：

```text
GET  /api/state
GET  /api/cases
GET  /api/cases/:id
POST /api/state
```

当前默认状态数据库文件：

```text
data/runtime/app-state.sqlite
```

当前 SQLite 状态表：

```text
cases
drafts
library_uploads
settings
```

当前 `cases` 表已抽出可筛选字段，包含：

```text
case_id
question
original_question
clarified_question
question_type
primary_hexagram
changed_hexagram
moving_lines
status
has_action
has_review
review_due_at
created_at
clarify_route
clarify_provider
clarify_model
clarify_attempt_model
interpret_route
interpret_provider
interpret_model
interpret_attempt_model
payload
```

兼容迁移：

- 若存在旧的 `data/runtime/app-state.json`，首次启动会自动导入 SQLite 并重命名为 `.migrated`。
- 若存在更早期的 `app_state` blob 表，首次读取时也会自动拆分迁移到结构化表。

模型快评对比：

```bash
npm run eval:models:fast
```

全量模型对比：

```bash
npm run eval:models -- deepseek-v4-flash deepseek-v4-pro
```

评测报告默认输出到：

```text
data/processed/evals/
```

当前评测器会按模型使用不同 profile：

- `deepseek-v4-flash`：较短超时，保留较完整 interpret prompt。
- `deepseek-v4-pro`：更长超时，并在 interpret 模式下压缩资料 excerpt、去掉 `image / judgment / moving_line_texts`，用于判断它在调优后是否值得默认启用。

当前建议：

- 默认远程模型使用 `deepseek-v4-flash`。
- `deepseek-v4-pro` 目前更适合继续专项评估，不建议直接设为默认。

## 3. 静态部署

MVP 可以先部署为纯静态站点。

推荐平台：

- Vercel。
- Netlify。
- Cloudflare Pages。
- GitHub Pages。

部署配置：

- 构建命令：无。
- 输出目录：项目根目录。
- 入口文件：`index.html`。

注意：当前页面使用 ES Module 加载 `src/app.js`，本地预览建议使用 `npm run dev`，不要直接用 `file://` 打开。

适合目标：

- 快速给用户试用。
- 验证“定问 → 起卦 → 解读 → 行动实验 → 复盘”的核心路径。
- 收集 UI、文案、流程反馈。

## 4. 已完成的代码拆分

当前已经完成第一轮拆分：

- 摇卦和排卦逻辑已迁到 `src/lib/hexagram.js`。
- 教练追问模板已迁到 `src/lib/coaching.js`。
- 本地存储已封装到 `src/lib/storage.js`。
- LLM 接口已预留在 `src/lib/llm-provider.js`。
- 本地规则版解读已封装到 `src/lib/agent.js`。
- 结果页当前优先展示“一句话结论 / 卦象提醒 / 放到你的问题里是什么意思 / 一个动作”，先帮助用户看懂，再决定是否继续看卦象依据。
- 页面样式已拆到 `src/styles.css`。
- 64 卦基础数据已具备可按名称和卦象 key 查询的结构。
- 已建立卦辞、象辞、爻辞数据入口，并填入第一批常用卦经典文本。
- 结果页已展示本卦卦辞、象辞和动爻爻辞；未补全资料时会显示待补充提示。
- 已建立 PDF / Word 原始资料目录和扫描脚本。
- 已建立文本抽取脚本：当前本机可抽取 TXT、DOC、DOCX；PDF 需安装 `pdftotext` 或走 OCR。
- 已建立文本切分和本地关键词检索脚本。
- 起卦解读流程已接入本地 chunk 检索，命中的资料片段会展示在“资料依据”中。
- 定问区已接入动态澄清规则：空问题、模糊问题、高风险问题和可起卦问题会展示不同提示与改写选项。
- 起卦前已接入重复问卦识别：7 天内同类相似问题且未复盘，会先提示回看上一次卦例；用户仍可明确选择继续起卦。
- 资料库页已接入真实 manifest、抽取报告和 chunk 索引，并提供网页内检索调试。
- 资料库页的文件列表已支持按“全部 / 待重新索引 / 本地可用 / 内置资料”筛选，方便优先处理刚导入的文件。
- 资料库筛选会跟随 UI 偏好一起保留，刷新页面后仍能回到上次查看的状态档位。
- 资料库检索词也会随 UI 偏好保留，并在刷新后静默恢复上次的搜索结果。
- 资料库检索支持直接按回车触发，不需要额外点击“搜索资料”按钮。
- 资料库新增“清空检索”按钮，可一键清掉关键词与结果，并把空白状态一起保留下来。
- 资料库搜索命中后，可一键切到“只看命中文档”，方便把搜索结果和文档列表对齐起来看。
- 文件列表现在也会直接显示本次搜索命中的关键词，扫一眼就知道每份资料为什么出现在结果里。
- 文件列表里的“命中词”可以直接点击，点一下就会拿这个词继续搜索，方便顺着资料往下钻。
- 搜索结果卡片里的“命中词”也支持直接点击，和文件列表保持同一套交互。
- 资料库页新增“搜索路径”和“返回上一步”，点深后可以回撤，不会因为继续搜索就丢掉上一个入口。
- 已建立“核心资料白名单”第一版，当前解读检索采用“核心资料优先、全库补充”的两段式策略，优先命中六爻规则、王虎应实战与古筮真诠体系。
- `data/raw/liuyao/六爻装卦断卦手册.md` 已正式纳入资料库，并加入六爻核心白名单。
- `src/data/liuyao-handbook-rules.js` 已把手册拆成结构化规则表，包含装卦步骤、用神映射、元忌仇神、旺衰规则、常见场景断法与应期判断。
- `findPreferredYongshen(question)` 可根据问题主题给出一版优先用神建议，后续可直接接入解读链。
- `npm run search:docs -- --core <query>` 可直接查看核心资料命中结果，方便后续做“白名单 vs 全库”准确性对比。
- `npm run eval:reading -- --provider local-rules <question>` 可直接生成“核心资料优先 vs 全库检索”的 A/B 解读对比报告，并落盘到 `data/processed/evals/`。
- `npm run eval:reading:batch -- --provider local-rules --limit 5` 可批量跑一组真实问题样例，快速看出两种检索策略在不同问题上的差异。
- `npm run eval:reading:scorecard` 会把当前 4 条真实问题的 A/B 对比结果整理成一份“人工判断表” Markdown/JSON，方便直接标注哪版更准。
- `npm run eval:reading:scorecard` 现在还会同时生成一个精简的 `*.reviews.template.json`，你只需要填写 `chosen / reason / inaccurate`，后续就能继续做自动汇总。
- `npm run eval:reading:apply-reviews` 会读取填写后的 `*.reviews.template.json`，自动回写判断表 JSON/Markdown，并刷新评审汇总页。
- 页面内正式默认检索策略已固定为 `core-first`；结果页会显示“检索策略”，并把“核心资料优先 / 全库检索 / 仅核心资料”以及“手册引导”状态一起写进单条卦例和 Markdown 导出。
- 已建立模型无关的 Prompt package 编排层，后续可直接接 OpenAI 或其他模型。
- 已实现 `remote-api` provider 占位调用和模型 JSON 响应解析层。
- 已实现问题澄清的远程 prompt / response 链路，页面切到远程 API 时会调用 `/api/clarify`。
- `npm run dev` 已支持 mock `/api/interpret`，页面可切换“本地规则 / 远程 API”。
- 服务端已提供 `GET /api/health`，页面会显示远程 provider/model 状态；健康接口会返回 `/api/clarify` 可用性。
- 服务端已具备 `INTERPRET_PROVIDER=openai` 骨架，配置 `OPENAI_API_KEY` 后可接 OpenAI Responses API。
- 服务端已具备 `INTERPRET_PROVIDER=minimax` 骨架，配置 `MINIMAX_API_KEY` 后可接 MiniMax Chat Completions API。
- `npm run dev` 会自动读取 `.env.local`，真实 API key 应放在 `.env.local`，并已被 `.gitignore` 忽略。
- 核心逻辑已覆盖 Node 内置测试。

LLM 尚未选型前，系统走 `local-rules` provider。后续选定模型后，只需要扩展 `interpretWithProvider()` 的 `remote-api` 分支，让它调用后端 `/api/interpret`。

## 5. 下一阶段前端工程化

当静态 MVP 验证通过后，建议拆成标准前端项目。

推荐技术栈：

- Next.js。
- React。
- TypeScript。
- Tailwind CSS。
- shadcn/ui。
- lucide-react。

建议目录：

```text
src/
  app/
    page.tsx
    library/page.tsx
    history/page.tsx
  components/
    CastWorkspace.tsx
    HexagramVisual.tsx
    ReadingPanel.tsx
    CoachingQuestions.tsx
    ActionExperiment.tsx
    LibraryManager.tsx
    HistoryList.tsx
  lib/
    hexagram.ts
    coaching.ts
    storage.ts
    safety.ts
  data/
    hexagrams.ts
```

第一轮拆分重点：

- 把摇卦和排卦逻辑迁到 `lib/hexagram.ts`。
- 把教练追问模板迁到 `lib/coaching.ts`。
- 把页面组件拆成可测试组件。
- 把本地存储封装成 `storage.ts`，便于后续替换为 API。

## 6. 后端演进

正式版本建议增加后端服务。

推荐后端：

- FastAPI：适合文档解析、RAG、任务队列。
- 或 Next.js API Routes：适合快速一体化。

核心 API：

```text
POST /api/cast
POST /api/interpret
GET  /api/history
POST /api/history
PATCH /api/history/:id
POST /api/library/upload
POST /api/library/reindex
GET  /api/library/files
```

后端模块：

```text
hexagram-engine     # 摇卦、排卦、变卦
agent-service       # Prompt 编排和模型调用
retrieval-service   # 向量检索
document-ingestion  # 文档解析、切分、索引
history-service     # 卦例与复盘
safety-service      # 高风险问题识别和边界提示
```

## 7. 数据库设计

MVP 后端建议使用 PostgreSQL。

核心表：

```text
cases
  id
  question
  clarified_question
  question_type
  lines
  original_hexagram
  changed_hexagram
  moving_lines
  interpretation
  action
  criteria
  status
  review
  created_at
  updated_at

documents
  id
  filename
  category
  status
  chunk_count
  created_at

document_chunks
  id
  document_id
  content
  metadata
  embedding
```

向量检索：

- 小规模：PostgreSQL + pgvector。
- 本地或私有部署：Chroma。
- 云端扩展：Pinecone / Qdrant Cloud。

## 8. RAG 接入流程

资料上传：

```text
上传或放入 data/raw 的 PDF / DOC / DOCX
  ↓
扫描 manifest
  ↓
抽取文本
  ↓
清洗
  ↓
按语义切分 chunk
  ↓
本地关键词检索验证
  ↓
生成 embedding
  ↓
写入向量库
```

解读时：

```text
用户问题 + 问题类型 + 本卦 + 变卦 + 动爻
  ↓
检索经典原文、断卦规则、案例笔记
  ↓
本地命中片段进入资料依据
  ↓
组装 Prompt
  ↓
调用 LLM
  ↓
返回解读、资料依据、追问、行动实验
```

## 9. Agent Prompt 规划

建议将 Prompt 分为四层：

- System：身份、边界、安全原则。
- Developer：输出结构、禁止项、资料引用规则。
- Tool context：起卦结果、RAG 检索结果、历史上下文。
- User：用户原始问题和澄清后的定问。

输出建议固定为 JSON，再由前端渲染：

```json
{
  "hexagram_summary": "",
  "source_basis": [],
  "interpretation": "",
  "coaching_questions": [],
  "action_experiment": {
    "action": "",
    "success_criteria": "",
    "risk_level": "low"
  },
  "safety_notice": ""
}
```

## 10. 测试计划

前端测试：

- 自动摇卦能生成 6 个爻。
- 手动输入能按初爻到上爻计算。
- 老阴、老阳能正确变爻。
- 本卦、变卦、动爻显示正确。
- 64 卦资料结构完整且名称、序号、二进制 key 唯一。
- 有经典文本的卦能返回卦辞、象辞、动爻爻辞。
- 未补经典文本的卦能优雅降级。
- 行动实验能保存。
- 历史卦例能查看。
- 资料上传后索引状态会变化。

后端测试：

- `/api/cast` 返回结构稳定。
- `/api/interpret` 不允许编造卦象。
- 高风险问题触发安全提醒。
- RAG 返回来源可追溯。
- 重复问卦能提示先复盘。

## 11. 发布节奏

### 阶段 1：静态 MVP

目标：

- 验证核心体验。
- 收集用户反馈。
- 确定页面信息架构。

交付：

- 当前 `index.html`。

### 阶段 2：Next.js 前端

目标：

- 组件化。
- 可维护。
- 适配真实 API。

交付：

- Next.js 应用。
- TypeScript 业务逻辑。
- 基础单元测试。

### 阶段 3：后端与数据库

目标：

- 持久化卦例。
- 多设备同步。
- 支持真实资料库。

交付：

- API 服务。
- PostgreSQL。
- 文件上传。

### 阶段 4：RAG 与 Agent

目标：

- 使用用户资料增强解读。
- 输出可引用依据。
- 支持不同解读风格。

交付：

- 文档解析。
- 向量检索。
- LLM 解读服务。

### 阶段 5：生产部署

目标：

- 域名、HTTPS、监控、日志。
- 账号系统和权限。
- 数据备份。

交付：

- 前端部署到 Vercel / Cloudflare Pages。
- 后端部署到 Render / Fly.io / Railway / 自有服务器。
- PostgreSQL + pgvector。
- 对象存储。

## 12. 当前版本限制

- 定问澄清和本地解读仍由规则 provider 生成，不是真实 LLM。
- 资料库是本地索引模拟，不是真实 embedding 检索。
- 数据只保存在当前浏览器。
- 卦辞、爻辞数据还需要补全为正式 64 卦资料库。
- 当前仅内置第一批常用卦经典文本，完整资料仍需后续导入。
- 当前已具备基础账号、权限、认证审计、运行时备份与恢复脚本，但生产级监控、备份归档和更完整的运维手册仍需继续补齐。

下一步最值得做的是：把当前静态模块迁移成 Next.js 项目，同时保留 `src/lib` 中已经可测试的规则引擎。
## 2026-04-28 Backend Progress

- `/api/cases` now supports richer server-side filters: `status`, `type`, `interpret_route`, `has_review`, `has_action`, and `limit`.
- SQLite `cases` summaries now expose direct action/review fields for history queries, including `action_text`, `action_criteria`, `review_actual_outcome`, `review_helpful_part`, and `review_new_understanding`.
- Anonymous session isolation remains in place through `gw_session`, so state and case queries are scoped per session owner.
- History UI now uses those richer filters through a main chip group plus secondary selects for interpret route, action status, and review status.
- Static asset responses now use a shared header helper with short cache policies for JS/CSS/SVG and `no-cache` for HTML, so refresh behavior is easier to verify and test.
- Request-side cookie parsing, boolean query parsing, and session cookie refresh logic are now also isolated in shared server helpers with dedicated tests.
- Library import now shows an inline status panel with accepted/rejected files, duplicate/format/size validation, and clearer next-step guidance instead of only a toast.
