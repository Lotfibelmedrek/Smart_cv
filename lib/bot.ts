import "server-only";

import { getStoredBotLocale, setBotLocale, type BotPlatform } from "@/lib/bot-store";
import { getDomain, getDomainLabel } from "@/lib/domains";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n";
import {
  getMarketStats,
  matchJobsForCandidate,
  searchJobs,
  type JobRecord,
} from "@/lib/jobs-store";

const MAX_MESSAGE_LENGTH = 3500;

const TEXTS: Record<
  Locale,
  {
    welcome: string;
    helpTitle: string;
    commands: string;
    tryExample: string;
    noResults: (query: string) => string;
    found: (count: number, query: string) => string;
    latest: string;
    matchIntro: (skills: string) => string;
    matchNone: string;
    matchUsage: string;
    market: (stats: {
      jobs: number;
      companies: number;
      salary: string;
      domains: string;
      skills: string;
      recruiters: string;
    }) => string;
    langSet: (locale: Locale) => string;
    langUsage: string;
    footer: string;
  }
> = {
  fr: {
    welcome: "👋 Bienvenue sur Smart CV Bot !",
    helpTitle: "Voici ce que je peux faire :",
    commands:
      "• /jobs <mots-clés> — chercher des offres (tous secteurs)\n• /match <compétences> — trouver les offres qui vous correspondent\n• /market — statistiques du marché de l'emploi algérien\n• /lang fr|en|ar — changer de langue",
    tryExample: "Essayez : /jobs infirmier alger, /jobs comptable bejaia ou /jobs react",
    noResults: (query) =>
      `😕 Aucune offre trouvée pour « ${query} ».\nEssayez un autre mot-clé : santé, enseignant, comptable, commercial, BTP, développeur…`,
    found: (count, query) => `🔎 ${count} offre(s) pour « ${query} » :`,
    latest: "🆕 Dernières offres publiées :",
    matchIntro: (skills) => `🎯 Meilleures correspondances pour : ${skills}`,
    matchNone: "😕 Aucune correspondance trouvée. Essayez d'autres compétences.",
    matchUsage: "Indiquez vos compétences, ex : /match soins infirmiers, urgences ou /match react, sql",
    market: ({ jobs, companies, salary, domains, skills, recruiters }) =>
      `📊 Marché de l'emploi algérien (tous secteurs)\n• ${jobs} offres actives\n• ${companies} entreprises qui recrutent\n• Salaire moyen : ${salary} DZD / mois\n\n🧭 Top secteurs : ${domains}\n🔥 Top compétences : ${skills}\n🏢 Top recruteurs : ${recruiters}`,
    langSet: (locale) =>
      `✅ Langue définie sur ${
        locale === "ar" ? "arabe" : locale === "en" ? "anglais" : "français"
      }.`,
    langUsage: "Langues disponibles : /lang fr, /lang en, /lang ar",
    footer: "🌐 Toutes les offres : {site}/jobs",
  },
  en: {
    welcome: "👋 Welcome to Smart CV Bot!",
    helpTitle: "Here is what I can do:",
    commands:
      "• /jobs <keywords> — search offers (all sectors)\n• /match <skills> — find offers that fit you\n• /market — Algerian job market stats\n• /lang fr|en|ar — change language",
    tryExample: "Try: /jobs nurse algiers, /jobs accountant bejaia or /jobs react",
    noResults: (query) =>
      `😕 No offer found for “${query}”.\nTry another keyword: health, teacher, accountant, sales, construction, developer…`,
    found: (count, query) => `🔎 ${count} offer(s) for “${query}”:`,
    latest: "🆕 Latest published offers:",
    matchIntro: (skills) => `🎯 Best matches for: ${skills}`,
    matchNone: "😕 No match found. Try other skills.",
    matchUsage: "Send your skills, e.g. /match patient care, emergency or /match react, sql",
    market: ({ jobs, companies, salary, domains, skills, recruiters }) =>
      `📊 Algerian job market (all sectors)\n• ${jobs} active offers\n• ${companies} hiring companies\n• Average salary: ${salary} DZD / month\n\n🧭 Top sectors: ${domains}\n🔥 Top skills: ${skills}\n🏢 Top recruiters: ${recruiters}`,
    langSet: (locale) =>
      `✅ Language set to ${
        locale === "ar" ? "Arabic" : locale === "en" ? "English" : "French"
      }.`,
    langUsage: "Available languages: /lang fr, /lang en, /lang ar",
    footer: "🌐 All offers: {site}/jobs",
  },
  ar: {
    welcome: "👋 مرحبًا بك في Smart CV Bot!",
    helpTitle: "إليك ما يمكنني فعله:",
    commands:
      "• /jobs <كلمات> — البحث عن عروض (جميع القطاعات)\n• /match <مهارات> — إيجاد العروض المناسبة لك\n• /market — إحصاءات سوق العمل الجزائري\n• /lang fr|en|ar — تغيير اللغة",
    tryExample: "جرّب: /jobs ممرض أو /jobs محاسب أو /jobs react",
    noResults: (query) =>
      `😕 لا يوجد عرض لـ «${query}».\nجرّب كلمة أخرى: صحة، تعليم، محاسبة، تجارة، بناء، برمجة…`,
    found: (count, query) => `🔎 ${count} عرضًا لـ «${query}»:`,
    latest: "🆕 أحدث العروض المنشورة:",
    matchIntro: (skills) => `🎯 أفضل المطابقات لـ: ${skills}`,
    matchNone: "😕 لا توجد مطابقة. جرّب مهارات أخرى.",
    matchUsage: "أرسل مهاراتك، مثال: /match تمريض، استعجالات أو /match react, sql",
    market: ({ jobs, companies, salary, domains, skills, recruiters }) =>
      `📊 سوق العمل الجزائري (جميع القطاعات)\n• ${jobs} عرضًا نشطًا\n• ${companies} شركة توظّف\n• متوسط الراتب: ${salary} دج / شهر\n\n🧭 أهم القطاعات: ${domains}\n🔥 أفضل المهارات: ${skills}\n🏢 أفضل الشركات: ${recruiters}`,
    langSet: (locale) =>
      `✅ تم ضبط اللغة على ${
        locale === "ar" ? "العربية" : locale === "en" ? "الإنجليزية" : "الفرنسية"
      }.`,
    langUsage: "اللغات المتاحة: /lang fr, /lang en, /lang ar",
    footer: "🌐 كل العروض: {site}/jobs",
  },
};

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://smart-cv-tau-olive.vercel.app"
  );
}

