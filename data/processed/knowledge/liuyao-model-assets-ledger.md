# 六爻模型无关资产清单

- 生成时间：2026-05-05T18:47:40.413Z
- 资产项总数：8
- 结构化规则条数：9
- 正式知识卡：60
- 类似卦例记忆卡：21
- 案例规则卡：13
- 知识域数：14

## 这份清单回答什么

- 它回答的是：如果以后换模型，哪些六爻知识和判断骨架可以被新模型直接继承。
- 只要知识已经落进规则文件、知识卡片、案例记忆、案例规则卡或结构化判断逻辑，就不依赖当前模型的“临时记住”。
- `full` 表示换模型后可直接继承；`partial` 表示资产本身可继承，但效果仍部分取决于新模型对 prompt/context 的遵循度。

## 分层概况

| 层级 | 资产数 | full | partial |
| --- | ---: | ---: | ---: |
| structured_rules | 1 | 1 | 0 |
| knowledge_cards | 1 | 1 | 0 |
| case_memory | 1 | 1 | 0 |
| case_rule_cards | 1 | 1 | 0 |
| judgment_engine | 1 | 1 | 0 |
| mounting_engine | 1 | 1 | 0 |
| prompt_context | 1 | 0 | 1 |
| output_translation | 1 | 1 | 0 |

## 资产明细

| 资产 | 层级 | 可继承性 | 状态 | 路径 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 六爻手册结构化规则 | structured_rules | full | active | src/data/liuyao-handbook-rules.js | 规则已写成数据结构，换模型后仍可直接参与装卦、用神、旺衰、应期判断。 |
| 正式知识卡片库 | knowledge_cards | full | active | src/data/liuyao-knowledge-cards.js | 资料已抽成稳定知识卡，换模型后仍可通过 prompt/context 直接调用。 |
| 类似卦例记忆卡 | case_memory | full | active | src/data/liuyao-case-index.js | 类似卦例已变成结构化索引，不依赖当前模型记忆。 |
| 案例派生规则卡 | case_rule_cards | full | active | src/data/liuyao-case-rule-cards.js | 稳定案例教训已沉淀成正式规则卡，换模型后可直接继承。 |
| 结构化判断骨架 | judgment_engine | full | active | src/lib/liuyao-judgment.js | 支持项、牵制项、世应关系、动爻重点、案例规则排序都在本地规则层完成。 |
| 装卦计算骨架 | mounting_engine | full | active | src/lib/liuyao-mounting.js | 卦宫、世应、六亲、六神、旬空、月破等装卦结果由本地逻辑计算。 |
| 知识与规则接入层 | prompt_context | partial | active | src/lib/prompt-builder.js | 换模型后仍能接入同一批知识资产，但具体吃得多深取决于新模型的遵循度。 |
| 规则主导的结论翻译层 | output_translation | full | active | src/lib/agent.js | 题型结论翻译、行动建议、反证信号等已大量规则化，换模型时仍可保底输出。 |

## 当前判断

- 当前已经有一批真正模型无关的六爻资产：规则骨架、知识卡、案例记忆、案例规则卡、装卦与判断引擎。
- 真正还会受模型影响的，主要是 prompt 接入层和最后的人话组织层。
- 所以后续继续“吃透资料”的重点，应该是把更多知识往 `full` 资产里沉，而不是只让模型在对话里临时理解。
