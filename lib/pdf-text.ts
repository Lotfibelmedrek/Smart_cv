import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

const DEFAULT_MAX_CHARS = 12_000;
const DEFAULT_MAX_PAGES = 6;

export function cleanPdfText(value: string) {
  return value
    .replace(/\u0000/g, " ")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extrait le texte d'un PDF (6 premières pages max, 12 000 caractères max)
 * pour l'envoyer à l'IA sans dépasser le budget de tokens.
 */
export async function extractPdfText(
  data: Uint8Array,
  options: { maxChars?: number; maxPages?: number } = {}
): Promise<string> {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const maxPages = options.maxPages ?? DEFAULT_MAX_PAGES;

  const pdf = await getDocumentProxy(new Uint8Array(data));
  const totalPages = Math.max(1, pdf.numPages);
  const pages = Array.from({ length: Math.min(totalPages, maxPages) }, (_, index) => index + 1);
  const { text } = await extractText(pdf, { mergePages: true, pages });

  const cleaned = cleanPdfText(Array.isArray(text) ? text.join("\n") : text);
  return cleaned.length > maxChars ? `${cleaned.slice(0, maxChars)}…` : cleaned;
}
