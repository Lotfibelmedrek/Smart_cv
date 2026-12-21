import { describe, expect, it } from "vitest";

import { buildTailoredCv } from "@/lib/cv-tailor";
import { cosineSimilarity, localEmbedding, normalizeText, tokenize } from "@/lib/embeddings";
import {
  evaluateAnswer,
  generateQuestions,
  inferSkillsForRole,
  summarizeInterview,
  type InterviewAnswer,
} from "@/lib/interview";
import { computeMatchScore, computeSkillOverlap, explainMatch, formatSalary } from "@/lib/matching";
import type { Candidate } from "@/lib/types";

const candidate: Candidate = {
  name: "Amina Test",
  level: "Junior",
  skills: ["Python", "FastAPI", "SQL", "Git"],
  score: 64,
  education: "Master ESTIN 2025",
  experience_years: 1,
  summary: "Étudiante en informatique passionnée par le développement backend.",
  email: "amina@example.dz",
  phone: null,
};

describe("embeddings", () => {
  it("normalizes accents and lowercases text", () => {
    expect(normalizeText("Développeur SÉNIOR à Oran")).toBe("developpeur senior a oran");
  });

  it("removes stopwords and short tokens", () => {
    const tokens = tokenize("Le développeur et la base de données");
    expect(tokens).toContain("developpeur");
    expect(tokens).toContain("donnees");
    expect(tokens).not.toContain("le");
    expect(tokens).not.toContain("et");
  });

  it("produces deterministic normalized vectors", () => {
    const first = localEmbedding("Python FastAPI PostgreSQL Docker");
    const second = localEmbedding("Python FastAPI PostgreSQL Docker");
    expect(first).toEqual(second);
    expect(first).toHaveLength(1536);

    const norm = Math.sqrt(first.reduce((sum, value) => sum + value * value, 0));
    expect(norm).toBeCloseTo(1, 5);
  });

  it("scores related texts higher than unrelated ones", () => {
    const job = localEmbedding("Développeur Backend Python FastAPI PostgreSQL Docker API");
    const related = localEmbedding("Développeur Python FastAPI API REST PostgreSQL");
    const unrelated = localEmbedding("Designer graphique illustration Photoshop identité visuelle");

    expect(cosineSimilarity(job, related)).toBeGreaterThan(cosineSimilarity(job, unrelated));
  });

  it("keeps non-Latin scripts (Arabic) in tokens", () => {
    const tokens = tokenize("ممرض في مستشفى الجزائر");
    expect(tokens).toContain("ممرض");
    expect(tokens).toContain("مستشفى");
    expect(tokens).not.toContain("في");
  });
});

describe("matching", () => {
  it("computes skill overlap ignoring case", () => {
    const overlap = computeSkillOverlap(["python", "React"], ["Python", "FastAPI", "React", "Docker"]);
    expect(overlap.matched).toEqual(["Python", "React"]);
    expect(overlap.missing).toEqual(["FastAPI", "Docker"]);
    expect(overlap.coverage).toBeCloseTo(0.5);
  });

  it("handles jobs without skills", () => {
    expect(computeSkillOverlap(["Python"], []).coverage).toBe(0);
  });

  it("matches equivalent skills across sectors (aliases, accents, word order)", () => {
    const health = computeSkillOverlap(
      ["Soins infirmier", "Dossier patient", "premiers secours"],
      ["Soins infirmiers", "Dossier patient informatisé", "Premiers secours", "Hygiène hospitalière"]
    );
    expect(health.matched).toEqual(["Soins infirmiers", "Dossier patient informatisé", "Premiers secours"]);

    const finance = computeSkillOverlap(
      ["Comptabilite generale", "English", "Gestion des stocks"],
      ["Comptabilité générale", "Anglais", "Gestion des stocks"]
    );
    expect(finance.matched).toHaveLength(3);
  });

  it("blends semantic similarity and skill coverage into a bounded score", () => {
    expect(computeMatchScore(1, 1)).toBe(100);
    expect(computeMatchScore(0, 0)).toBe(0);
    expect(computeMatchScore(5, -2)).toBe(55);
    expect(computeMatchScore(Number.NaN, 0.5)).toBeGreaterThanOrEqual(0);
  });

  it("explains the match with coverage, similarity and missing skills", () => {
    const explanation = explainMatch({
      similarity: 0.42,
      matched: ["Python"],
      missing: ["Docker", "Redis"],
      jobSkills: ["Python", "Docker", "Redis"],
    });

    expect(explanation).toContain("33 %");
    expect(explanation).toContain("42 %");
    expect(explanation).toContain("Docker, Redis");
  });

  it("formats salaries in DZD", () => {
    expect(formatSalary(80000, 110000)).toMatch(/80\s?000/);
    expect(formatSalary(80000, 110000)).toContain("DZD");
  });
});

