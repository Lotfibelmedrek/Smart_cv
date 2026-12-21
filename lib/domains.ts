import type { Locale } from "@/lib/i18n";

/**
 * Taxonomie des secteurs d'activité couverts par Smart CV.
 * Chaque offre, chaque profil et chaque analyse est rattaché à un domaine
 * afin que le matching, le marché, le bot et les entretiens fonctionnent
 * pour tous les métiers (santé, finance, BTP, éducation, etc.).
 */
export type DomainId =
  | "informatique"
  | "sante"
  | "education"
  | "finance"
  | "droit"
  | "commerce"
  | "ingenierie"
  | "btp"
  | "logistique"
  | "tourisme"
  | "agriculture"
  | "administration"
  | "energie"
  | "telecom"
  | "arts"
  | "social"
  | "securite"
  | "sport"
  | "artisanat"
  | "immobilier"
  | "traduction"
  | "science"
  | "autre";

export type DomainDefinition = {
  id: DomainId;
  emoji: string;
  fr: string;
  en: string;
  ar: string;
  /** Mots-clés normalisés (sans accents, minuscules) pour détecter le domaine. */
  keywords: string[];
};

export const DOMAINS: DomainDefinition[] = [
  {
    id: "informatique",
    emoji: "💻",
    fr: "Informatique & Numérique",
    en: "IT & Digital",
    ar: "الإعلام الآلي والرقمنة",
    keywords: [
      "informatique", "developpeur", "developpeuse", "developer", "logiciel", "software",
      "web", "fullstack", "full-stack", "frontend", "backend", "devops", "sre", "cloud",
      "cybersecurite", "cybersecurity", "data", "devops", "programmeur", "programmer",
      "base de donnees", "database", "mobile", "flutter", "react", "angular", "node",
      "python", "java", "php", "laravel", "symfony", "erp", "sap", "odoo", "qa",
      "testeur", "ux", "ui", "reseaux informatiques", "administrateur systeme",
      "systeme d'information", "intelligence artificielle", "machine learning",
      "برمجة", "معلوماتية", "إعلام آلي", "مطور", "مطورة", "تطوير",
    ],
  },
  {
    id: "sante",
    emoji: "🩺",
    fr: "Santé & Médical",
    en: "Health & Medical",
    ar: "الصحة والطب",
    keywords: [
      "sante", "medical", "medicale", "medecin", "docteur", "doctor", "infirmi", "nurse",
      "pharmac", "pharmacy", "dentist", "chirurgien", "sage-femme", "maieutic", "kine",
      "kinesi", "physioth", "laborantin", "biolog", "radiolog", "imagerie", "opticien",
      "orthophon", "veterinaire", "veterinary", "hopital", "hospital", "clinique", "clinic",
      "chu", "polyclinique", "paramedical", "aide-soignant", "soignant", "soins",
      "reanimation", "urgences", "anesthesi", "cardiolog", "pediatr", "gyneco", "psychiatr",
      "nutritionn", "dietetic", "ergotherap", "prothes", "ambulancier", "secouriste",
      "طبيب", "طبيبة", "ممرض", "ممرضة", "صيدلاني", "صيدلي", "صحة", "مستشفى", "عيادة",
      "جراح", "أسنان", "تحاليل", "أشعة", "تخدير", "قابلة",
    ],
  },
  {
    id: "education",
    emoji: "🎓",
    fr: "Éducation & Enseignement",
    en: "Education & Teaching",
    ar: "التعليم والتكوين",
    keywords: [
      "enseign", "professeur", "prof", "instituteur", "institutrice", "teacher", "formateur",
      "formatrice", "trainer", "pedagog", "education", "ecole", "school", "college",
      "lycee", "universite", "university", "faculte", "cfpa", "orientation scolaire",
      "conseiller pedagogique", "directeur d'ecole", "surveillant", "documentaliste",
      "bibliothec", "repetiteur", "soutien scolaire", "didactique", "programme scolaire",
      "معلم", "معلمة", "أستاذ", "أستاذة", "تدريس", "تعليم", "مدرسة", "ثانوية", "جامعة",
      "تكوين", "مكوّن", "مربية",
    ],
  },
  {
    id: "finance",
    emoji: "📊",
    fr: "Finance, Comptabilité & Assurance",
    en: "Finance, Accounting & Insurance",
    ar: "المالية والمحاسبة والتأمين",
    keywords: [
      "comptab", "accounting", "accountant", "financ", "finance", "banque", "bank",
      "bancaire", "credit", "assur", "insurance", "audit", "fiscal", "tresor", "budget",
      "controle de gestion", "controlling", "paie", "payroll", "tva", "bilan", "ifrs",
      "scf", "analyste credit", "charge de clientele", "guichet", "bourse", "trading",
      "actuariat", "actuaire", "recouvrement", "tresorerie", "expert-comptable",
      "محاسب", "محاسبة", "مالية", "بنك", "مصرف", "تأمين", "تدقيق", "جباية", "خزينة",
      "ميزانية", "رواتب", "قرض",
    ],
  },
  {
    id: "droit",
    emoji: "⚖️",
    fr: "Droit & Juridique",
    en: "Law & Legal",
    ar: "القانون والقضاء",
    keywords: [
      "avocat", "avocate", "lawyer", "juriste", "legal", "droit", "notaire", "notary",
      "huissier", "magistrat", "juge", "judge", "procureur", "contentieux", "litige",
      "contrats", "juridiction", "tribunal", "cour", "greffier", "clerc", "legal counsel",
      "compliance", "conformite", "propriete intellectuelle", "droit des affaires",
      "droit du travail", "droit penal", "legislation", "reglementation",
      "محامي", "محاماة", "قانون", "قانوني", "قاضي", "قضاء", "موثق", "عدالة", "عقود",
      "تقاضي", "تشريع",
    ],
  },
  {
    id: "commerce",
    emoji: "🛒",
    fr: "Commerce, Vente & Marketing",
    en: "Sales, Retail & Marketing",
    ar: "التجارة والبيع والتسويق",
    keywords: [
      "commercial", "commerciale", "vente", "vendeur", "vendeuse", "sales", "negociat",
      "caissier", "caissiere", "cashier", "retail", "magasin", "boutique", "rayon",
      "merchandis", "marketing", "digital", "community manager", "seo", "sea", "ads",
      "publicite", "communication", "brand", "marque", "e-commerce", "ecommerce",
      "teleconseiller", "call center", "centre d'appel", "prospection", "achat", "acheteur",
      "buyer", "approvisionnement", "category manager", "trade marketing", "crm",
      "بيع", "تجارة", "تسويق", "تاجر", "بائع", "مندوب", "إشهار", "ترويج", "شراء",
      "مبيعات", "زبائن",
    ],
  },
  {
    id: "ingenierie",
    emoji: "⚙️",
    fr: "Ingénierie & Industrie",
    en: "Engineering & Industry",
    ar: "الهندسة والصناعة",
    keywords: [
      "mecanique", "mechanical", "electromecan", "electrotechn", "automatis", "automatique",
      "industrial", "industrie", "production", "maintenance", "qualite", "quality", "hse",
      "lean", "six sigma", "methodes", "ordonnancement", "usine", "factory", "fabrication",
      "soudure", "chaudronner", "dessinateur", "dessin technique", "cao", "dao", "catia",
      "solidworks", "autocad", "metrologie", "instrumentation", "robotique", "genie industriel",
      "genie mecanique", "genie electrique", "genie des procedes", "recherche et developpement",
      "r&d", "planification industrielle", "supply quality",
      "هندسة", "مهندس", "ميكانيك", "إنتاج", "صناعة", "جودة", "صيانة", "أتمتة", "كهرباء صناعية",
    ],
  },
  {
    id: "btp",
    emoji: "🏗️",
    fr: "BTP, Architecture & Construction",
    en: "Construction & Architecture",
    ar: "البناء والعمران",
    keywords: [
      "btp", "chantier", "construction", "travaux publics", "travaux", "genie civil",
      "architect", "urbanis", "urbanisme", "batiment", "maçon", "macon", "coffrage",
      "ferraillage", "beton", "structure", "topograph", "geometre", "metreur", "conducteur de travaux",
      "chef de chantier", "gros oeuvre", "second oeuvre", "revit", "bim", "vrj",
      "voirie", "assainissement", "hydraulique", "ponts et chaussees", "promoteur",
      "moe", "maitrise d'oeuvre", "maitrise d'ouvrage", "ingenieur civil", "electricite batiment",
      "plomberie", "peinture batiment", "carrelage", "charpente",
      "بناء", "أشغال", "هندسة مدنية", "معماري", "مهندس مدني", "ورشة", "مساحة", "طوب",
    ],
  },
  {
    id: "logistique",
    emoji: "🚚",
    fr: "Logistique & Transport",
    en: "Logistics & Transport",
    ar: "اللوجستيك والنقل",
    keywords: [
      "logistic", "logistique", "supply chain", "transport", "transit", "transitaire",
      "douane", "customs", "magasin", "magasinier", "stock", "stockage", "entrepot",
      "depot", "chauffeur", "driver", "conducteur poids lourd", "camion", "truck",
      "livraison", "livreur", "coursier", "fret", "freight", "manutention", "cariste",
      "planificateur transport", "affretement", "messagerie", "flotte", "fleet",
      "import", "export", "declarant", "commissionnaire", "aerien", "maritime",
      "لوجستيك", "نقل", "شحن", "مخزن", "مخزون", "سائق", "توصيل", "جمارك", "استيراد", "تصدير",
    ],
  },
  {
    id: "tourisme",
    emoji: "🏨",
    fr: "Tourisme, Hôtellerie & Restauration",
    en: "Tourism, Hospitality & Food",
    ar: "السياحة والفندقة والمطاعم",
    keywords: [
      "touris", "tourism", "hotel", "hotelier", "hospitality", "receptionn", "reception",
      "concierge", "restaur", "restaurant", "cuisin", "chef", "chef de partie", "second de cuisine",
      "serveur", "serveuse", "waitress", "barman", "barman", "patissier", "boulanger",
      "guide", "animateur", "animation", "agence de voyage", "travel", "reservation",
      "room service", "housekeeping", "gouvernante", "haccp", "sommelier", "traiteur",
      "fast-food", "cafeteria", "brasserie", "pizzaiolo",
      "سياحة", "فندق", "فندقي", "استقبال", "مطعم", "طباخ", "طاهي", "خباز", "حلويات", "مرشد", "تنشيط",
    ],
  },
  {
    id: "agriculture",
    emoji: "🌾",
    fr: "Agriculture & Agroalimentaire",
    en: "Agriculture & Agri-food",
    ar: "الفلاحة والصناعات الغذائية",
    keywords: [
      "agri", "agronom", "agricole", "agriculture", "viticult", "elevage", "livestock",
      "forest", "forestier", "peche", "aquacult", "agroalimentaire", "agro-food",
      "phytosanit", "irrigation", "recolte", "culture", "cereales", "arboricult", "maraich",
      "avicult", "apicult", "laitier", "laiterie", "conserverie", "huilerie", "minoterie",
      "horticult", "paysag", "pepiniere", "semence", "sols", "fertilisation", "tracteur",
      "فلاحة", "فلاحي", "زراعة", "مهندس زراعي", "بيطري", "محصول", "سقي", "تربية", "دواجن", "ألبان",
    ],
  },
  {
    id: "administration",
    emoji: "🏛️",
    fr: "Administration, RH & Service public",
    en: "Administration, HR & Public sector",
    ar: "الإدارة والموارد البشرية",
    keywords: [
      "administration", "administratif", "admin", "secretaire", "secretary", "assistant",
      "assistante", "office manager", "gestionnaire", "agent", "fonctionnaire", "public",
      "mairie", "wilaya", "ministere", "commune", "daïra", "daira", "service public",
      "ressources humaines", "human resources", "rh", "hr", "recrut", "talent", "personnel",
      "formation continue", "gestion des carrieres", "accueil", "standard", "courrier",
      "archiv", "documental", "greffe", "etat civil", "marches publics", "passation",
      "إدارة", "إداري", "سكرتير", "سكرتيرة", "موارد بشرية", "توظيف", "استقبال", "أرشيف", "بلدية", "وزارة",
    ],
  },
  {
    id: "energie",
    emoji: "⚡",
    fr: "Énergie, Pétrole & Gaz",
    en: "Energy, Oil & Gas",
    ar: "الطاقة والبترول والغاز",
    keywords: [
      "petrol", "petrole", "oil", "gas", "gaz", "sonatrach", "sonelgaz", "forage", "drilling",
      "raffinage", "refinery", "geolog", "geophys", "reservoir", "upstream", "downstream",
      "pipeline", "energie", "energy", "electric", "electrotechn", "renouvelable", "renewable",
      "solaire", "eolien", "photovolta", "centrale", "turbine", "exploitation miniere",
      "mines", "mine", "petrochim", "lng", "gnl", "cableur", "lignes electriques",
      "بترول", "نفط", "غاز", "طاقة", "كهرباء", "سونلغاز", "سوناطراك", "حفر", "جيولوجيا", "طاقات متجددة",
    ],
  },
  {
    id: "telecom",
    emoji: "📡",
    fr: "Télécoms & Électronique",
    en: "Telecom & Electronics",
    ar: "الاتصالات والإلكترونيك",
    keywords: [
      "telecom", "telecommunication", "fibre", "optique", "antenne", "radio", "reseau mobile",
      "gsm", "lte", "5g", "4g", "transmission", "commutation", "electronique", "electronic",
      "embarque", "embedded", "iot", "microelectronique", "signal", "rtl", "telephonie",
      "operateur", "ooredoo", "mobilis", "djezzy", "algerie telecom", "installation reseau",
      "cablage", "telecoms", "technicien reseau", "administrateur reseau",
      "اتصالات", "شبكة", "ألياف بصرية", "هاتف", "إلكترونيك", "هوائي", "بث", "اتصال",
    ],
  },
  {
    id: "arts",
    emoji: "🎨",
    fr: "Arts, Design & Médias",
    en: "Arts, Design & Media",
    ar: "الفنون والتصميم والإعلام",
    keywords: [
      "design", "designer", "graphi", "graphiste", "illustrat", "artiste", "artist", "art",
      "photo", "photograph", "video", "montage", "monteur", "motion", "animation 2d", "3d",
      "audiovisuel", "cinema", "realisateur", "journalis", "journalist", "redacteur", "redaction",
      "editeur", "media", "presse", "television", "radio animateur", "podcast", "musique",
      "musicien", "peintre", "sculpteur", "galerie", "mode", "styliste", "createur",
      "infograph", "webdesign", "direction artistique", "figma", "photoshop", "illustrator",
      "فن", "تصميم", "مصمم", "جرافيك", "صحافة", "صحفي", "إعلام", "تصوير", "مونتاج", "رسم",
    ],
  },
  {
    id: "social",
    emoji: "🤝",
    fr: "Social, Psychologie & ONG",
    en: "Social Work, Psychology & NGOs",
    ar: "العمل الاجتماعي وعلم النفس والجمعيات",
    keywords: [
      "social", "travailleur social", "assistant social", "educateur", "specialise",
      "psycholog", "psychologue", "psychotherap", "psychiatr", "ong", "ngo", "humanitaire",
      "humanitarian", "association", "benevole", "volontaire", "volunteer", "solidarite",
      "action sociale", "protection de l'enfance", "handicap", "insertion", "mediation",
      "accompagnement", "ecoute", "counseling", "developpement communautaire", "orphelinat",
      "social", "عمل اجتماعي", "أخصائي اجتماعي", "علم النفس", "نفساني", "جمعية", "تضامن", "إنساني",
    ],
  },
  {
    id: "securite",
    emoji: "🛡️",
    fr: "Sécurité & Défense",
    en: "Security & Defence",
    ar: "الأمن والدفاع",
    keywords: [
      "securite", "security", "securite privee", "gardien", "vigile", "agent de securite",
      "surete", "police", "policier", "gendarm", "gendarme", "militaire", "armee", "army",
      "pompier", "firefighter", "secour", "sapeur", "convoyeur", "surveillance", "cctv",
      "videoprotection", "controle d'acces", "protection civile", "douanier", "inspecteur",
      "cyberdefense", "surete aeroportuaire", "surete maritime", "chef de poste",
      "أمن", "حماية", "شرطي", "دركي", "جيش", "إطفاء", "حراسة", "حارس", "مراقبة", "دفاع",
    ],
  },
  {
    id: "sport",
    emoji: "🏅",
    fr: "Sport, Beauté & Bien-être",
    en: "Sports, Beauty & Wellness",
    ar: "الرياضة والجمال والعافية",
    keywords: [
      "sport", "sportif", "coach", "fitness", "musculation", "preparateur physique",
      "entraineur", "trainer", "maitre-nageur", "natation", "surveillant de baignade",
      "arbitre", "educateur sportif", "salle de sport", "gym", "yoga", "pilates", "danse",
      "bien-etre", "wellness", "coiff", "coiffeur", "coiffeuse", "barbier", "estheti",
      "esthéticienne", "beaute", "beauty", "spa", "massage", "masseur", "onglerie", "maquillage",
      "رياضة", "مدرب", "لياقة", "سباحة", "حلاقة", "تجميل", "مساج", "عافية", "استرخاء",
    ],
  },
  {
    id: "artisanat",
    emoji: "🔧",
    fr: "Artisanat & Métiers manuels",
    en: "Crafts & Manual Trades",
    ar: "الصناعة التقليدية والحرف",
    keywords: [
      "artisan", "artisanat", "menuis", "menuiser", "ebenist", "plomb", "plombier",
      "electricien batiment", "macon", "soudeur", "welder", "ferronn", "mecanicien auto",
      "mecanique auto", "garagiste", "tolier", "peintre", "coutur", "tailleur", "brodeur",
      "tisser", "tapissier", "bijout", "orfevre", "joaillier", "poterie", "ceramique",
      "verrerie", "maroquin", "cordonnier", "reparateur", "electromenager", "frigoriste",
      "climatisation", "ascensoriste", "serrurier", "vitrier", "couvreur", "carreleur",
      "حرفي", "نجار", "سباك", "كهربائي", "لحام", "ميكانيكي", "خياط", "صائغ", "إصلاح", "تبريد", "تكييف",
    ],
  },
  {
    id: "immobilier",
    emoji: "🏠",
    fr: "Immobilier & Foncier",
    en: "Real Estate",
    ar: "العقار",
    keywords: [
      "immobil", "immobilier", "real estate", "agent immobilier", "agence immobiliere",
      "promoteur immobilier", "promotion immobiliere", "negociateur immobilier", "syndic",
      "copropriete", "gestion locative", "location", "vente immobiliere", "foncier",
      "lotissement", "terrain", "aadl", "lpa", "lpp", "opgi", "logement", "bail",
      "عقار", "عقاري", "وكيل عقاري", "بيع عقاري", "إيجار", "سكن", "ترقية عقارية", "أرض",
    ],
  },
  {
    id: "traduction",
    emoji: "🌍",
    fr: "Langues & Traduction",
    en: "Languages & Translation",
    ar: "اللغات والترجمة",
    keywords: [
      "traduct", "traduction", "traducteur", "traductrice", "translator", "interpret",
      "interprete", "translation", "localis", "relect", "correcteur", "proofread",
      "terminolog", "linguist", "langue etrangere", "langues", "sous-titrage", "doublage",
      "ترجمة", "مترجم", "مترجمة", "لغات", "تفسير", "تدقيق لغوي", "تحرير",
    ],
  },
  {
    id: "science",
    emoji: "🔬",
    fr: "Recherche & Sciences",
    en: "Research & Science",
    ar: "البحث العلمي والعلوم",
    keywords: [
      "recherche", "research", "chercheur", "chercheuse", "scientif", "scientist", "laboratoire",
      "laboratory", "chimie", "chimiste", "physique", "physicien", "mathemat", "statisti",
      "biologie", "biologiste", "biotechnolog", "genetique", "microbiolog", "neuroscience",
      "geographie", "geographe", "climatolog", "astronom", "data scientist", "r&d",
      "innovation", "these", "doctorat", "publication", "experimentation", "analyse de donnees",
      "بحث علمي", "باحث", "مختبر", "كيمياء", "فيزياء", "رياضيات", "إحصاء", "أحياء", "علوم",
    ],
  },
  {
    id: "autre",
    emoji: "💼",
    fr: "Autres métiers",
    en: "Other jobs",
    ar: "مهن أخرى",
    keywords: [],
  },
];

