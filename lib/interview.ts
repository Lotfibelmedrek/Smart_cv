import { detectDomain, type DomainId } from "@/lib/domains";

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
  // Informatique & numérique
  { match: /front|react|vue|angular|\bui\b/i, skills: ["React", "TypeScript", "CSS", "accessibilité"] },
  { match: /back|api|java|spring|node|php|laravel/i, skills: ["API REST", "base de données", "tests", "performance"] },
  { match: /full.?stack/i, skills: ["React", "API REST", "base de données", "Docker"] },
  { match: /data ?analyst|business intelligence|\bbi\b|power bi/i, skills: ["SQL", "Power BI", "visualisation", "statistiques"] },
  { match: /data ?scien|science des donn[ée]es|machine learning|\bml\b|\bia\b|intelligence artificielle/i, skills: ["Python", "scikit-learn", "évaluation de modèles", "données"] },
  { match: /devops|cloud|\bsre\b|infra/i, skills: ["Docker", "CI/CD", "cloud", "monitoring"] },
  { match: /mobile|flutter|android|ios/i, skills: ["Flutter", "API", "UI mobile", "publication"] },
  { match: /cyber|pentest|\bsoc\b|s[ée]curit[ée] (informatique|des syst[èe]mes|r[ée]seaux)/i, skills: ["réseaux", "OWASP", "SIEM", "cryptographie"] },
  { match: /\bqa\b|testeur|test logiciel|tests? automatis|playwright|assurance qualit[ée] logicielle/i, skills: ["tests automatisés", "Playwright", "plan de test", "bugs"] },
  { match: /\bux\b|\bui\b|webdesign|designer produit|product designer|design system|figma/i, skills: ["Figma", "wireframes", "design system", "tests utilisateurs"] },
  { match: /\berp\b|\bodoo\b|\bsap\b/i, skills: ["Odoo", "SAP", "processus métier", "intégration"] },
  { match: /r[ée]seau|network|syst[èe]me/i, skills: ["TCP/IP", "routage", "pare-feu", "administration"] },

  // Santé & médical
  { match: /infirmi|m[ée]decin|medecin|sant[ée]|m[ée]dical|pharmac|sage-femme|ma[ïi]eutic|kin[ée]|kinesi|laborantin|dentiste|chirurg|aide-soignant|hospital|soignant|param[ée]dical|orthophon|orthopt|radiolog|anesth[ée]|r[ée]animation|urgentiste|p[ée]diatre|cardiolog|gyn[ée]co|nutritionn|di[ée]t[ée]tic|ergoth[ée]rap|opticien|ambulancier|secouriste|psychiatr/i, skills: ["soins aux patients", "protocoles de soins", "dossier patient informatisé", "hygiène hospitalière"] },

  // Éducation & enseignement
  { match: /enseign|professeur|\bprof\b|instituteur|institutrice|teacher|formateur|formatrice|trainer|p[ée]dagog|[ée]ducateur|[ée]ducatrice|directeur d'[ée]cole|conseiller p[ée]dagogique|documentaliste|biblioth[ée]c/i, skills: ["pédagogie", "préparation de cours", "évaluation des apprenants", "gestion de classe"] },

  // Finance, comptabilité, banque, assurance
  { match: /comptab|accounting|financ|banque|bank|bancaire|cr[ée]dit|credit|assur|insurance|audit|fiscal|tr[ée]sor|budget|contr[ôo]le.*gestion|controlling|paie|payroll|actuaire|recouvrement|guichet|bourse|trading|client[èe]le/i, skills: ["comptabilité", "analyse financière", "fiscalité", "Excel avancé"] },

  // Droit & juridique
  { match: /juriste|juridique|avocat|notaire|magistrat|juge|procureur|greffier|contentieux|conformit[ée]|legal|droit|huissier|clerc/i, skills: ["rédaction juridique", "droit des contrats", "veille juridique", "contentieux"] },

  // Commerce, vente, marketing, communication
  { match: /commercial|vente|vendeur|vendeuse|caissier|caissi[èe]re|marketing|community|communication|publicit|achat|acheteur|t[ée]l[ée]conseiller|call center|relation client|prospection|merchandis|retail|rayon/i, skills: ["négociation", "relation client", "prospection", "CRM"] },

  // BTP, architecture, construction
  { match: /architect|chantier|travaux|g[ée]nie civil|genie civil|\bbtp\b|topograph|g[ée]om[èe]tre|m[ée]treur|ma[çc]on|urbanis|construction|b[âa]timent|batiment|charpente|coffrage|ferraillage/i, skills: ["lecture de plans", "gestion de chantier", "normes de construction", "sécurité chantier"] },

  // Énergie, pétrole, gaz, électricité
  { match: /p[ée]trol|petrol|forage|drilling|g[ée]olog|geolog|sonatrach|sonelgaz|[ée]nergies? renouvelables?|p[ée]trole|\bgaz\b|gazier|[ée]lectrotech|photovolta|solaire|raffinage|pipeline/i, skills: ["HSE", "maintenance préventive", "exploitation pétrolière", "normes de sécurité"] },

  // Télécoms & électronique
  { match: /t[ée]l[ée]com|telecom|fibre|radio|\bgsm\b|\blte\b|5g|antenne|transmission|[ée]lectronique|electronique|embarqu[ée]|embarque|\biot\b/i, skills: ["fibre optique", "réseaux mobiles", "dépannage", "installation réseau"] },

  // Agriculture & agroalimentaire
  { match: /agri|agronom|[ée]levage|elevage|irrigation|r[ée]colte|recolte|agroalimentaire|phytosanit|viticult|avicult|apicult|forest|p[êe]che|aquacult|v[ée]t[ée]rinaire|veterinaire/i, skills: ["conduite de cultures", "irrigation", "HACCP", "sécurité alimentaire"] },

  // Tourisme, hôtellerie, restauration
  { match: /h[ôo]tel|hotel|r[ée]ceptionn|receptionn|cuisinier|cuisini[èe]re|chef de partie|serveur|serveuse|touris|guide|p[âa]tissier|boulanger|restaur|barman|h[ôo]tellerie|hotellerie|traiteur|animateur/i, skills: ["accueil client", "normes HACCP", "gestion des réservations", "service en salle"] },

  // Logistique & transport
  { match: /logistic|supply chain|transport|transit|douane|customs|magasinier|chauffeur|livraison|approvisionnement|d[ée]p[ôo]t|flotte|fleet|cariste|manutention|fret/i, skills: ["gestion des stocks", "supply chain", "optimisation des tournées", "réglementation douanière"] },

  // Arts, design & médias
  { match: /graphi|directeur artistique|monteur|photograph|journalis|r[ée]dacteur|redacteur|audiovisuel|motion|illustrat|artiste|styliste|cr[ée]ateur de contenu/i, skills: ["direction artistique", "création de contenu", "veille tendances", "gestion de projet"] },

  // Sport, beauté & bien-être
  { match: /sport|coach|fitness|pr[ée]parateur physique|entra[îi]neur|ma[îi]tre-nageur|coiffeur|coiffeuse|esth[ée]ticien|estheticien|masseur|masseuse|\bspa\b|bien-[êe]tre/i, skills: ["programmation d'entraînement", "prévention des blessures", "nutrition sportive", "motivation"] },

  // Social, ONG, psychologie
  { match: /social|humanitaire|\bong\b|\bngo\b|m[ée]diateur|mediateur|psycholog|psychoth[ée]rap|accompagnement/i, skills: ["écoute active", "accompagnement", "gestion de conflits", "rédaction de rapports"] },

  // Sécurité & défense
  { match: /agent.*s[ée]curit[ée]|s[ée]curit[ée] priv[ée]e|s[ée]curit[ée] publique|chef de poste|gardien|vigile|sapeur|pompier|policier|gendarme|militaire|s[ûu]ret[ée]|convoyeur|surveillance|protection civile/i, skills: ["gestion de crise", "prévention incendie", "premiers secours", "contrôle d'accès"] },

  // Immobilier & foncier
  { match: /immobil|syndic|foncier|promoteur|n[ée]gociateur immobilier|gestion locative/i, skills: ["négociation immobilière", "gestion locative", "droit immobilier", "prospection"] },

  // Langues & traduction
  { match: /traduct|interpr[èe]te|interprete|localis|relecteur|terminolog|linguist/i, skills: ["traduction", "relecture", "terminologie", "langues étrangères"] },

  // Recherche & sciences
  { match: /chercheur|recherche|scientif|laboratoire|chimiste|biolog|statisticien|data scientist|g[ée]n[ée]ticien|biotechnolog|physicien|math[ée]maticien|\br&d\b|recherche et d[ée]veloppement/i, skills: ["méthodologie scientifique", "expérimentation", "analyse de données", "rédaction scientifique"] },

  // Ingénierie & industrie
  { match: /m[ée]canique|mecanique|automatis|[ée]lectrotech|maintenance|qualit[ée]|quality|\bhse\b|\blean\b|production|industrial|industriel|dessinateur|m[ée]thodes|m[ée]trologie|instrumentation|robotique|soudure|chaudronner/i, skills: ["amélioration continue", "maintenance préventive", "contrôle qualité", "HSE"] },

  // Artisanat & métiers manuels
  { match: /menuis|plombier|[ée]lectricien|m[ée]canicien|mecanicien|soudeur|couturier|couturi[èe]re|frigoriste|artisan|garagiste|carreleur|peintre/i, skills: ["lecture de plans", "diagnostic", "sécurité", "finitions"] },

  // Administration, RH, service public
  { match: /administratif|secr[ée]taire|secretaire|ressources humaines|\brh\b|gestionnaire|accueil|march[ée]s publics|fonctionnaire|assistant|office manager|archiv|documental/i, skills: ["gestion documentaire", "rédaction administrative", "bureautique", "organisation"] },
];