describe("interview", () => {
  it("infers role-specific skills when none are provided", () => {
    expect(inferSkillsForRole("Développeur Frontend React")).toContain("React");
    expect(inferSkillsForRole("Data Analyst")).toContain("Power BI");
    expect(inferSkillsForRole("Métier inconnu")).toContain("communication");
  });

  it("infers sector-specific skills for non-IT roles", () => {
    expect(inferSkillsForRole("Infirmier(ère) diplômé(e) d'État")).toContain("soins aux patients");
    expect(inferSkillsForRole("Comptable")).toContain("comptabilité");
    expect(inferSkillsForRole("Conducteur(trice) de travaux")).toContain("lecture de plans");
    expect(inferSkillsForRole("Enseignant(e) de français")).toContain("pédagogie");
    expect(inferSkillsForRole("Agent(e) de sécurité")).toContain("contrôle d'accès");
    expect(inferSkillsForRole("Ingénieur qualité")).not.toContain("Playwright");
  });

  it("generates a personalized question set", () => {
    const questions = generateQuestions({
      targetRole: "Développeur Backend",
      company: "Yassir",
      skills: ["Python", "FastAPI", "SQL", "Docker"],
    });

    expect(questions).toHaveLength(6);
    expect(questions[0].kind).toBe("intro");
    expect(questions[0].text).toContain("Yassir");
    expect(questions.filter((question) => question.kind === "technical")).toHaveLength(3);
    expect(questions.some((question) => question.text.includes("Python"))).toBe(true);
  });

  it("scores an empty answer at zero", () => {
    const [question] = generateQuestions({ targetRole: "Développeur" });
    const evaluation = evaluateAnswer(question, "   ");
    expect(evaluation.score).toBe(0);
    expect(evaluation.improvements.length).toBeGreaterThan(0);
  });

  it("rewards detailed, structured and quantified answers", () => {
    const [question] = generateQuestions({ targetRole: "Développeur" });
    const strong = evaluateAnswer(
      question,
      "Dans mon projet, j'ai développé une API Python avec FastAPI pour l'équipe produit. J'ai conçu la base de données, écrit les tests et déployé avec Docker. Grâce à cette action, nous avons réduit le temps de réponse de 40% et livré le projet dans les délais."
    );
    const weak = evaluateAnswer(question, "J'aime le code.");

    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.score).toBeGreaterThanOrEqual(7);
    expect(strong.strengths.length).toBeGreaterThan(0);
    expect(weak.improvements.length).toBeGreaterThan(0);
  });

  it("summarizes interview answers", () => {
    const answers: InterviewAnswer[] = [
      {
        questionIndex: 0,
        question: "Q1",
        answer: "A1",
        score: 8,
        feedback: "",
        strengths: [],
        improvements: [],
      },
      {
        questionIndex: 1,
        question: "Q2",
        answer: "A2",
        score: 7,
        feedback: "",
        strengths: [],
        improvements: [],
      },
    ];

    const summary = summarizeInterview(answers);
    expect(summary.average).toBe(7.5);
    expect(summary.label).toBe("Bon niveau");
    expect(summarizeInterview([]).average).toBe(0);
  });
});

describe("cv tailor", () => {
  it("builds an ATS-ready tailored CV and cover letter", () => {
    const tailored = buildTailoredCv({
      candidate,
      targetRole: "Développeur Backend Python",
      company: "Yassir",
      jobSkills: ["Python", "FastAPI", "Docker", "PostgreSQL", "Git"],
      matchedSkills: ["Python", "FastAPI", "Git"],
      missingSkills: ["Docker", "PostgreSQL"],
      skillCoverage: 0.6,
    });

    expect(tailored.headline).toContain("Yassir");
    expect(tailored.summary).toContain("Amina Test");
    expect(tailored.bullets.length).toBeGreaterThanOrEqual(3);
    expect(tailored.coverLetter).toContain("Madame, Monsieur");
    expect(tailored.coverLetter).toContain("Développeur Backend Python");
    expect(tailored.keywords).toEqual(expect.arrayContaining(["Python", "Docker", "PostgreSQL"]));
    expect(tailored.atsScoreAfter).toBeGreaterThan(tailored.atsScoreBefore);
    expect(tailored.atsScoreAfter).toBeLessThanOrEqual(100);
    expect(tailored.tips.join(" ")).toContain("Docker");
  });

  it("stays sector-neutral for a non-IT role", () => {
    const nurse: Candidate = {
      name: "Nadia Test",
      level: "Junior",
      skills: ["Soins infirmiers", "Urgences", "Dossier patient informatisé"],
      score: 70,
      education: "Licence en sciences infirmières",
      experience_years: 1,
      summary: "Infirmière diplômée d'État.",
      email: "nadia@example.dz",
      phone: null,
    };

    const tailored = buildTailoredCv({
      candidate: nurse,
      targetRole: "Infirmier(ère) diplômé(e) d'État",
      company: "CHU Mustapha Pacha",
      jobSkills: ["Soins infirmiers", "Urgences", "Hygiène hospitalière"],
      matchedSkills: ["Soins infirmiers", "Urgences"],
      missingSkills: ["Hygiène hospitalière"],
      skillCoverage: 0.66,
    });

    expect(tailored.headline).toContain("CHU Mustapha Pacha");
    expect(tailored.coverLetter).not.toContain("développement logiciel");
    expect(tailored.bullets.join(" ")).not.toContain("problèmes techniques");
  });
});
