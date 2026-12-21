import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { analyzeCvWithAi, normalizeCvAiCandidate } from "@/lib/cv-ai";
import { extractPdfText, cleanPdfText } from "@/lib/pdf-text";

const ENV_KEYS = ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_CHAT_MODEL"] as const;
let savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

const INPUT = {
  text: "Karim Benali\nDéveloppeur web junior\nCompétences : JavaScript, React, Node.js\nLicence informatique 2025\nEmail: karim@example.com",
  fullName: "Karim Benali",
  dreamCompany: "Yassir",
  targetRole: "Développeur Full Stack",
};

function chatResponse(content: string, status = 200) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status, headers: { "content-type": "application/json" } }
  );
}

function buildMinimalPdf(text: string) {
  const stream = `BT /F1 18 Tf 72 720 Td (${text.replace(/[()\\]/g, "\\$&")}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}

describe("CV AI analysis (OpenAI-compatible)", () => {
  it("returns null without an API key (demo mode preserved)", async () => {
    const fetchMock = vi.fn();
    const result = await analyzeCvWithAi(INPUT, { fetchImpl: fetchMock as unknown as typeof fetch });
    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the CV text to the configured model and normalizes the JSON profile", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    const fetchMock = vi.fn(async () =>
      chatResponse(
        "```json\n" +
          JSON.stringify({
            name: "Karim Benali",
            level: "Débutant / Junior",
            skills: ["JavaScript", "React", "Node.js", "javascript", "Git"],
            score: 78.6,
            education: "Licence Informatique",
            experience_years: "1",
            summary: "Développeur web junior motivé.",
            email: "karim@example.com",
            phone: null,
            linkedin: "https://linkedin.com/in/karim",
            github: null,
          }) +
          "\n```"
      )
    );

    const candidate = await analyzeCvWithAi(INPUT, { fetchImpl: fetchMock as unknown as typeof fetch });

    expect(candidate).toMatchObject({
      name: "Karim Benali",
      level: "Junior",
      skills: ["JavaScript", "React", "Node.js", "Git"],
      score: 79,
      education: "Licence Informatique",
      experience_years: 1,
      summary: "Développeur web junior motivé.",
      email: "karim@example.com",
      phone: null,
      linkedin: "https://linkedin.com/in/karim",
      github: null,
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(String(body.messages[1].content)).toContain("Développeur web junior");
    expect(String(body.messages[1].content)).toContain("Développeur Full Stack");
  });

  it("supports OpenAI-compatible providers, custom base URL and retries without response_format", async () => {
    process.env.OPENAI_API_KEY = "gsk_test";
    process.env.OPENAI_BASE_URL = "https://api.groq.com/openai/v1/";
    process.env.OPENAI_CHAT_MODEL = "llama-3.3-70b-versatile";
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.response_format) {
        return new Response(JSON.stringify({ error: "response_format not supported" }), { status: 400 });
      }
      return chatResponse(
        JSON.stringify({ name: "Karim", level: "Mid", skills: ["React"], score: 70, summary: "OK" })
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const candidate = await analyzeCvWithAi(INPUT);

    expect(candidate).toMatchObject({ name: "Karim", level: "Mid", skills: ["React"], score: 70 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(JSON.parse(String(init.body)).model).toBe("llama-3.3-70b-versatile");
  });

  it("falls back to null when the LLM call fails or returns garbage", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 500 })));
    await expect(analyzeCvWithAi(INPUT)).resolves.toBeNull();

    vi.stubGlobal("fetch", vi.fn(async () => chatResponse("not json at all")));
    await expect(analyzeCvWithAi(INPUT)).resolves.toBeNull();
  });

  it("normalizes messy LLM payloads and rejects empty ones", () => {
    expect(normalizeCvAiCandidate({}, INPUT)).toBeNull();
    expect(normalizeCvAiCandidate(null, INPUT)).toBeNull();

    const candidate = normalizeCvAiCandidate(
      {
        candidate: {
          level: "Confirmé / Expérimenté",
          skills: "Excel, SQL,  Power BI , sql",
          score: "120",
          experience_years: -3,
          summary: "",
        },
      },
      INPUT
    );
    expect(candidate).toMatchObject({
      name: "Karim Benali",
      level: "Mid",
      skills: ["Excel", "SQL", "Power BI"],
      score: 100,
      experience_years: 0,
    });
    expect(candidate?.summary).toContain("Développeur Full Stack");
  });
});

describe("PDF text extraction", () => {
  it("extracts text from a PDF and cleans whitespace", async () => {
    const text = await extractPdfText(buildMinimalPdf("Hello Smart CV Karim"));
    expect(text).toContain("Hello Smart CV Karim");
    expect(cleanPdfText("  a   b \n\n\n\n c  ")).toBe("a b\n\nc");
  });
});
