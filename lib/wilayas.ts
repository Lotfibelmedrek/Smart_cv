import { normalizeText } from "@/lib/embeddings";

/**
 * Les 58 wilayas algériennes (noms utilisés dans les offres).
 * Sert à extraire une wilaya propre depuis les libellés des APIs externes
 * (« Alger, Algérie », « Oran - Algérie », « Algiers »…).
 */
export const WILAYAS = [
  "Adrar",
  "Chlef",
  "Laghouat",
  "Oum El Bouaghi",
  "Batna",
  "Béjaïa",
  "Biskra",
  "Béchar",
  "Blida",
  "Bouira",
  "Tamanrasset",
  "Tébessa",
  "Tlemcen",
  "Tiaret",
  "Tizi Ouzou",
  "Alger",
  "Djelfa",
  "Jijel",
  "Sétif",
  "Saïda",
  "Skikda",
  "Sidi Bel Abbès",
  "Annaba",
  "Guelma",
  "Constantine",
  "Médéa",
  "Mostaganem",
  "M'Sila",
  "Mascara",
  "Ouargla",
  "Oran",
  "El Bayadh",
  "Illizi",
  "Bordj Bou Arréridj",
  "Boumerdès",
  "El Tarf",
  "Tindouf",
  "Tissemsilt",
  "El Oued",
  "Khenchela",
  "Souk Ahras",
  "Tipaza",
  "Mila",
  "Aïn Defla",
  "Naâma",
  "Aïn Témouchent",
  "Ghardaïa",
  "Relizane",
  "Timimoun",
  "Bordj Badji Mokhtar",
  "Ouled Djellal",
  "Béni Abbès",
  "In Salah",
  "In Guezzam",
  "Touggourt",
  "Djanet",
  "El M'Ghair",
  "El Meniaa",
] as const;

const WILAYA_ALIASES: Record<string, string> = {
  algiers: "Alger",
  alger: "Alger",
  oran: "Oran",
  constantine: "Constantine",
  annaba: "Annaba",
  blida: "Blida",
  setif: "Sétif",
  bejaia: "Béjaïa",
  tlemcen: "Tlemcen",
  "tizi ouzou": "Tizi Ouzou",
  batna: "Batna",
  biskra: "Biskra",
  djelfa: "Djelfa",
  "sidi bel abbes": "Sidi Bel Abbès",
  mostaganem: "Mostaganem",
  mascara: "Mascara",
  ouargla: "Ouargla",
  "el oued": "El Oued",
  gharbaia: "Ghardaïa",
  ghardaia: "Ghardaïa",
  "bordj bou arreridj": "Bordj Bou Arréridj",
  boumerdes: "Boumerdès",
  tipaza: "Tipaza",
  medea: "Médéa",
  mila: "Mila",
  "ain defla": "Aïn Defla",
  naama: "Naâma",
  "ain temouchent": "Aïn Témouchent",
  relizane: "Relizane",
  "el tarf": "El Tarf",
  "souk ahras": "Souk Ahras",
  khenchela: "Khenchela",
  "el bayadh": "El Bayadh",
  illizi: "Illizi",
  tindouf: "Tindouf",
  tissemsilt: "Tissemsilt",
  adrar: "Adrar",
  chlef: "Chlef",
  laghouat: "Laghouat",
  "oum el bouaghi": "Oum El Bouaghi",
  bouira: "Bouira",
  tamanrasset: "Tamanrasset",
  tebessa: "Tébessa",
  tiaret: "Tiaret",
  jijel: "Jijel",
  saida: "Saïda",
  skikda: "Skikda",
  guelma: "Guelma",
  timimoun: "Timimoun",
  "bordj badji mokhtar": "Bordj Badji Mokhtar",
  "ouled djellal": "Ouled Djellal",
  "beni abbes": "Béni Abbès",
  "in salah": "In Salah",
  "in guezzam": "In Guezzam",
  touggourt: "Touggourt",
  djanet: "Djanet",
  "el mghair": "El M'Ghair",
  "el meniaa": "El Meniaa",
};

const NORMALIZED_WILAYAS = [...WILAYAS]
  .map((name) => ({ name, normalized: normalizeText(name) }))
  .sort((a, b) => b.normalized.length - a.normalized.length);

const COUNTRY_LABELS = new Set([
  "algerie",
  "algeria",
  "dz",
  "algeria dz",
  "algérie",
  "الجزائر",
]);

/**
 * Extrait la wilaya d'un libellé libre. Retourne null si aucun nom connu
 * n'est présent (l'appelant décide alors de la valeur par défaut).
 */
export function extractWilaya(value: string): string | null {
  const raw = (value ?? "").trim();
  if (!raw) {
    return null;
  }

  // La ponctuation devient un espace pour que « Alger, Algérie » ou
  // « Hydra, Daïra ..., Alger, Algérie » soient reconnus proprement.
  const normalized = ` ${normalizeText(raw).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

  // On retient la wilaya connue la plus à droite dans le libellé : les APIs
  // écrivent « Commune, Daïra, Wilaya, Algérie » (ex. « Bab El Oued, ...,
  // Alger, Algérie » → Alger, et non la wilaya d'El Oued).
  let best: { name: string; index: number; length: number } | null = null;

  for (const entry of NORMALIZED_WILAYAS) {
    const needle = entry.normalized;
    const index = normalized.lastIndexOf(` ${needle} `);
    if (
      index >= 0 &&
      (!best || index > best.index || (index === best.index && needle.length > best.length))
    ) {
      best = { name: entry.name, index, length: needle.length };
    }
  }

  for (const [alias, canonical] of Object.entries(WILAYA_ALIASES)) {
    const index = normalized.lastIndexOf(` ${alias} `);
    if (
      index >= 0 &&
      (!best || index > best.index || (index === best.index && alias.length > best.length))
    ) {
      best = { name: canonical, index, length: alias.length };
    }
  }

  if (best) {
    return best.name;
  }

  const firstSegment = normalizeText(raw.split(/[,;/|–—-]/)[0] ?? "").trim();
  if (firstSegment && !COUNTRY_LABELS.has(firstSegment) && firstSegment.length >= 3) {
    return raw.split(/[,;/|–—-]/)[0]?.trim() ?? null;
  }

  return null;
}

export function isKnownWilaya(value: string): boolean {
  const normalized = normalizeText(value);
  return NORMALIZED_WILAYAS.some((entry) => entry.normalized === normalized);
}
