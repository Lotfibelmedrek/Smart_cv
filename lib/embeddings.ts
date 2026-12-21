export const EMBEDDING_DIM = 1536;

const STOPWORDS = new Set([
  "le", "la", "les", "de", "des", "du", "un", "une", "et", "en", "à", "au", "aux",
  "pour", "avec", "sur", "dans", "est", "sont", "ce", "cette", "ces", "il", "elle",
  "ils", "elles", "je", "tu", "nous", "vous", "on", "the", "a", "an", "and", "or",
  "of", "to", "in", "for", "with", "on", "at", "is", "are", "as", "by", "be", "this",
  "that", "from", "your", "you", "our", "we", "it", "its", "not", "have", "has",
  // Arabe (mots vides courants)
  "في", "من", "على", "إلى", "الى", "عن", "مع", "هذا", "هذه", "ذلك", "التي", "الذي",
  "الذين", "أن", "ان", "إن", "او", "أو", "و", "ثم", "كان", "كانت", "هو", "هي", "هم",
  "تم", "لدى", "كل", "بعد", "قبل", "حتى", "لا", "ما", "لم", "لن", "قد", "كما", "بين",
  "عند", "خلال", "حول", "دون", "غير", "نفس", "أي", "اي", "به", "بها", "له", "لها",
  "والى", "ومن", "وفي", "على", "إذ", "إذا", "اذا",
]);

export function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Diacritiques et tatweel arabes
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .toLowerCase();
}

export function tokenize(value: string) {
  return normalizeText(value)
    // \p{L} conserve les lettres arabes, cyrilliques, etc. (tous les domaines, FR/EN/AR)
    .replace(/[^\p{L}\p{N}+#.]+/gu, " ")
    .split(" ")
    .map((token) => token.replace(/^\.+|\.+$/g, ""))
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function hashString(value: string) {
  let hash = 0x811c9dc5;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash >>> 0;
}

function normalizeVector(vector: number[]) {
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (norm === 0) {
    return vector;
  }
  return vector.map((value) => value / norm);
}

/**
 * Deterministic local embedding used when no external embedding provider is
 * configured. Hashing bag-of-words + bigrams gives useful lexical similarity
 * without any API key, so the demo always works.
 */
export function localEmbedding(text: string): number[] {
  const tokens = tokenize(text);
  const vector = new Array<number>(EMBEDDING_DIM).fill(0);
  const counts = new Map<number, number>();

  for (const token of tokens) {
    const index = hashString(token) % EMBEDDING_DIM;
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }

  for (let index = 0; index < tokens.length - 1; index += 1) {
    const bigram = `${tokens[index]}_${tokens[index + 1]}`;
    const bigramIndex = hashString(bigram) % EMBEDDING_DIM;
    vector[bigramIndex] += 0.6;
  }

  for (const [index, count] of counts) {
    vector[index] += 1 + Math.log(count);
  }

  return normalizeVector(vector);
}

export function cosineSimilarity(a: number[], b: number[]) {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let index = 0; index < length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function toPgVector(vector: number[]) {
  return `[${vector.map((value) => value.toFixed(6)).join(",")}]`;
}

export function isEmbeddingApiEnabled() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

function fitDimension(vector: number[]) {
  if (vector.length === EMBEDDING_DIM) {
    return normalizeVector(vector);
  }

  const fitted = new Array<number>(EMBEDDING_DIM).fill(0);
  const length = Math.min(vector.length, EMBEDDING_DIM);

  for (let index = 0; index < length; index += 1) {
    fitted[index] = vector[index];
  }

  return normalizeVector(fitted);
}

async function openAiEmbedMany(texts: string[]): Promise<number[][]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small",
        input: texts,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`OpenAI embeddings responded ${response.status}`);
    }

    const payload = (await response.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };

    const embeddings = payload.data
      ?.map((item) => item.embedding)
      .filter((embedding): embedding is number[] => Array.isArray(embedding));

    if (!embeddings || embeddings.length !== texts.length) {
      throw new Error("Invalid embeddings payload");
    }

    return embeddings.map(fitDimension);
  } finally {
    clearTimeout(timeout);
  }
}

export async function embedMany(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  if (isEmbeddingApiEnabled()) {
    try {
      const results: number[][] = [];

      for (let index = 0; index < texts.length; index += 96) {
        const chunk = texts.slice(index, index + 96);
        const embeddings = await openAiEmbedMany(chunk);
        results.push(...embeddings);
      }

      return results;
    } catch (error) {
      console.warn("[embeddings] OpenAI unavailable, falling back to local embeddings:", error);
    }
  }

  return texts.map(localEmbedding);
}

export async function embedText(text: string): Promise<number[]> {
  const [embedding] = await embedMany([text]);
  return embedding;
}
