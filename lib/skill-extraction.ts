import seedJobs from "@/db/seed-jobs.json";

import { normalizeText } from "@/lib/embeddings";
import { escapeDomainRegex } from "@/lib/domains";
import { SKILL_ALIASES } from "@/lib/matching";

/**
 * Dictionnaire de compétences utilisé pour extraire les compétences clés
 * des offres importées (Careerjet, Emploitic, etc.).
 *
 * Il est construit à partir :
 *  - des compétences déjà présentes dans le catalogue local (192 offres) ;
 *  - des équivalences de compétences (SKILL_ALIASES) ;
 *  - d'une liste complémentaire de compétences métier courantes.
 */
const EXTRA_SKILLS = [
  // Bureautique & gestion
  "Excel", "Word", "PowerPoint", "Outlook", "Sage", "SAP", "Odoo", "ERP",
  "comptabilité", "comptabilité générale", "fiscalité", "TVA", "paie", "audit",
  "analyse financière", "contrôle de gestion", "budget", "trésorerie", "SCF",
  "assurance", "banque", "crédit", "recouvrement", "KYC",
  // Santé
  "soins infirmiers", "soins aux patients", "urgences", "dossier patient informatisé",
  "hygiène hospitalière", "prélèvements", "pharmacologie", "dispensation",
  "réglementation pharmaceutique", "sage-femme", "réanimation", "anesthésie",
  "radiologie", "imagerie médicale", "kinésithérapie", "orthophonie", "nutrition",
  // Éducation
  "pédagogie", "préparation de cours", "évaluation des apprenants", "gestion de classe",
  "formation", "animation", "documentation",
  // Droit
  "rédaction juridique", "droit des contrats", "droit du travail", "contentieux",
  "veille juridique", "conformité", "marchés publics",
  // Commerce & marketing
  "négociation", "relation client", "prospection", "CRM", "vente", "service client",
  "marketing digital", "community management", "communication", "publicité",
  "merchandising", "achats", "gestion des stocks",
  // Ingénierie & BTP
  "lecture de plans", "gestion de chantier", "AutoCAD", "Revit", "BIM",
  "maintenance préventive", "contrôle qualité", "HSE", "lean", "amélioration continue",
  "méthodes", "métrologie", "instrumentation", "automatisation", "soudure",
  "sécurité chantier", "normes de construction", "génie civil", "topographie",
  // Logistique
  "supply chain", "logistique", "douane", "transit", "approvisionnement",
  "optimisation des tournées", "gestion d'entrepôt", "manutention",
  // Tourisme & restauration
  "accueil client", "HACCP", "gestion des réservations", "service en salle",
  "cuisine", "pâtisserie", "tourisme", "hôtellerie",
  // Agriculture
  "irrigation", "conduite de cultures", "sécurité alimentaire", "agronomie",
  "élevage", "phytosanitaire",
  // Administration & RH
  "gestion documentaire", "rédaction administrative", "bureautique", "organisation",
  "ressources humaines", "recrutement", "gestion de projet", "planification",
  // Énergie & télécoms
  "exploitation pétrolière", "forage", "raffinage", "énergies renouvelables",
  "photovoltaïque", "fibre optique", "réseaux mobiles", "télécommunications",
  "installation réseau", "dépannage",
  // IT
  "Python", "Java", "JavaScript", "TypeScript", "SQL", "React", "Node.js",
  "Docker", "Kubernetes", "Git", "Linux", "API REST", "cybersécurité",
  "réseaux", "cloud", "machine learning", "data science", "Power BI",
  "Figma", "Photoshop", "Illustrator", "UX", "UI",
  // Arts, social, sécurité, sport, immobilier, traduction, sciences
  "direction artistique", "création de contenu", "montage vidéo", "photographie",
  "écoute active", "accompagnement", "gestion de conflits", "rédaction de rapports",
  "gestion de crise", "prévention incendie", "premiers secours", "contrôle d'accès",
  "programmation d'entraînement", "prévention des blessures", "nutrition sportive",
  "négociation immobilière", "gestion locative", "droit immobilier",
  "traduction", "relecture", "terminologie", "langues étrangères",
  "méthodologie scientifique", "expérimentation", "analyse de données",
  "rédaction scientifique", "Anglais", "Français", "Arabe",
];

const SKILL_DICTIONARY = (() => {
  const entries = new Map<string, { label: string; pattern: RegExp }>();

  const add = (raw: string) => {
    const label = raw.trim();
    if (!label || label.length < 3) {
      return;
    }

    const normalized = normalizeText(label);
    if (!normalized || normalized.length < 3 || entries.has(normalized)) {
      return;
    }

    entries.set(normalized, {
      label,
      pattern: new RegExp(
        `(?:^|[^\\p{L}\\p{N}])${escapeDomainRegex(normalized)}(?:$|[^\\p{L}\\p{N}])`,
        "u"
      ),
    });
  };

  for (const job of seedJobs as Array<{ skills?: string[] }>) {
    for (const skill of job.skills ?? []) {
      add(skill);
    }
  }

  for (const canonical of Object.values(SKILL_ALIASES)) {
    add(canonical);
  }

  for (const skill of EXTRA_SKILLS) {
    add(skill);
  }

  return [...entries.values()].sort((a, b) => b.label.length - a.label.length);
})();

/**
 * Extrait jusqu'à `limit` compétences reconnues depuis un texte libre
 * (titre + description d'une offre). Les compétences les plus longues sont
 * testées en premier pour éviter les faux positifs (« soins » vs
 * « soins infirmiers »).
 */
export function extractSkills(text: string, limit = 8): string[] {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const found: string[] = [];
  const seen = new Set<string>();

  for (const entry of SKILL_DICTIONARY) {
    if (entry.pattern.test(normalized)) {
      const key = entry.label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        found.push(entry.label);
        if (found.length >= limit) {
          break;
        }
      }
    }
  }

  return found;
}

export function getSkillDictionarySize() {
  return SKILL_DICTIONARY.length;
}
