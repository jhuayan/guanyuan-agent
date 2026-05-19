import { matchCoreLibraryEntry, selectCoreLibraryProfile } from "../data/core-library.js";
import { buildHexagram } from "./hexagram.js";
import { searchChunks } from "./search.js";

const CHUNK_URL = "./data/processed/chunks/chunks.jsonl";
let chunkCache = null;

export const RETRIEVAL_STRATEGY = {
  coreFirst: "core-first",
  fullLibrary: "full-library",
  coreOnly: "core-only",
};

export const DEFAULT_RETRIEVAL_STRATEGY = RETRIEVAL_STRATEGY.coreFirst;

export async function retrieveSourcesForCast({ question, type, lines, limit = 3, strategy = DEFAULT_RETRIEVAL_STRATEGY }) {
  const chunks = await loadChunks();
  if (!chunks.length) return [];

  return retrieveSourcesFromChunks(chunks, { question, type, lines, limit, strategy });
}

export function retrieveSourcesFromChunks(chunks, { question, type, lines, limit = 3, strategy = DEFAULT_RETRIEVAL_STRATEGY }) {
  const hexagram = buildHexagram(lines);
  const query = buildRetrievalQuery({
    question,
    type,
    primary: hexagram.primary,
    changed: hexagram.changed,
    moving: hexagram.moving,
  });

  const profile = selectCoreLibraryProfile({ question, type, lines, query });
  if (strategy === RETRIEVAL_STRATEGY.fullLibrary) {
    return searchChunks(chunks, query, { limit })
      .map((result) => mapChunkResultToSource(result, { profile, tier: "full-library", strategy }));
  }

  if (strategy === RETRIEVAL_STRATEGY.coreOnly) {
    return searchChunks(chunks, query, {
      limit,
      filter: (chunk) => Boolean(matchCoreLibraryEntry(chunk.filename, profile)),
      scoreBoost: (chunk) => matchCoreLibraryEntry(chunk.filename, profile)?.boost || 0,
    }).map((result) => mapChunkResultToSource(result, { profile, tier: "core", strategy }));
  }

  const coreResults = searchChunks(chunks, query, {
    limit,
    filter: (chunk) => Boolean(matchCoreLibraryEntry(chunk.filename, profile)),
    scoreBoost: (chunk) => matchCoreLibraryEntry(chunk.filename, profile)?.boost || 0,
  }).map((result) => mapChunkResultToSource(result, { profile, tier: "core", strategy }));

  if (coreResults.length >= limit) {
    return coreResults.slice(0, limit);
  }

  const supplementalResults = searchChunks(chunks, query, {
    limit: Math.max(limit * 3, 8),
    excludeIds: coreResults.map((item) => item.chunkId),
  }).map((result) => mapChunkResultToSource(result, { profile, tier: "supplemental", strategy }));

  return [...coreResults, ...supplementalResults].slice(0, limit);
}

export async function searchLocalSources(query, limit = 6) {
  const chunks = await loadChunks();
  if (!chunks.length) return [];
  return searchChunks(chunks, query, { limit }).map(mapChunkResultToSource);
}

export function collectMatchedFilenames(sources = []) {
  return Array.from(
    new Set(
      sources
        .map((source) => String(source?.filename || "").trim())
        .filter(Boolean)
    )
  );
}

export function collectMatchedTermsByFilename(sources = []) {
  const grouped = new Map();
  for (const source of sources) {
    const filename = String(source?.filename || "").trim();
    if (!filename) continue;
    const existing = grouped.get(filename) || new Set();
    for (const term of source?.matchedTerms || []) {
      if (term) existing.add(term);
    }
    grouped.set(filename, existing);
  }

  return Object.fromEntries(
    Array.from(grouped.entries()).map(([filename, terms]) => [filename, Array.from(terms)])
  );
}

export function buildRetrievalQuery({ question, type, primary, changed, moving }) {
  return [question, type, primary, changed, moving, inferDomainTerms(question, type)].filter(Boolean).join(" ");
}

export async function loadChunks() {
  if (chunkCache) return chunkCache;

  try {
    const response = await fetch(CHUNK_URL);
    if (!response.ok) {
      chunkCache = [];
      return chunkCache;
    }
    const text = await response.text();
    chunkCache = text
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    return chunkCache;
  } catch {
    chunkCache = [];
    return chunkCache;
  }
}

export function mapChunkResultToSource(result, options = {}) {
  const profile = options.profile || selectCoreLibraryProfile();
  const entry = matchCoreLibraryEntry(result.filename, profile);
  const tier = options.tier || (entry ? "core" : "supplemental");
  const strategy = options.strategy || DEFAULT_RETRIEVAL_STRATEGY;
  return {
    title: `${result.filename} · ${result.id}`,
    body: result.snippet,
    content: (result.content || "").replace(/\s+/g, " ").trim(),
    chunkId: result.id,
    filename: result.filename,
    category: result.category,
    score: result.score,
    characters: result.characters || 0,
    matchedTerms: result.matchedTerms || [],
    libraryTier: tier,
    coreRole: entry?.role || "",
    retrievalProfile: profile.id,
    retrievalStrategy: strategy,
  };
}

function inferDomainTerms(question, type) {
  const terms = ["用神", "世应", "动爻"];
  if (type === "事业" || /工作|事业|换工作|跳槽|项目|合作|升职/.test(question)) {
    terms.push("官鬼", "父母", "妻财", "应期");
  }
  if (type === "感情" || /感情|关系|复合|婚|恋/.test(question)) {
    terms.push("妻财", "官鬼", "六合", "冲克");
  }
  if (type === "财务" || /财|钱|投资|收入/.test(question)) {
    terms.push("妻财", "兄弟", "子孙", "财爻");
  }
  return terms.join(" ");
}
