import { jsPDF } from "jspdf";

export interface TailorPdfJob {
  title: string;
  company: string;
  wilaya?: string;
  level?: string;
  contract_type?: string;
}

export interface TailorPdfCandidate {
  name: string;
  email?: string | null;
  phone?: string | null;
  linkedin?: string | null;
  github?: string | null;
  education?: string;
  experience_years?: number;
  level?: string;
}

export interface TailorPdfContent {
  headline: string;
  summary: string;
  bullets: string[];
  keywords: string[];
  coverLetter: string;
}

const PAGE_BOTTOM = 282;

function ensureSpace(doc: jsPDF, y: number, needed: number) {
  if (y + needed > PAGE_BOTTOM) {
    doc.addPage();
    return 20;
  }

  return y;
}

function writeParagraph(
  doc: jsPDF,
  text: string,
  options: { x?: number; y: number; maxWidth?: number; fontSize?: number; lineHeight?: number; style?: "normal" | "bold" }
) {
  const x = options.x ?? 18;
  const maxWidth = options.maxWidth ?? 174;
  const lineHeight = options.lineHeight ?? 6;
  doc.setFont("helvetica", options.style ?? "normal");
  doc.setFontSize(options.fontSize ?? 10);
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  let y = options.y;

  for (const line of lines) {
    y = ensureSpace(doc, y, lineHeight);
    doc.text(line, x, y);
    y += lineHeight;
  }

  return y;
}

function fileSafe(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "cv"
  );
}

export function downloadTailoredCvPdf(
  candidate: TailorPdfCandidate,
  job: TailorPdfJob,
  content: TailorPdfContent
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text(candidate.name, 18, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Candidature : ${job.title}${job.company ? ` — ${job.company}` : ""}`, 18, 24);

  const contact = [candidate.email, candidate.phone, candidate.linkedin, candidate.github]
    .filter((value): value is string => Boolean(value && value.trim()))
    .join("  ·  ");

  let y = 44;
  doc.setTextColor(30, 41, 59);

  if (contact) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    y = writeParagraph(doc, contact, { y, fontSize: 9, lineHeight: 5 }) + 3;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(37, 99, 235);
  y = ensureSpace(doc, y, 8);
  doc.text("PROFIL", 18, y);
  y += 6;

  doc.setTextColor(30, 41, 59);
  y = writeParagraph(doc, content.summary, { y }) + 4;

  if (content.keywords.length > 0) {
    y = ensureSpace(doc, y, 14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text("COMPÉTENCES CLÉS", 18, y);
    y += 6;
    doc.setTextColor(30, 41, 59);
    y = writeParagraph(doc, content.keywords.join("  ·  "), { y, fontSize: 9.5 }) + 4;
  }

  y = ensureSpace(doc, y, 14);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(37, 99, 235);
  doc.text("POINTS FORTS POUR CE POSTE", 18, y);
  y += 7;

  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);

  for (const bullet of content.bullets) {
    y = writeParagraph(doc, `•  ${bullet}`, { x: 18, y, maxWidth: 172, lineHeight: 5.5 }) + 1.5;
  }

  if (candidate.education) {
    y += 3;
    y = ensureSpace(doc, y, 16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text("FORMATION", 18, y);
    y += 6;
    doc.setTextColor(30, 41, 59);
    y = writeParagraph(doc, candidate.education, { y }) + 4;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 130, 150);
  y = ensureSpace(doc, y + 4, 8);
  doc.text(
    `CV adapté à l'offre ${job.title} chez ${job.company}${job.wilaya ? ` (${job.wilaya})` : ""} — généré par Smart CV Matcher DZ`,
    18,
    y
  );

  doc.save(`cv-${fileSafe(candidate.name)}-${fileSafe(job.company)}.pdf`);
}

export function downloadCoverLetterPdf(
  candidate: TailorPdfCandidate,
  job: TailorPdfJob,
  content: TailorPdfContent
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(candidate.name, 18, 22);

  const contact = [candidate.email, candidate.phone].filter(Boolean).join("  ·  ");
  let y = 28;

  if (contact) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(contact, 18, y);
    y += 4;
  }

  y += 8;
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);

  if (job.company) {
    doc.text(`À l'attention de ${job.company}`, 18, y);
    y += 5;
  }

  if (job.wilaya) {
    doc.text(job.wilaya, 18, y);
    y += 5;
  }

  y += 8;

  const paragraphs = content.coverLetter
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  for (const paragraph of paragraphs) {
    y = writeParagraph(doc, paragraph, { y, lineHeight: 5.6 }) + 4;
  }

  y += 6;
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  y = ensureSpace(doc, y, 8);
  doc.text(`Objet : Candidature au poste de ${job.title}`, 18, y);

  doc.save(`lettre-motivation-${fileSafe(candidate.name)}-${fileSafe(job.company)}.pdf`);
}

export function downloadInterviewSummaryPdf(input: {
  targetRole: string;
  company?: string;
  average: number;
  label: string;
  feedback: string;
  answers: Array<{
    question: string;
    answer: string;
    score: number;
    feedback: string;
    strengths: string[];
    improvements: string[];
  }>;
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Rapport d'entretien simulé", 18, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  let y = 28;
  y = writeParagraph(
    doc,
    `Poste : ${input.targetRole}${input.company ? ` — ${input.company}` : ""}`,
    { y, lineHeight: 5.5 }
  );
  y = writeParagraph(
    doc,
    `Score moyen : ${input.average}/10 (${input.label})`,
    { y, lineHeight: 5.5, style: "bold" }
  );
  y = writeParagraph(doc, input.feedback, { y, lineHeight: 5.5 }) + 6;

  input.answers.forEach((answer, index) => {
    y = ensureSpace(doc, y, 30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(37, 99, 235);
    y = writeParagraph(doc, `Question ${index + 1} — ${answer.score}/10`, {
      y,
      lineHeight: 5.5,
      style: "bold",
    });
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "italic");
    y = writeParagraph(doc, answer.question, { y, lineHeight: 5, fontSize: 9.5 });
    doc.setFont("helvetica", "normal");
    y = writeParagraph(doc, `Votre réponse : ${answer.answer || "(vide)"}`, {
      y,
      lineHeight: 5,
      fontSize: 9,
    });
    y = writeParagraph(doc, `Feedback : ${answer.feedback}`, { y, lineHeight: 5, fontSize: 9 });

    if (answer.improvements.length > 0) {
      y = writeParagraph(doc, `À améliorer : ${answer.improvements.join(" ; ")}`, {
        y,
        lineHeight: 5,
        fontSize: 9,
      });
    }

    y += 4;
  });

  doc.save("rapport-entretien-smart-cv.pdf");
}