const DOMAIN_SKILL_HINTS: Record<DomainId, string[]> = {
  informatique: ["algorithmique", "base de données", "Git", "résolution de problèmes"],
  sante: ["soins aux patients", "protocoles de soins", "dossier patient informatisé", "hygiène hospitalière"],
  education: ["pédagogie", "préparation de cours", "évaluation des apprenants", "gestion de classe"],
  finance: ["comptabilité", "analyse financière", "fiscalité", "Excel avancé"],
  droit: ["rédaction juridique", "droit des contrats", "veille juridique", "contentieux"],
  commerce: ["négociation", "relation client", "prospection", "CRM"],
  ingenierie: ["amélioration continue", "maintenance préventive", "contrôle qualité", "HSE"],
  btp: ["lecture de plans", "gestion de chantier", "normes de construction", "sécurité chantier"],
  logistique: ["gestion des stocks", "supply chain", "optimisation des tournées", "réglementation douanière"],
  tourisme: ["accueil client", "normes HACCP", "gestion des réservations", "service en salle"],
  agriculture: ["conduite de cultures", "irrigation", "HACCP", "sécurité alimentaire"],
  administration: ["gestion documentaire", "rédaction administrative", "bureautique", "organisation"],
  energie: ["HSE", "maintenance préventive", "exploitation pétrolière", "normes de sécurité"],
  telecom: ["fibre optique", "réseaux mobiles", "dépannage", "installation réseau"],
  arts: ["direction artistique", "création de contenu", "veille tendances", "gestion de projet"],
  social: ["écoute active", "accompagnement", "gestion de conflits", "rédaction de rapports"],
  securite: ["gestion de crise", "prévention incendie", "premiers secours", "contrôle d'accès"],
  sport: ["programmation d'entraînement", "prévention des blessures", "nutrition sportive", "motivation"],
  artisanat: ["lecture de plans", "diagnostic", "sécurité", "finitions"],
  immobilier: ["négociation immobilière", "gestion locative", "droit immobilier", "prospection"],
  traduction: ["traduction", "relecture", "terminologie", "langues étrangères"],
  science: ["méthodologie scientifique", "expérimentation", "analyse de données", "rédaction scientifique"],
  autre: ["communication", "organisation", "résolution de problèmes", "adaptabilité"],
};

const GENERIC_SKILLS = ["communication", "résolution de problèmes", "travail en équipe", "rigueur"];

export function inferSkillsForRole(role: string, providedSkills: string[] = []) {
  if (providedSkills.length > 0) {
    return providedSkills;
  }

  const hint = ROLE_SKILL_HINTS.find((entry) => entry.match.test(role));
  if (hint) {
    return hint.skills;
  }

  const domain = detectDomain(role);
  if (domain) {
    return DOMAIN_SKILL_HINTS[domain];
  }

  return GENERIC_SKILLS;
}

export function generateQuestions(input: {
  targetRole: string;
  company?: string | null;
  skills?: string[];
}): InterviewQuestion[] {
  const role = input.targetRole.trim() || "Professionnel";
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
