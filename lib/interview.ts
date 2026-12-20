export type InterviewQuestionKind = "intro" | "technical" | "behavioral";

export interface InterviewQuestion {
  id: number;
  kind: InterviewQuestionKind;
  text: string;
  expectedKeywords: string[];
}

export interface InterviewAnswer {
  questionIndex: number;
  question: string;
  answer: string;
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

export interface AnswerEvaluation {
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

const ROLE_SKILL_HINTS: Array<{ match: RegExp; skills: string[] }> = [
  { match: /front|react|vue|angular|ui/i, skills: ["React", "TypeScript", "CSS", "accessibilité"] },
  { match: /back|api|java|spring|node|php|laravel/i, skills: ["API REST", "base de données", "tests", "performance"] },
  { match: /full.?stack/i, skills: ["React", "API REST", "base de données", "Docker"] },
  { match: /data ?analyst|business intelligence|bi\b|power bi/i, skills: ["SQL", "Power BI", "visualisation", "statistiques"] },
  { match: /data ?scien|machine learning|ml\b|ia\b|intelligence artificielle/i, skills: ["Python", "scikit-learn", "évaluation de modèles", "données"] },
  { match: /devops|cloud|sre|infra/i, skills: ["Docker", "CI/CD", "cloud", "monitoring"] },
  { match: /mobile|flutter|android|ios/i, skills: ["Flutter", "API", "UI mobile", "publication"] },
  { match: /cyber|s[ée]curit[ée]|pentest|soc/i, skills: ["réseaux", "OWASP", "SIEM", "cryptographie"] },
  { match: /qa|test|qualit[ée]/i, skills: ["tests automatisés", "Playwright", "plan de test", "bugs"] },
  { match: /design|ux|ui\b/i, skills: ["Figma", "wireframes", "design system", "tests utilisateurs"] },
  { match: /erp|odoo|sap/i, skills: ["Odoo", "SAP", "processus métier", "intégration"] },
  { match: /r[ée]seau|network|syst[èe]me/i, skills: ["TCP/IP", "routage", "pare-feu", "administration"] },
];

const GENERIC_SKILLS = ["communication", "résolution de problèmes", "travail en équipe", "rigueur"];

export function inferSkillsForRole(role: string, providedSkills: string[] = []) {
  if (providedSkills.length > 0) {
    return providedSkills;
  }

  const hint = ROLE_SKILL_HINTS.find((entry) => entry.match.test(role));
  return hint ? hint.skills : GENERIC_SKILLS;
}

export function generateQuestions(input: {
  targetRole: string;
  company?: string | null;
  skills?: string[];
}): InterviewQuestion[] {
  const role = input.targetRole.trim() || "Développeur";
  const company = input.company?.trim();
  const skills = inferSkillsForRole(role, input.skills ?? []);
  const technicalSkills = skills.slice(0, 3);

  const intro: InterviewQuestion = {
    id: 1,
    kind: "intro",
    text: `Présentez-vous en 2 minutes et expliquez pourquoi le poste de ${role}${
      company ? ` chez ${company}` : ""
    } vous intéresse.`,
    expectedKeywords: [role, ...(company ? [company] : []), "motivation", "parcours", "expérience"],
  };

  const technical = technicalSkills.map<InterviewQuestion>((skill, index) => ({
    id: index + 2,
    kind: "technical",
    text: `Décrivez un projet concret où vous avez utilisé ${skill}. Quel était votre rôle, quelles difficultés avez-vous rencontrées et quel résultat avez-vous obtenu ?`,
    expectedKeywords: [skill, "projet", "résultat", "équipe"],
  }));

  const behavioral: InterviewQuestion[] = [
    {
      id: technical.length + 2,
      kind: "behavioral",
      text: "Racontez une situation où vous avez dû gérer un désaccord ou une deadline serrée. Comment avez-vous réagi ?",
      expectedKeywords: ["situation", "équipe", "communication", "solution", "résultat"],
    },
    {
      id: technical.length + 3,
      kind: "behavioral",
      text: `Où vous voyez-vous dans 3 ans, et comment ce poste de ${role} s'inscrit-il dans votre projet professionnel ?`,
      expectedKeywords: ["objectif", "évolution", "apprentissage", role],
    },
  ];

  return [intro, ...technical, ...behavioral];
}

export function evaluateAnswer(question: InterviewQuestion, rawAnswer: string): AnswerEvaluation {
  const answer = rawAnswer.trim();
  const lower = answer.toLowerCase();

  if (answer.length === 0) {
    return {
      score: 0,
      feedback: "Aucune réponse fournie. Prenez le temps de structurer votre réponse.",
      strengths: [],
      improvements: ["Répondre à la question", "Utiliser la méthode STAR (Situation, Tâche, Action, Résultat)"],
    };
  }

  const words = answer.split(/\s+/).filter(Boolean).length;
  let score = 0;

  if (words < 10) {
    score = 2;
  } else if (words < 25) {
    score = 4;
  } else if (words < 50) {
    score = 6;
  } else if (words < 120) {
    score = 8;
  } else if (words <= 200) {
    score = 9;
  } else {
    score = 7.5;
  }

  const keywordHits = question.expectedKeywords.filter((keyword) =>
    lower.includes(keyword.toLowerCase())
  );
  score += Math.min(2, keywordHits.length * 0.6);

  const starPatterns = [
    /situation|contexte|projet|[ée]quipe|entreprise/,
    /j'ai|nous avons|action|mission|d[ée]velopp[ée]|mis en place|organis[ée]/,
    /r[ée]sultat|gr[âa]ce|permis|augment|r[ée]duit|livr[ée]|succ[èe]s/,
  ];
  const starHits = starPatterns.filter((pattern) => pattern.test(lower)).length;
  score += starHits * 0.5;

  if (/\d/.test(answer)) {
    score += 0.5;
  }

  score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (words >= 50) {
    strengths.push("Réponse suffisamment détaillée");
  } else {
    improvements.push("Développer la réponse avec un exemple concret");
  }

  if (keywordHits.length > 0) {
    strengths.push(`Mots-clés pertinents : ${keywordHits.slice(0, 4).join(", ")}`);
  } else {
    improvements.push("Utiliser les termes attendus par le recruteur");
  }

  if (starHits >= 2) {
    strengths.push("Structure de type STAR (contexte, action, résultat)");
  } else {
    improvements.push("Structurer avec la méthode STAR : situation, tâche, action, résultat");
  }

  if (/\d/.test(answer)) {
    strengths.push("Présence de chiffres ou d'indicateurs concrets");
  } else {
    improvements.push("Ajouter des chiffres (durée, budget, nombre d'utilisateurs, gain)");
  }

  if (words > 200) {
    improvements.push("Réponse un peu longue : viser 1 à 2 minutes");
  }

  const feedback =
    score >= 8
      ? "Très bonne réponse, claire et structurée. Continuez sur ce niveau de détail."
      : score >= 6
      ? "Réponse correcte. Ajoutez un exemple concret et des résultats mesurables pour convaincre."
      : score >= 4
      ? "Réponse trop générale. Structurez avec la méthode STAR et citez vos compétences clés."
      : "Réponse trop courte ou hors sujet. Préparez un exemple précis et détaillé.";

  return { score, feedback, strengths, improvements };
}

export function summarizeInterview(answers: InterviewAnswer[]) {
  if (answers.length === 0) {
    return { average: 0, label: "À démarrer", feedback: "Aucune réponse enregistrée." };
  }

  const average =
    Math.round((answers.reduce((sum, answer) => sum + answer.score, 0) / answers.length) * 10) / 10;

  let label = "À retravailler";
  if (average >= 8) {
    label = "Excellent";
  } else if (average >= 6.5) {
    label = "Bon niveau";
  } else if (average >= 5) {
    label = "Correct";
  }

  const feedback =
    average >= 8
      ? "Très bon entretien ! Continuez à illustrer vos réponses avec des résultats chiffrés."
      : average >= 6.5
      ? "Bon entretien. Travaillez encore la structure STAR et les exemples concrets."
      : "Entretien à retravailler : préparez des exemples précis et détaillés pour chaque compétence.";

  return { average, label, feedback };
}