export const DOMAIN_IDS: DomainId[] = DOMAINS.map((domain) => domain.id);

export const DEFAULT_DOMAIN: DomainId = "informatique";

const DOMAIN_MAP = new Map<string, DomainDefinition>(
  DOMAINS.map((domain) => [domain.id, domain])
);

export function isDomainId(value: unknown): value is DomainId {
  return typeof value === "string" && DOMAIN_MAP.has(value);
}

export function getDomain(id: string | null | undefined): DomainDefinition | undefined {
  if (!id) {
    return undefined;
  }
  return DOMAIN_MAP.get(id);
}

export function getDomainLabel(id: string | null | undefined, locale: Locale = "fr"): string {
  const domain = getDomain(id);
  if (!domain) {
    return locale === "ar" ? "قطاعات أخرى" : locale === "en" ? "Other sectors" : "Autres secteurs";
  }
  return domain[locale] ?? domain.fr;
}

export function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .toLowerCase();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsKeyword(haystack: string, tokens: string[], keyword: string) {
  const normalizedKeyword = normalizeForMatch(keyword).trim();
  if (!normalizedKeyword) {
    return false;
  }

  if (/\s/.test(normalizedKeyword)) {
    return haystack.includes(normalizedKeyword);
  }

  // Les mots-clés latins sont comparés par début de mot (infirmi -> infirmier/infirmière).
  if (/^[a-z0-9]/.test(normalizedKeyword)) {
    return tokens.some(
      (token) => token === normalizedKeyword || token.startsWith(normalizedKeyword)
    );
  }

  // Arabe / autres alphabets : recherche par sous-chaîne.
  return haystack.includes(normalizedKeyword);
}

