export function searchChunks(chunks, query, options = {}) {
  const limit = options.limit || 8;
  const filter = typeof options.filter === "function" ? options.filter : null;
  const scoreBoost = typeof options.scoreBoost === "function" ? options.scoreBoost : null;
  const excludeIds = new Set(options.excludeIds || []);
  const terms = tokenize(query);
  if (!terms.length) return [];

  return chunks
    .filter((chunk) => !excludeIds.has(chunk.id))
    .filter((chunk) => (filter ? filter(chunk) : true))
    .map((chunk) => {
      const content = chunk.content || "";
      const matchedTerms = terms.filter((term) => content.includes(term));
      const score = terms.reduce((sum, term) => sum + countOccurrences(content, term) * term.length, 0);
      const boost = scoreBoost ? Number(scoreBoost(chunk, { matchedTerms, score })) || 0 : 0;
      return {
        ...chunk,
        score: score + (matchedTerms.length ? 10 : 0) + boost,
        matchedTerms,
        snippet: makeSnippet(content, terms),
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.characters - a.characters)
    .slice(0, limit);
}

export function tokenize(query) {
  return Array.from(
    new Set(
      query
        .trim()
        .split(/[\s,，。；;、]+/)
        .map((item) => item.trim())
        .filter((item) => item.length >= 2)
    )
  );
}

function countOccurrences(text, term) {
  let count = 0;
  let position = 0;
  while (term && position < text.length) {
    const index = text.indexOf(term, position);
    if (index < 0) break;
    count += 1;
    position = index + term.length;
  }
  return count;
}

function makeSnippet(text, terms) {
  const first = terms
    .map((term) => text.indexOf(term))
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)[0];
  const start = Math.max(0, (first || 0) - 80);
  const end = Math.min(text.length, start + 240);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}