function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-DZ" : "fr-FR").format(
    Math.round(value)
  );
}

function formatSalary(job: JobRecord, locale: Locale) {
  if (!job.salary_min && !job.salary_max) {
    return "";
  }

  const min = formatNumber(job.salary_min, locale);
  const max = formatNumber(job.salary_max || job.salary_min, locale);
  return `${min}–${max} DZD`;
}

function formatJobs(jobs: JobRecord[], locale: Locale) {
  return jobs
    .map((job, index) => {
      const salary = formatSalary(job, locale);
      const emoji = getDomain(job.category)?.emoji ?? "💼";
      const lines = [
        `${index + 1}. ${emoji} ${job.title} — ${job.company}`,
        `   📍 ${job.wilaya} · ${job.contract_type} · ${job.level} · ${getDomainLabel(job.category, locale)}`,
      ];

      if (salary) {
        lines.push(`   💰 ${salary}`);
      }

      return lines.join("\n");
    })
    .join("\n\n");
}

function helpText(locale: Locale) {
  const copy = TEXTS[locale];
  return [
    copy.welcome,
    "",
    copy.helpTitle,
    copy.commands,
    "",
    copy.tryExample,
    "",
    copy.footer.replace("{site}", siteUrl()),
  ].join("\n");
}

function clampMessage(text: string) {
  return text.length > MAX_MESSAGE_LENGTH
    ? `${text.slice(0, MAX_MESSAGE_LENGTH - 3)}…`
    : text;
}

function parseSkills(args: string) {
  return Array.from(
    new Set(
      args
        .split(/[,;/]+/)
        .flatMap((part) => part.split(/\s+/))
        .map((part) => part.trim())
        .filter((part) => part.length > 1)
    )
  ).slice(0, 12);
}