/**
 * Détecte le secteur d'activité à partir d'un texte libre (intitulé de poste,
 * compétences, résumé de CV...). Retourne null si aucun mot-clé ne correspond.
 */
export function detectDomain(text: string): DomainId | null {
  const haystack = normalizeForMatch(text);
  if (!haystack.trim()) {
    return null;
  }

  const tokens = haystack.replace(/[^\p{L}\p{N}+#]+/gu, " ").split(/\s+/).filter(Boolean);
  const scores = new Map<DomainId, number>();

  for (const domain of DOMAINS) {
    let score = 0;
    for (const keyword of domain.keywords) {
      if (containsKeyword(haystack, tokens, keyword)) {
        score += /\s/.test(keyword.trim()) ? 2 : 1;
      }
    }
    if (score > 0) {
      scores.set(domain.id, score);
    }
  }

  if (scores.size === 0) {
    return null;
  }

  let best: DomainId | null = null;
  let bestScore = 0;
  for (const domain of DOMAINS) {
    const score = scores.get(domain.id) ?? 0;
    if (score > bestScore) {
      best = domain.id;
      bestScore = score;
    }
  }

  return best;
}

export function detectDomainLabel(text: string, locale: Locale = "fr"): string {
  return getDomainLabel(detectDomain(text) ?? DEFAULT_DOMAIN, locale);
}

export { escapeRegex as escapeDomainRegex };
