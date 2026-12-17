import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { publicUserSelect } from "../../../extras/public-user";
import { prismaClient } from "../../../integration/prisma";
import { geminiApiKey, geminiModel } from "../../../utils/environment";
import { createSecureRoute } from "../../middleware/session-middleware";

/**
 * POST /feeds/ai-search — natural-language (RAG-style) search.
 *
 * Retrieval: TF-IDF cosine ranking over post title (weighted x3), body and
 * comments, with light stemming, stop-word removal and a small developer
 * synonym map so questions like "posts about scaling databases" match posts
 * that talk about Postgres/Neon without using those exact words.
 *
 * Answer: if GEMINI_API_KEY is set, Gemini writes a short answer grounded
 * in the top retrieved posts; otherwise (or on any Gemini failure) an
 * extractive summary of the top results is returned. The endpoint always
 * works with no key and no paid services.
 */

export const aiSearchRoute = createSecureRoute();

const STOP_WORDS = new Set(
  (
    "a an the and or of to in on for with about what are is do does how why " +
    "when where who which people saying say said posts post tell me show " +
    "find give any some i you we they it this that from at by as be can " +
    "should would could there their them then than into over under more most"
  ).split(" ")
);

/** Small synonym map so natural questions match developer vocabulary. */
const SYNONYMS: Record<string, string[]> = {
  scaling: ["scale", "postgres", "database", "neon", "pooling", "performance"],
  scale: ["scaling", "performance", "database"],
  database: ["postgres", "postgresql", "sql", "neon", "db", "prisma"],
  databases: ["postgres", "postgresql", "sql", "neon", "db", "prisma"],
  ai: ["llm", "agent", "agents", "model", "gemini", "rag"],
  agent: ["agents", "llm", "ai", "automation"],
  agents: ["agent", "llm", "ai", "automation"],
  auth: ["authentication", "login", "session", "cookie", "cookies"],
  login: ["auth", "authentication", "session", "cookie"],
  cookie: ["cookies", "session", "auth", "samesite"],
  cookies: ["cookie", "session", "auth", "samesite"],
  deploy: ["deployment", "render", "vercel", "hosting", "production"],
  deployment: ["deploy", "render", "vercel", "hosting"],
  hosting: ["render", "vercel", "deploy", "free"],
  free: ["render", "vercel", "neon", "hosting", "tier"],
  frontend: ["react", "next", "ui", "vercel"],
  backend: ["api", "hono", "server", "prisma"],
  api: ["backend", "hono", "rest", "endpoint"],
  search: ["rag", "ranking", "tfidf", "semantic", "query"],
  performance: ["fast", "scaling", "cache", "optimistic"],
  bug: ["error", "fix", "issue", "debug"],
  errors: ["error", "bug", "fix"],
};

const STEM_FIXES: Record<string, string> = {
  scal: "scale",
  cooki: "cookie",
  databas: "database",
  deploy: "deploy",
  host: "hosting",
};

const stem = (word: string): string => {
  let stemmed = word;
  if (word.length > 5 && word.endsWith("ing")) stemmed = word.slice(0, -3);
  else if (word.length > 4 && word.endsWith("ed")) stemmed = word.slice(0, -2);
  else if (word.length > 4 && word.endsWith("es")) stemmed = word.slice(0, -2);
  else if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss"))
    stemmed = word.slice(0, -1);
  return STEM_FIXES[stemmed] ?? stemmed;
};

const rawQueryWords = (query: string): string[] =>
  query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));

const tokenize = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .map(stem);

type CorpusPost = {
  id: string;
  title: string;
  text: string;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
  author: { id: string; name: string | null; image: string | null };
  Comment: { content: string }[];
  _count: { Like: number; Comment: number };
};

type RankedPost = CorpusPost & { relevance: number; matchedTerms: string[] };

