export function chunkText(text, options = {}) {
  const targetSize = options.targetSize || 900;
  const overlap = options.overlap || 120;
  const minSize = options.minSize || 120;
  const paragraphs = normalizeText(text)
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = "";

  for (const paragraph of paragraphs) {
    if (!buffer) {
      buffer = paragraph;
      continue;
    }

    if (`${buffer}\n\n${paragraph}`.length <= targetSize) {
      buffer = `${buffer}\n\n${paragraph}`;
      continue;
    }

    pushChunk(chunks, buffer, minSize);
    buffer = withOverlap(buffer, overlap, paragraph);
  }

  pushChunk(chunks, buffer, minSize);
  return chunks.map((content, index) => ({
    index,
    content,
    characters: content.length,
  }));
}

export function normalizeText(text) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function pushChunk(chunks, content, minSize) {
  const normalized = content.trim();
  if (normalized.length >= minSize) {
    chunks.push(normalized);
  } else if (chunks.length && normalized) {
    chunks[chunks.length - 1] = `${chunks[chunks.length - 1]}\n\n${normalized}`;
  } else if (normalized) {
    chunks.push(normalized);
  }
}

function withOverlap(previous, overlap, next) {
  if (!overlap || previous.length <= overlap) {
    return next;
  }
  const tail = previous.slice(-overlap);
  const cleanTail = tail.replace(/^[^\n。！？；]*[。！？；\n]?/, "").trim();
  return cleanTail ? `${cleanTail}\n\n${next}` : next;
}
