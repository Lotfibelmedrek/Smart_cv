import type { CVResult } from "@/lib/types";

export interface MatchableJob {
  id: number;
  title: string;
  company: string;
  wilaya: string;
  level: string;
  skills: string[];
  description: string;
}

export interface SkillOverlap {
  matched: string[];
  missing: string[];
  coverage: number;
}

export function clamp01(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

/**
 * Alias de compétences courants (FR/EN, abréviations) pour rapprocher un CV
 * et une offre quel que soit le secteur.
 */
export const SKILL_ALIASES: Record<string, string> = {
  "js": "javascript",
  "ts": "typescript",
  "nodejs": "node.js",
  "node js": "node.js",
  "node": "node.js",
  "reactjs": "react",
  "react js": "react",
  "react.js": "react",
  "vuejs": "vue",
  "vue.js": "vue",
  "postgres": "postgresql",
  "mongo": "mongodb",
  "k8s": "kubernetes",
  "gcp": "google cloud",
  "google cloud platform": "google cloud",
  "ml": "machine learning",
  "ai": "intelligence artificielle",
  "artificial intelligence": "intelligence artificielle",
  "ia": "intelligence artificielle",
  "dl": "deep learning",
  "nlp": "traitement du langage naturel",
  "power bi": "power bi",
  "powerbi": "power bi",
  "excel": "microsoft excel",
  "ms excel": "microsoft excel",
  "excel avance": "microsoft excel",
  "word": "microsoft word",
  "ms word": "microsoft word",
  "powerpoint": "microsoft powerpoint",
  "ms powerpoint": "microsoft powerpoint",
  "office": "microsoft office",
  "pack office": "microsoft office",
  "suite office": "microsoft office",
  "ressources humaines": "ressources humaines",
  "rh": "ressources humaines",
  "grh": "ressources humaines",
  "hr": "ressources humaines",
  "human resources": "ressources humaines",
  "accounting": "comptabilite",
  "comptabilite generale": "comptabilite",
  "general accounting": "comptabilite",
  "payroll": "paie",
  "gestion de la paie": "paie",
  "tax": "fiscalite",
  "taxation": "fiscalite",
  "fiscalite des entreprises": "fiscalite",
  "analyse financiere": "analyse financiere",
  "financial analysis": "analyse financiere",
  "controle de gestion": "controle de gestion",
  "controlling": "controle de gestion",
  "nursing": "soins infirmiers",
  "soins infirmier": "soins infirmiers",
  "patient care": "soins aux patients",
  "soins aux patients": "soins aux patients",
  "soins patient": "soins aux patients",
  "premiers secours": "premiers secours",
  "first aid": "premiers secours",
  "soins d'urgence": "urgences",
  "emergency care": "urgences",
  "emergency": "urgences",
  "dossier patient": "dossier patient informatise",
  "dossier patient informatise": "dossier patient informatise",
  "dpi": "dossier patient informatise",
  "haccp": "haccp",
  "normes haccp": "haccp",
  "hygiene alimentaire": "haccp",
  "food safety": "haccp",
  "sst": "sante et securite au travail",
  "hse": "sante et securite au travail",
  "sante securite au travail": "sante et securite au travail",
  "ohs": "sante et securite au travail",
  "supply chain": "supply chain",
  "chaine logistique": "supply chain",
  "gestion des stocks": "gestion des stocks",
  "stock management": "gestion des stocks",
  "inventory management": "gestion des stocks",
  "anglais": "anglais",
  "english": "anglais",
  "francais": "francais",
  "french": "francais",
  "arabe": "arabe",
  "arabic": "arabe",
  "customer service": "service client",
  "relation client": "relation client",
  "service client": "service client",
  "vente": "vente",
  "sales": "vente",
  "negociation": "negociation",
  "negotiation": "negociation",
  "gestion de projet": "gestion de projet",
  "project management": "gestion de projet",
  "cao": "cao",
  "dao": "dao",
  "autocad": "autocad",
  "solidworks": "solidworks",
  "catia": "catia",
  "revit": "revit",
  "bim": "bim",
  "comptabilite": "comptabilite",
  "sage": "sage comptabilite",
  "sage comptabilite": "sage comptabilite",
  "pcg": "comptabilite",
  "scf": "scf",
  "ifrs": "ifrs",
  "ohada": "ohada",
  "gdpr": "rgpd",
  "rgpd": "rgpd",
  "iso 9001": "iso 9001",
  "iso 27001": "iso 27001",
  "iso 45001": "iso 45001",
  "iso 14001": "iso 14001",
  "six sigma": "six sigma",
  "lean manufacturing": "lean manufacturing",
  "lean": "lean manufacturing",
  "5s": "5s",
  "kaizen": "kaizen",
  "pmp": "pmp",
  "prince2": "prince2",
  "agile": "agile",
  "scrum": "scrum",
  "jira": "jira",
  "figma": "figma",
  "photoshop": "photoshop",
  "adobe photoshop": "photoshop",
  "illustrator": "illustrator",
  "adobe illustrator": "illustrator",
  "premiere pro": "premiere pro",
  "adobe premiere pro": "premiere pro",
  "after effects": "after effects",
  "seo": "seo",
  "sea": "sea",
  "google ads": "google ads",
  "meta ads": "meta ads",
  "facebook ads": "meta ads",
  "community management": "community management",
  "reseaux sociaux": "reseaux sociaux",
  "social media": "reseaux sociaux",
  "wordpress": "wordpress",
  "woocommerce": "woocommerce",
  "shopify": "shopify",
  "sap": "sap",
  "odoo": "odoo",
  "erp": "erp",
  "crm": "crm",
  "salesforce": "salesforce",
  "hubspot": "hubspot",
  "comptabilite analytique": "comptabilite analytique",
  "gestion locative": "gestion locative",
  "transaction immobiliere": "transaction immobiliere",
  "negociation immobiliere": "negociation immobiliere",
  "conduite de travaux": "conduite de travaux",
  "gestion de chantier": "gestion de chantier",
  "suivi de chantier": "suivi de chantier",
  "lecture de plans": "lecture de plans",
  "dessin technique": "dessin technique",
  "metre": "metre",
  "metrage": "metre",
  "topographie": "topographie",
  "geometre": "topographie",
  "soudeur": "soudure",
  "soudage": "soudure",
  "welding": "soudure",
  "electricite": "electricite",
  "electrical": "electricite",
  "plomberie": "plomberie",
  "plumbing": "plomberie",
  "menuiserie": "menuiserie",
  "carpentry": "menuiserie",
  "mecanique auto": "mecanique automobile",
  "mecanique automobile": "mecanique automobile",
  "car mechanics": "mecanique automobile",
  "coiffure": "coiffure",
  "coiffeur": "coiffure",
  "hair": "coiffure",
  "esthetique": "esthetique",
  "estheticienne": "esthetique",
  "massage": "massage",
  "fitness": "fitness",
  "musculation": "musculation",
  "preparation physique": "preparation physique",
  "pedagogie": "pedagogie",
  "teaching": "pedagogie",
  "gestion de classe": "gestion de classe",
  "classroom management": "gestion de classe",
  "evaluation": "evaluation",
  "evaluation des apprenants": "evaluation",
  "didactique": "didactique",
  "traduction": "traduction",
  "translation": "traduction",
  "interpretation": "interpretation",
  "relecture": "relecture",
  "proofreading": "relecture",
  "droit des contrats": "droit des contrats",
  "contract law": "droit des contrats",
  "redaction juridique": "redaction juridique",
  "legal writing": "redaction juridique",
  "contentieux": "contentieux",
  "litigation": "contentieux",
  "veille juridique": "veille juridique",
  "droit du travail": "droit du travail",
  "labor law": "droit du travail",
  "compliance": "conformite",
  "conformite": "conformite",
  "audit interne": "audit interne",
  "internal audit": "audit interne",
  "controle qualite": "controle qualite",
  "quality control": "controle qualite",
  "assurance qualite": "assurance qualite",
  "quality assurance": "assurance qualite",
  "gestion de la production": "gestion de la production",
  "production planning": "gestion de la production",
  "maintenance preventive": "maintenance preventive",
  "preventive maintenance": "maintenance preventive",
  "maintenance industrielle": "maintenance industrielle",
  "industrial maintenance": "maintenance industrielle",
  "automatisme": "automatisme",
  "automation": "automatisme",
  "plc": "automate programmable",
  "automate programmable": "automate programmable",
  "siemens": "siemens",
  "tia portal": "tia portal",
  "analyse de donnees": "analyse de donnees",
  "data analysis": "analyse de donnees",
  "statistiques": "statistiques",
  "statistics": "statistiques",
  "sql": "sql",
  "python": "python",
  "saisie": "saisie",
  "data entry": "saisie",
  "accueil": "accueil",
  "reception": "accueil",
  "gestion documentaire": "gestion documentaire",
  "archivage": "archivage",
  "filing": "archivage",
  "redaction administrative": "redaction administrative",
  "bureautique": "bureautique",
  "outils bureautiques": "bureautique",
  "office automation": "bureautique",
  "logistique": "logistique",
  "logistics": "logistique",
  "transport": "transport",
  "transit": "transit",
  "douane": "douane",
  "customs": "douane",
  "declaration en douane": "declaration en douane",
  "declaration douaniere": "declaration en douane",
  "magasinage": "magasinage",
  "warehousing": "magasinage",
  "inventaire": "inventaire",
  "inventory": "inventaire",
  "reception marchandises": "reception marchandises",
  "gestion de flotte": "gestion de flotte",
  "fleet management": "gestion de flotte",
  "tourisme": "tourisme",
  "tourism": "tourisme",
  "hotellerie": "hotellerie",
  "hospitality": "hotellerie",
  "restauration": "restauration",
  "cuisine": "cuisine",
  "cooking": "cuisine",
  "patisserie": "patisserie",
  "boulangerie": "boulangerie",
  "service en salle": "service en salle",
  "reservation": "reservation",
  "booking": "reservation",
  "agronomie": "agronomie",
  "agronomy": "agronomie",
  "irrigation": "irrigation",
  "elevage": "elevage",
  "livestock": "elevage",
  "phytosanitaire": "phytosanitaire",
  "veterinaire": "veterinaire",
  "veterinary": "veterinaire",
  "agriculture": "agriculture",
  "sante animale": "sante animale",
  "animal health": "sante animale",
  "energie solaire": "energie solaire",
  "solar energy": "energie solaire",
  "photovoltaique": "photovoltaique",
  "photovoltaic": "photovoltaique",
  "electricite industrielle": "electricite industrielle",
  "forage": "forage",
  "drilling": "forage",
  "geologie": "geologie",
  "geology": "geologie",
  "exploitation petroliere": "exploitation petroliere",
  "oil and gas": "petrole et gaz",
  "petrole": "petrole et gaz",
  "petroleum": "petrole et gaz",
  "gaz": "petrole et gaz",
  "reseau": "reseaux",
  "networking": "reseaux",
  "fibre optique": "fibre optique",
  "fiber optics": "fibre optique",
  "telecom": "telecommunications",
  "telecommunications": "telecommunications",
  "telephonie": "telephonie",
  "electronique": "electronique",
  "electronics": "electronique",
  "embarque": "systemes embarques",
  "embedded": "systemes embarques",
  "iot": "iot",
  "design graphique": "design graphique",
  "graphic design": "design graphique",
  "graphisme": "design graphique",
  "identite visuelle": "identite visuelle",
  "branding": "identite visuelle",
  "montage video": "montage video",
  "video editing": "montage video",
  "photographie": "photographie",
  "photography": "photographie",
  "journalisme": "journalisme",
  "journalism": "journalisme",
  "redaction web": "redaction web",
  "copywriting": "redaction web",
  "travail social": "travail social",
  "social work": "travail social",
  "psychologie": "psychologie",
  "psychology": "psychologie",
  "ecoute active": "ecoute active",
  "active listening": "ecoute active",
  "gestion de conflits": "gestion de conflits",
  "conflict resolution": "gestion de conflits",
  "securite privee": "securite privee",
  "private security": "securite privee",
  "surveillance": "surveillance",
  "gestion de crise": "gestion de crise",
  "crisis management": "gestion de crise",
  "prevention incendie": "prevention incendie",
  "fire safety": "prevention incendie",
  "real estate": "immobilier",
  "immobilier": "immobilier",
  "syndic": "syndic",
  "coproproiete": "copropriete",
  "copropriete": "copropriete",
  "bio-informatique": "bio-informatique",
  "bioinformatique": "bio-informatique",
  "biologie moleculaire": "biologie moleculaire",
  "molecular biology": "biologie moleculaire",
  "genetique": "genetique",
  "genetics": "genetique",
  "microbiologie": "microbiologie",
  "microbiology": "microbiologie",
  "chimie analytique": "chimie analytique",
  "analytical chemistry": "chimie analytique",
  "statistiques appliquees": "statistiques",
  "data science": "data science",
  "machine learning": "machine learning",
  "apprentissage automatique": "machine learning",
  "deep learning": "deep learning",
  "vision par ordinateur": "vision par ordinateur",
  "computer vision": "vision par ordinateur",
  "traitement du langage naturel": "traitement du langage naturel",
  "power bi desktop": "power bi",
  "tableau": "tableau",
  "tableau de bord": "tableau de bord",
  "dashboard": "tableau de bord",
  "reporting": "reporting",
  "kpi": "kpi",
  "gestion de projet agile": "agile",
  "gestion d'equipe": "gestion d'equipe",
  "team management": "gestion d'equipe",
  "management": "management",
  "leadership": "leadership",
  "communication": "communication",
  "travail en equipe": "travail en equipe",
  "teamwork": "travail en equipe",
  "resolution de problemes": "resolution de problemes",
  "problem solving": "resolution de problemes",
  "esprit d'analyse": "esprit d'analyse",
  "analytical thinking": "esprit d'analyse",
  "rigueur": "rigueur",
  "organisation": "organisation",
  "autonomie": "autonomie",
  "adaptabilite": "adaptabilite",
  "creativite": "creativite",
  "gestion du stress": "gestion du stress",
  "prise de parole": "prise de parole",
};

export function normalizeSkill(skill: string) {
  return skill
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, " ")
    .replace(/[^a-z0-9\u0600-\u06ff+#.&/ -]+/g, " ")
    .replace(/[._/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalSkill(skill: string) {
  const normalized = normalizeSkill(skill);
  if (!normalized) {
    return "";
  }

  return SKILL_ALIASES[normalized] ?? normalized;
}

function escapeForRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholePhrase(haystack: string, needle: string) {
  if (!needle || !haystack) {
    return false;
  }
  const pattern = new RegExp(`(^|[^a-z0-9\\u0600-\\u06ff])${escapeForRegex(needle)}($|[^a-z0-9\\u0600-\\u06ff])`);
  return pattern.test(haystack);
}

/**
 * Deux compétences sont équivalentes si elles sont identiques (après alias)
 * ou si l'une contient l'autre comme groupe de mots entier
 * (ex. "soins infirmiers" et "soins infirmiers d'urgence").
 */
export function areSkillsEquivalent(first: string, second: string) {
  const a = canonicalSkill(first);
  const b = canonicalSkill(second);

  if (!a || !b) {
    return false;
  }

  if (a === b) {
    return true;
  }

  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;

  if (shorter.length < 4) {
    return false;
  }

  // Évite "java" -> "javascript" (pas de frontière de mot).
  return containsWholePhrase(longer, shorter);
}

export function computeSkillOverlap(
  candidateSkills: string[],
  jobSkills: string[]
): SkillOverlap {
  const candidateList = candidateSkills.map(canonicalSkill).filter(Boolean);
  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of jobSkills) {
    const jobCanonical = canonicalSkill(skill);
    const hasSkill = candidateList.some(
      (candidateSkill) =>
        candidateSkill === jobCanonical ||
        areSkillsEquivalent(candidateSkill, jobCanonical)
    );

    if (hasSkill) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  const coverage = jobSkills.length > 0 ? matched.length / jobSkills.length : 0;

  return { matched, missing, coverage };
}

export function buildCvText(result: CVResult, targetRole?: string | null) {
  const candidate = result.candidate;

  return [
    targetRole ?? "",
    candidate.level,
    `${candidate.experience_years} ans d'expérience`,
    candidate.education,
    candidate.summary,
    `Compétences: ${candidate.skills.join(", ")}`,
    result.matches
      .slice(0, 3)
      .map((match) => match.title)
      .join(", "),
  ]
    .filter((part) => part && part.trim().length > 0)
    .join(" | ");
}

export function computeMatchScore(similarity: number, coverage: number) {
  const semantic = clamp01(similarity);
  const skills = clamp01(coverage);

  return Math.round(100 * (0.55 * semantic + 0.45 * skills));
}

export function explainMatch(input: {
  similarity: number;
  matched: string[];
  missing: string[];
  jobSkills: string[];
}) {
  const semanticPercent = Math.round(clamp01(input.similarity) * 100);
  const coveragePercent =
    input.jobSkills.length > 0
      ? Math.round((input.matched.length / input.jobSkills.length) * 100)
      : 0;

  const parts = [
    `${coveragePercent} % des compétences requises couvertes`,
    `similarité sémantique ${semanticPercent} %`,
  ];

  if (input.missing.length > 0) {
    parts.push(`à renforcer : ${input.missing.slice(0, 3).join(", ")}`);
  } else if (input.jobSkills.length > 0) {
    parts.push("toutes les compétences clés sont présentes");
  }

  return parts.join(" · ");
}

export function formatSalary(min: number, max: number, currency = "DZD") {
  const formatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  return `${formatter.format(min)} – ${formatter.format(max)} ${currency}`;
}
