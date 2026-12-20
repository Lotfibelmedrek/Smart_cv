export function isLlmEnabled() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

/**
 * Small OpenAI JSON helper. Always falls back to the provided local result so
 * the app keeps working without any API key (demo mode).
 */
export async function generateJson<T>(
  systemPrompt: string,
  userPrompt: string,
  fallback: T
): Promise<T> {
  if (!isLlmEnabled()) {
    return fallback;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`OpenAI chat responded ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;

    if (!content) {
      return fallback;
    }

    return JSON.parse(content) as T;
  } catch (error) {
    console.warn("[llm] Falling back to local generation:", error);
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
