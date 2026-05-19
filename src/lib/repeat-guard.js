const DEFAULT_WINDOW_DAYS = 7;
const SIMILARITY_THRESHOLD = 0.78;

export function findRecentSimilarCase({ question, type, history = [], now = new Date(), windowDays = DEFAULT_WINDOW_DAYS }) {
  const normalizedQuestion = normalizeQuestion(question);
  if (!normalizedQuestion) return null;

  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  return history
    .filter((item) => item?.question && item.createdAt)
    .filter((item) => new Date(item.createdAt).getTime() >= cutoff)
    .filter((item) => item.status !== "已复盘")
    .filter((item) => !type || !item.type || item.type === type)
    .map((item) => ({
      item,
      similarity: questionSimilarity(normalizedQuestion, normalizeQuestion(item.question)),
    }))
    .filter((match) => match.similarity >= SIMILARITY_THRESHOLD)
    .sort((a, b) => b.similarity - a.similarity || new Date(b.item.createdAt) - new Date(a.item.createdAt))[0]?.item || null;
}

export function normalizeQuestion(question) {
  return String(question || "")
    .toLowerCase()
    .replace(/[？?！!，,。.、；;：“”"'‘’（）()\s]/g, "")
    .replace(/我想问一下|我想问|想问一下|想问|请问|最近|现在|目前/g, "")
    .trim();
}

export function questionSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) / Math.max(a.length, b.length);

  const aTokens = bigrams(a);
  const bTokens = bigrams(b);
  if (!aTokens.size || !bTokens.size) return 0;

  let intersection = 0;
  aTokens.forEach((token) => {
    if (bTokens.has(token)) intersection += 1;
  });
  return (2 * intersection) / (aTokens.size + bTokens.size);
}

function bigrams(value) {
  if (value.length <= 1) return new Set([value]);
  const tokens = new Set();
  for (let index = 0; index < value.length - 1; index += 1) {
    tokens.add(value.slice(index, index + 2));
  }
  return tokens;
}
