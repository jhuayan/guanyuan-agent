# PDF / Word 资料导入说明

## 1. 当前资料放置方式

把原始资料放到：

```text
data/raw/
```

支持的文件类型：

- `.pdf`
- `.doc`
- `.docx`
- `.pptx`
- `.md`
- `.txt`

扫描资料：

```bash
npm run scan:docs
```

扫描后会生成：

```text
data/manifest.json
```

manifest 会记录：

- 文件名。
- 文件路径。
- 文件类型。
- 文件大小。
- 当前状态。

抽取正文：

```bash
npm run extract:docs
```

抽取后会生成：

```text
data/processed/text/
data/processed/extraction-report.json
```

切分资料：

```bash
npm run chunk:docs
```

切分后会生成：

```text
data/processed/chunks/chunks.jsonl
data/processed/chunks/index.json
```

本地检索：

```bash
npm run search:docs -- 用神 动爻
```

预览将来传给 LLM 的 Prompt package：

```bash
npm run prompt:preview -- 我最近适不适合换工作
```

网页起卦时会自动读取：

```text
data/processed/chunks/chunks.jsonl
```

并将命中的片段展示到结果页的“资料依据”区域。资料库页面也会读取 `manifest`、抽取报告和 chunk 索引，显示真实处理状态，并提供网页内检索调试。

因为浏览器需要通过 HTTP 读取本地文件，预览网站时请使用：

```bash
npm run dev
```

## 2. 当前抽取能力

当前项目已经支持：

- `.txt` / `.md`：直接读取。
- `.doc` / `.docx`：通过 macOS `textutil` 抽取。
- `.pptx`：解压并抽取 slide XML 文本。
- 文本型 PDF：优先使用 `PDFKit` 抽取。
- 扫描版 PDF：可通过本地 `Vision OCR` 做二次补录。
- 老 `.ppt`：可通过 `Quick Look` 预览图 + `Vision OCR` 单独补录。

当前补录脚本：

```bash
npm run retry:ocr:pdfs
```

对当前抽取报告里仍然失败的 PDF 做一轮 OCR 重试。

```bash
npm run retry:ocr:preview -- 'data/raw/fengshui/J风水讲义C（上）.ppt'
```

对无法直接抽取的单个文件，走“系统预览图 + OCR”的补录链路。

## 3. PDF、DOC、DOCX 的处理差异

### 3.1 PDF

PDF 需要先判断来源：

- 可复制文字的 PDF：可以直接抽取文本。
- 扫描版 PDF：需要 OCR。

当前实现：

- 文本型 PDF：`PDFKit`
- 扫描型 PDF：macOS `Vision OCR`

### 3.2 DOCX

DOCX 是 OpenXML 格式，比较适合程序解析。

当前实现：

- macOS `textutil`

### 3.3 DOC

`.doc` 是老版 Word 二进制格式，不如 `.docx` 稳定。

当前实现：

- macOS `textutil`

### 3.4 PPTX / PPT

- `.pptx`：当前已支持直接抽取 slide 文本。
- `.ppt`：不走正文解析，建议走 `Quick Look + OCR` 补录。

## 4. 后续处理流程

```text
data/raw/
  ↓
扫描 manifest
  ↓
文本抽取
  ↓
data/processed/text/
  ↓
清洗与规范化
  ↓
切分 chunk
  ↓
data/processed/chunks/
  ↓
生成 embedding
  ↓
向量数据库
```

## 5. 建议的资料命名

为了后面自动识别主题，建议文件名包含类型和主题：

```text
经典-乾卦原文.pdf
规则-六爻用神取法.docx
案例-事业-换工作合集.pdf
风格-温和教练式解读范例.docx
```

## 6. 建议的资料分类

后续导入时会映射到这些分类：

- `classics`：经典原文、卦辞、爻辞、象传。
- `rules`：六爻规则、断卦方法、用神、世应。
- `cases`：历史卦例。
- `style`：希望 Agent 模仿的表达风格。
- `safety`：边界提醒、禁止表达、高风险处理规则。

## 7. 当前版本状态

当前已经完成：

- 本地原始资料目录。
- 文件扫描。
- manifest 生成。
- 前端上传支持 `.pdf/.doc/.docx/.pptx`。
- TXT、DOC、DOCX、PPTX 文本抽取。
- PDFKit PDF 抽取。
- 本地 Vision OCR。
- 文本切分。
- 本地关键词检索。

当前还没有完成：

- 向量 embedding。
- 向量检索。
- 大规模异步导入队列。
- Windows / Linux 通用 OCR 流程。

当前这一版在 macOS 本地环境下，已经可以把文本型 PDF、扫描版 PDF、DOC、DOCX、PPTX，以及需要补录的单个 `.ppt` 资料纳入统一资料库流程。