const rankPosts = (posts: CorpusPost[], query: string): RankedPost[] => {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || posts.length === 0) return [];

  // Query vector: original terms weight 1, synonym expansions weight 0.6.
  const queryWeights = new Map<string, number>();
  for (const rawWord of rawQueryWords(query)) {
    const token = stem(rawWord);
    queryWeights.set(token, Math.max(queryWeights.get(token) ?? 0, 1));
    const synonyms = [...(SYNONYMS[rawWord] ?? []), ...(SYNONYMS[token] ?? [])];
    for (const synonym of synonyms.map(stem)) {
      queryWeights.set(synonym, Math.max(queryWeights.get(synonym) ?? 0, 0.6));
    }
  }

  // Weighted term frequencies per document (title x3, body x1, comments x0.5).
  const docTermFreqs = posts.map((post) => {
    const freq = new Map<string, number>();
    const add = (text: string, weight: number) => {
      for (const token of tokenize(text)) {
        freq.set(token, (freq.get(token) ?? 0) + weight);
      }
    };
    add(post.title, 3);
    add(post.text, 1);
    for (const comment of post.Comment) add(comment.content, 0.5);
    return freq;
  });

  // Inverse document frequency across the corpus.
  const docFrequency = new Map<string, number>();
  for (const freq of docTermFreqs) {
    for (const term of freq.keys()) {
      docFrequency.set(term, (docFrequency.get(term) ?? 0) + 1);
    }
  }
  const idf = (term: string) =>
    Math.log(1 + posts.length / (1 + (docFrequency.get(term) ?? 0)));

  const queryVector = new Map<string, number>();
  let queryNorm = 0;
  for (const [term, weight] of queryWeights) {
    const value = weight * idf(term);
    queryVector.set(term, value);
    queryNorm += value * value;
  }
  queryNorm = Math.sqrt(queryNorm) || 1;

  const ranked = posts.map((post, index) => {
    const freq = docTermFreqs[index];
    let dot = 0;
    let docNorm = 0;
    const matchedTerms: string[] = [];
    for (const [term, count] of freq) {
      const value = (1 + Math.log(count)) * idf(term);
      docNorm += value * value;
      const queryValue = queryVector.get(term);
      if (queryValue) {
        dot += queryValue * value;
        if (queryTokens.includes(term)) matchedTerms.push(term);
      }
    }
    const relevance = dot / (queryNorm * (Math.sqrt(docNorm) || 1));
    return { ...post, relevance, matchedTerms };
  });

  return ranked
    .filter((post) => post.relevance > 0.003)
    .sort((a, b) => b.relevance - a.relevance);
};

const excerpt = (text: string, max = 280) =>
  text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;

const extractiveAnswer = (query: string, results: RankedPost[]): string => {
  if (results.length === 0) {
    return `No posts matched "${query}" yet. Try different words, or be the first to post about it.`;
  }
  const top = results.slice(0, 3);
  const lines = top.map((post, i) => {
    const author = post.author.name ?? "Anonymous";
    const firstSentence = post.text.split(/(?<=[.!?])\s+/)[0] ?? post.text;
    return `${i + 1}. "${post.title}" by ${author} — ${excerpt(firstSentence, 220)}`;
  });
  return (
    `Found ${results.length} relevant post${results.length === 1 ? "" : "s"} for "${query}". ` +
    `The closest matches:\n${lines.join("\n")}`
  );
};

const geminiAnswer = async (
  query: string,
  results: RankedPost[]
): Promise<string | null> => {
  if (!geminiApiKey || results.length === 0) return null;

  const context = results
    .slice(0, 5)
    .map(
      (post, i) =>
        `[${i + 1}] "${post.title}" by ${post.author.name ?? "Anonymous"}\n` +
        `${excerpt(post.text, 600)}` +
        (post.Comment.length
          ? `\nComments: ${post.Comment.slice(0, 3)
              .map((c) => excerpt(c.content, 160))
              .join(" | ")}`
          : "")
    )
    .join("\n\n");

  const prompt =
    `You answer questions about posts on DevLedger, a developer news community. ` +
    `Answer the question using ONLY the posts below. Be concise (under 120 words), ` +
    `mention post titles you draw from, and say so if the posts do not cover it.\n\n` +
    `Question: ${query}\n\nPosts:\n${context}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiApiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 400 },
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );
    if (!response.ok) return null;
    const json = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = json.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();
    return text || null;
  } catch {
    return null; // fall back to the extractive answer
  }
};

// Lightweight per-user rate limit (protects optional Gemini quota).
const requestLog = new Map<string, number[]>();
const isRateLimited = (userId: string): boolean => {
  const now = Date.now();
  const recent = (requestLog.get(userId) ?? []).filter(
    (time) => now - time < 60_000
  );
  recent.push(now);
  requestLog.set(userId, recent);
  return recent.length > 20;
};

const aiSearchSchema = z.object({
  query: z.string().trim().min(2, "Ask a slightly longer question").max(300),
  limit: z.number().int().min(1).max(20).optional(),
});

aiSearchRoute.post("/", zValidator("json", aiSearchSchema), async (context) => {
  const user = context.get("user");
  if (isRateLimited(user.id)) {
    return context.json(
      { message: "Too many AI searches — wait a minute and try again." },
      429
    );
  }

  const { query, limit = 10 } = context.req.valid("json");

  const corpus = await prismaClient.post.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      author: { select: publicUserSelect },
      Comment: { select: { content: true }, orderBy: { createdAt: "desc" }, take: 10 },
      _count: { select: { Like: true, Comment: true } },
    },
  });

  const ranked = rankPosts(corpus as CorpusPost[], query);
  const results = ranked.slice(0, limit);

  const generated = await geminiAnswer(query, results);

  return context.json({
    success: true,
    query,
    answer: generated ?? extractiveAnswer(query, results),
    answerSource: generated ? "gemini" : "extractive",
    data: results.map((post) => ({
      id: post.id,
      title: post.title,
      text: post.text,
      authorId: post.authorId,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      author: post.author,
      likeCount: post._count.Like,
      commentCount: post._count.Comment,
      relevance: Math.round(post.relevance * 1000) / 1000,
      matchedTerms: post.matchedTerms,
    })),
    meta: { count: results.length, corpusSize: corpus.length },
  });
});