export async function handleBotMessage(input: {
  platform: BotPlatform;
  chatId: string;
  text: string;
  defaultLocale?: Locale;
}): Promise<{ text: string; locale: Locale }> {
  const locale =
    (await getStoredBotLocale(input.platform, input.chatId)) ??
    input.defaultLocale ??
    DEFAULT_LOCALE;
  const copy = TEXTS[locale] ?? TEXTS[DEFAULT_LOCALE];
  const raw = (input.text ?? "").trim();

  const commandMatch = raw.match(/^\/([a-zA-Z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/);
  const command = commandMatch?.[1]?.toLowerCase();
  const args = (commandMatch?.[2] ?? "").trim();

  if (!command) {
    const query = raw;
    if (!query) {
      return { text: clampMessage(helpText(locale)), locale };
    }

    const jobs = await searchJobs({ q: query, limit: 5 });
    if (jobs.length === 0) {
      return { text: clampMessage(copy.noResults(query)), locale };
    }

    return {
      text: clampMessage(
        `${copy.found(jobs.length, query)}\n\n${formatJobs(jobs, locale)}\n\n${copy.footer.replace(
          "{site}",
          siteUrl()
        )}`
      ),
      locale,
    };
  }

  switch (command) {
    case "start":
    case "help":
      return { text: clampMessage(helpText(locale)), locale };

    case "lang": {
      const requested = args.toLowerCase().slice(0, 2);
      if (!isLocale(requested)) {
        return { text: copy.langUsage, locale };
      }

      await setBotLocale(input.platform, input.chatId, requested);
      return {
        text: `${TEXTS[requested].langSet(requested)}\n\n${helpText(requested)}`,
        locale: requested,
      };
    }

    case "jobs": {
      const query = args;
      const jobs = query
        ? await searchJobs({ q: query, limit: 5 })
        : await searchJobs({ limit: 5 });

      if (jobs.length === 0) {
        return { text: clampMessage(copy.noResults(query)), locale };
      }

      const header = query ? copy.found(jobs.length, query) : copy.latest;

      return {
        text: clampMessage(
          `${header}\n\n${formatJobs(jobs, locale)}\n\n${copy.footer.replace(
            "{site}",
            siteUrl()
          )}`
        ),
        locale,
      };
    }

    case "match": {
      const skills = parseSkills(args);
      if (skills.length === 0) {
        return { text: copy.matchUsage, locale };
      }

      const matches = await matchJobsForCandidate({ skills }, 3);
      if (matches.length === 0) {
        return { text: copy.matchNone, locale };
      }

      const body = matches
        .map((match, index) => {
          const missing = match.skills_missing.slice(0, 3).join(", ");
          return [
            `${index + 1}. ${match.title} — ${match.company} (${match.match_score}% match)`,
            `   📍 ${match.wilaya} · ${match.level}`,
            match.skills_match.length > 0
              ? `   ✅ ${match.skills_match.slice(0, 4).join(", ")}`
              : "",
            missing
              ? `   📈 ${
                  locale === "ar"
                    ? "لتعزيز"
                    : locale === "en"
                      ? "To improve"
                      : "À renforcer"
                } : ${missing}`
              : "",
          ]
            .filter(Boolean)
            .join("\n");
        })
        .join("\n\n");

      return {
        text: clampMessage(
          `${copy.matchIntro(skills.join(", "))}\n\n${body}\n\n${copy.footer.replace(
            "{site}",
            siteUrl()
          )}`
        ),
        locale,
      };
    }

    case "market": {
      const stats = await getMarketStats();
      const topDomains = stats.domains
        .slice(0, 4)
        .map((item) => `${getDomainLabel(item.category, locale)} (${item.count})`)
        .join(", ");
      const topSkills = stats.top_skills
        .slice(0, 5)
        .map((item) => `${item.skill} (${Math.round(item.share)}%)`)
        .join(", ");
      const topCompanies = stats.top_companies
        .slice(0, 3)
        .map((item) => `${item.company} (${item.count})`)
        .join(", ");

      return {
        text: clampMessage(
          copy.market({
            jobs: stats.total_jobs,
            companies: stats.total_companies,
            salary: formatNumber(stats.avg_salary, locale),
            domains: topDomains || "—",
            skills: topSkills || "—",
            recruiters: topCompanies || "—",
          })
        ),
        locale,
      };
    }

    default:
      return { text: clampMessage(helpText(locale)), locale };
  }
}
