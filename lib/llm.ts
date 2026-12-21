const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export function isLlmEnabled() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function getLlmConfig() {
  return {
    apiKey: process.env.OPENAI_API_KEY?.trim() ?? "",
    // Permet aussi les fournisseurs compatibles OpenAI (Groq, Gemini, OpenRouter…).
    baseUrl: (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, ""),
    model: process.env.OPENAI_CHAT_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
  };
}

function stripCodeFence(value: string) {
  const trimmed = value.trim();
  if (!trimmed.startsWith("```")) {
    return trimmed;
  }

  return trimmed
    .replace(/^```[a-zA-Z0-9_-]*\s*/u, "")
    .replace(/```$/u, "")
    .trim();
}

async function callChatCompletion(
  config: { apiKey: string; baseUrl: string; model: string },
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
  signal: AbortSignal,
  fetchImpl: typeof fetch
) {
  return fetchImpl(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.3,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal,
  });
}

/**
 * Appelle un LLM compatible OpenAI et renvoie l'objet JSON parsé, ou `null`
 * si aucune clé n'est configurée / si l'appel échoue (l'appelant décide du
 * repli local). Les prompts demandent explicitement un objet JSON.
 */
export async function chatJson<T>(
  systemPrompt: string,
  userPrompt: string,
  options: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}
): Promise<T | null> {
  if (!isLlmEnabled()) {
    return null;
  }

  const config = getLlmConfig();
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 30_000);

  try {
    let response = await callChatCompletion(config, systemPrompt, userPrompt, true, controller.signal, fetchImpl);

    // Certains fournisseurs compatibles OpenAI refusent `response_format`.
    if (response.status === 400) {
      response = await callChatCompletion(config, systemPrompt, userPrompt, false, controller.signal, fetchImpl);
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`LLM responded ${response.status}: ${body.slice(0, 200)}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;

    if (!content) {
      return null;
    }

    return JSON.parse(stripCodeFence(content)) as T;
  } catch (error) {
    console.warn("[llm] Falling back to local generation:", error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Small OpenAI-compatible JSON helper. Always falls back to the provided local
 * result so the app keeps working without any API key (demo mode).
 */
export async function generateJson<T>(
  systemPrompt: string,
  userPrompt: string,
  fallback: T
): Promise<T> {
  const result = await chatJson<T>(systemPrompt, userPrompt, { timeoutMs: 25_000 });
  return result ?? fallback;
}
