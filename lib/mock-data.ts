export type CVProfile = {
  name: string;
  level: "Junior" | "Mid" | "Senior";
  experience_years: number;
  education: string;
  skills: string[];
};

export type JobMatch = {
  id: number;
  title: string;
  company: string;
  score: number;
  skills_match: string[];
  skills_missing: string[];
  comment: string;
};

export const cvProfile: CVProfile = {
  name: "Oussama Benali",
  level: "Junior",
  experience_years: 1,
  education: "Licence 2025",
  skills: ["Communication", "Gestion de projet", "Excel", "Anglais", "Service client"],
};

export const jobMatches: JobMatch[] = [
  {
    id: 1,
    title: "Infirmier(ère) diplômé(e) d'État",
    company: "CHU Mustapha Pacha",
    score: 87,
    skills_match: ["Soins infirmiers", "Urgences", "Dossier patient informatisé"],
    skills_missing: ["Hygiène hospitalière", "Prélèvements"],
    comment: "Profil solide : renforcez les compétences d'hygiène hospitalière pour viser les services de pointe.",
  },
  {
    id: 2,
    title: "Comptable",
    company: "Cevital",
    score: 76,
    skills_match: ["Microsoft Excel", "Comptabilité générale"],
    skills_missing: ["SCF", "Sage comptabilité", "Déclarations TVA"],
    comment: "Bonne base bureautique, la maîtrise du référentiel SCF fera la différence.",
  },
  {
    id: 3,
    title: "Développeur Backend Python",
    company: "Yassir",
    score: 64,
    skills_match: ["SQL", "Git"],
    skills_missing: ["Python", "FastAPI", "Docker"],
    comment: "Des bases techniques transférables : un plan de montée en compétences est nécessaire.",
  },
  {
    id: 4,
    title: "Chargé(e) de clientèle",
    company: "Banque Nationale d'Algérie",
    score: 58,
    skills_match: ["Service client", "Communication"],
    skills_missing: ["Produits bancaires", "KYC"],
    comment: "Excellent sens du relationnel, à compléter par les connaissances produits bancaires.",
  },
  {
    id: 5,
    title: "Conducteur(trice) de travaux",
    company: "Cosider Construction",
    score: 47,
    skills_match: ["Gestion de projet"],
    skills_missing: ["Conduite de travaux", "Lecture de plans", "Sécurité chantier"],
    comment: "Profil junior sur ce poste : commencez par un poste d'assistant chantier.",
  },
];

export const radarComparisonData = [
  { skill: "Communication", candidate: 86, ideal: 92 },
  { skill: "Travail en équipe", candidate: 82, ideal: 90 },
  { skill: "Outils métier", candidate: 48, ideal: 80 },
  { skill: "Langues", candidate: 65, ideal: 78 },
  { skill: "Gestion de projet", candidate: 74, ideal: 84 },
  { skill: "Adaptabilité", candidate: 68, ideal: 81 },
];

export const skillsRoadmap = [
  { skill: "Excel avancé", learningTime: "2 weeks" },
  { skill: "Anglais professionnel", learningTime: "4 weeks" },
  { skill: "Normes HSE", learningTime: "2 weeks" },
  { skill: "Gestion de projet", learningTime: "3 weeks" },
  { skill: "Dossier patient informatisé", learningTime: "1 week" },
];

export const landingStats = [
  { label: "Jobs Analyzed", value: 192, suffix: "" },
  { label: "Sectors Covered", value: 22, suffix: "" },
  { label: "Accuracy", value: 95, suffix: "%" },
];

export const landingSteps = [
  {
    title: "Upload CV",
    description: "Drag and drop your PDF and start your instant employability scan.",
  },
  {
    title: "AI Analysis",
    description: "Our model extracts your strengths and detects missing skills instantly.",
  },
  {
    title: "Get Matches",
    description: "Receive ranked opportunities across every sector of Algeria's job market.",
  },
];

export const landingTestimonials = [
  {
    name: "Rania M.",
    school: "CHU Alger",
    role: "Nurse",
    quote:
      "I found my first hospital position in less than two weeks after following the roadmap recommendations.",
  },
  {
    name: "Yacine B.",
    school: "ESC Alger",
    role: "Accounting Graduate",
    quote:
      "The score breakdown helped me focus on SCF and accounting software, and I landed interviews quickly.",
  },
  {
    name: "Meriem K.",
    school: "ESTIN",
    role: "Data Science Student",
    quote:
      "The matching quality is surprisingly accurate and aligned with the Algerian market, whatever the sector.",
  },
];

export const algerianCompanies = [
  "Sonatrach",
  "Cevital",
  "CHU Mustapha Pacha",
  "Cosider",
  "Yassir",
  "Banque Nationale d'Algérie",
];

export const dashboardCards = [
  { title: "Total CVs Processed", value: "1,248", hint: "+18% vs last month" },
  { title: "Average Match Score", value: "68%", hint: "Across 192 active jobs" },
  { title: "Top Skill in Demand", value: "Communication", hint: "Required across many sectors" },
];

export const recentSubmissions = [
  { name: "Karim Boualem", level: "Junior", topMatch: "Infirmier d'État", score: "87%", date: "Apr 16, 2026" },
  { name: "Sarah Ait", level: "Mid", topMatch: "Comptable", score: "79%", date: "Apr 16, 2026" },
  { name: "Amine Benseghir", level: "Senior", topMatch: "Conducteur de travaux", score: "83%", date: "Apr 15, 2026" },
  { name: "Nour H.", level: "Junior", topMatch: "Développeur Backend", score: "65%", date: "Apr 15, 2026" },
  { name: "Lina Boudiaf", level: "Mid", topMatch: "Enseignante de français", score: "71%", date: "Apr 14, 2026" },
];

export const commonMissingSkills = [
  { skill: "Excel avancé", value: 48 },
  { skill: "Anglais professionnel", value: 43 },
  { skill: "HSE", value: 39 },
  { skill: "Gestion de projet", value: 32 },
  { skill: "Dossier patient informatisé", value: 27 },
];

export const cvsPerDay = [
  { day: "Mon", count: 132 },
  { day: "Tue", count: 151 },
  { day: "Wed", count: 145 },
  { day: "Thu", count: 168 },
  { day: "Fri", count: 182 },
  { day: "Sat", count: 119 },
  { day: "Sun", count: 104 },
];
