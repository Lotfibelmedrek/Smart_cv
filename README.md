# Smart CV Matcher DZ

Plateforme d'employabilité pour les étudiants et jeunes diplômés en informatique en Algérie :
analyse de CV, matching sémantique avec des offres réelles, CV sur-mesure, simulateur d'entretien
et observatoire du marché tech local.

**Démo en ligne :** https://smart-cv-tau-olive.vercel.app

## Fonctionnalités

| Fonctionnalité | Description |
| --- | --- |
| Analyse de CV | Upload PDF (≤ 10 Mo), extraction du profil et score d'employabilité. Avec `OPENAI_API_KEY` : extraction du texte du PDF puis analyse par LLM (profil, compétences, score, résumé) et matching sur les vraies offres ; sinon n8n (`N8N_WEBHOOK_URL`) ou mode démo `mock`. |
| Offres d'emploi (`/jobs`) | 40 offres tech algériennes (Alger, Oran, Constantine…), filtres wilaya / niveau / contrat, salaires en DZD. |
| Matching sémantique | Embeddings du CV et des offres (vecteurs 1536 dims, similarité cosinus) + couverture des compétences. Chaque score est expliqué. |
| CV sur-mesure (`/tailor`) | Réécriture du CV pour une offre (accroche, points forts, mots-clés ATS), score ATS avant/après, lettre de motivation, export PDF. |
| Simulateur d'entretien (`/interview`) | Questions générées depuis le poste et les compétences, réponses texte ou dictée vocale, feedback STAR, score et rapport PDF. |
| Observatoire marché (`/market-trends`) | Statistiques calculées en temps réel : top compétences, salaires par niveau et wilaya, recruteurs, contrats. |
| Multilingue FR / EN / AR | Sélecteur de langue dans la barre de navigation, interface traduite (FR, EN, AR) avec passage automatique en RTL pour l'arabe. |
| Profil public partageable (`/p/[token]`) | Publication d'un profil anonymisé (compétences, score, meilleures offres) accessible par lien et QR code, compteur de vues, dépublication. |
| Premium (`/premium`) | Offres Pro / Pro+ mensuelles ou annuelles, paiement Chargily (CIB / Edahabia) avec webhook signé, mode démo sans clé (activation 30 jours). |
| Bot Telegram & WhatsApp (`/bot`) | Même moteur de recherche d'offres / matching / marché via Telegram et WhatsApp Cloud API, avec démo intégrée sur le site et langue par utilisateur. |
| Compte & historique | Inscription / connexion (scrypt + sessions HMAC), historique des analyses, suppression. |
| Qualité | Tests unitaires Vitest, CI GitHub Actions, rate limiting, SEO (métadonnées, `robots.txt`, `sitemap.xml`). |

## Stack

- **Next.js 14** (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- **PostgreSQL** (Supabase en production) via `pg` — fallback fichiers JSON en dev sans base
- **Vitest** pour les tests, **GitHub Actions** pour la CI
- Déploiement **Vercel** (ou Docker + Caddy sur VPS, voir `DEPLOYMENT.md`)

## Démarrage local

```bash
npm install
cp .env.example .env      # ajuste les variables si besoin
npm run dev               # http://localhost:3000
```

Sans `DATABASE_URL`, l'application fonctionne en mode fichiers (`.history.json` + `db/seed-jobs.json`).
Avec une base PostgreSQL, les tables et les 40 offres de démonstration sont créées automatiquement
au premier appel.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | non (prod : oui) | Chaîne de connexion PostgreSQL (Supabase pooler). |
| `AUTH_SESSION_SECRET` | oui en prod | Clé de signature des cookies de session. |
| `N8N_WEBHOOK_URL` | non | URL du workflow n8n d'analyse ; `mock` pour le mode démo. Une vraie URL est prioritaire sur `OPENAI_API_KEY`. |
| `OPENAI_API_KEY` | non | Active l'**IA réelle** : analyse du CV PDF (texte extrait via `unpdf` puis LLM) + rédaction du CV sur-mesure. Sans clé : mode démo. |
| `OPENAI_BASE_URL`, `OPENAI_CHAT_MODEL` | non | Fournisseur compatible OpenAI (Groq, Gemini, OpenRouter…) et modèle (défaut `https://api.openai.com/v1` + `gpt-4o-mini`). |
| `NEXT_PUBLIC_SITE_URL` | non | URL publique pour le sitemap, Open Graph, QR codes et liens de partage. |
| `CHARGILY_SECRET_KEY` | non | Clé secrète Chargily pour les paiements réels (sans clé : paiement en mode démo). |
| `TELEGRAM_BOT_TOKEN` | non | Token du bot Telegram (@BotFather). |
| `TELEGRAM_WEBHOOK_SECRET` | non | Secret vérifié dans l'en-tête `X-Telegram-Bot-Api-Secret-Token`. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | non | Identifiants WhatsApp Cloud API (Meta). |
| `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | non | Vérification du webhook et signature `X-Hub-Signature-256`. |
| `EMPLOITIC_ENABLED`, `EMPLOITIC_PAGES` | non | Import gratuit des dernières offres publiques Emploitic (actif par défaut, 2 pages = 40 offres/jour). |
| `CAREERJET_API_KEY` | non | Clé API Careerjet / Optioncarriere.dz (payante, optionnelle) pour un import supplémentaire en continu. Sans clé : Emploitic + catalogue local. |
| `CAREERJET_LOCALE` | non | Locale Careerjet (défaut `fr_DZ`). |
| `CRON_SECRET` | non | Secret protégeant `/api/cron/ingest-jobs` (Vercel Cron l'envoie automatiquement en `Authorization: Bearer`). |
| `JOBS_INGEST_PAGES`, `JOBS_INGEST_PAGE_SIZE`, `JOBS_INGEST_QUERIES` | non | Réglages de l'import (pages par requête, taille de page, requêtes séparées par des virgules). |

Le bot se connecte en enregistrant le webhook : `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=<URL>/api/bot/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>` et, pour WhatsApp, l'URL `<URL>/api/bot/whatsapp` dans Meta. Commandes : `/start`, `/jobs <mots-clés>`, `/match <compétences>`, `/market`, `/lang fr|en|ar`.

Les offres réelles sont importées automatiquement chaque jour par Vercel Cron (`vercel.json`, 05:00 UTC) via `/api/cron/ingest-jobs` :
- **Emploitic** (gratuit, sans clé) : lit les pages publiques de recherche et ajoute les dernières offres (santé, finance, BTP, informatique…), enrichies (secteur, compétences, wilaya) ;
- **Careerjet** (optionnel, si `CAREERJET_API_KEY` est configurée) : offres temps réel supplémentaires.

Import manuel :

```bash
# Toutes les sources (Emploitic gratuit ; Careerjet seulement s'il est configuré)
curl -X POST "https://<URL>/api/cron/ingest-jobs?dryRun=1" -H "Authorization: Bearer <CRON_SECRET>"

# Emploitic uniquement
curl -X POST "https://<URL>/api/cron/ingest-jobs?source=emploitic&pages=2" -H "Authorization: Bearer <CRON_SECRET>"

# Careerjet uniquement (nécessite CAREERJET_API_KEY)
curl -X POST "https://<URL>/api/cron/ingest-jobs?source=careerjet&keywords=infirmier|comptable&pages=1" \
  -H "Authorization: Bearer <CRON_SECRET>"
```

## Scripts

```bash
npm run dev        # serveur de développement
npm run build      # build de production
npm run start      # serveur de production
npm run lint       # ESLint
npm test           # tests unitaires Vitest
npx tsc --noEmit   # vérification TypeScript
```

## API principale

| Route | Méthode | Description |
| --- | --- | --- |
| `/api/analyze-cv` | POST | Analyse un CV PDF (rate limit : 12 / 10 min / IP). |
| `/api/jobs` | GET | Liste les offres avec filtres `q`, `wilaya`, `level`, `contract`, `skill`. |
| `/api/jobs/stats` | GET | Statistiques de l'observatoire du marché. |
| `/api/jobs/match` | POST | Classe les offres selon un profil (`skills`, `level`, `targetRole`…). |
| `/api/cv/tailor` | POST | Génère le CV sur-mesure + lettre pour une offre. |
| `/api/interview/questions` | POST | Génère les questions d'entretien. |
| `/api/interview/evaluate` | POST | Évalue une réponse (score, points forts, axes d'amélioration). |
| `/api/auth/*`, `/api/history*` | — | Authentification et historique. |
| `/api/profile/public` | GET / POST / DELETE | Lit, publie (ou met à jour) et dépublie le profil public + QR code. |
| `/api/premium/status` | GET | Statut de l'abonnement (plan, expiration, mode démo). |
| `/api/premium/checkout` | POST | Crée un paiement Chargily ou active l'abonnement en mode démo. |
| `/api/premium/webhook` | POST | Webhook Chargily signé (`checkout.paid`) qui active l'abonnement. |
| `/api/bot/demo` | POST | Chat de démonstration du bot (même moteur que Telegram / WhatsApp). |
| `/api/bot/telegram` | GET / POST | Info bot + webhook Telegram. |
| `/api/bot/whatsapp` | GET / POST | Vérification Meta (`hub.challenge`) + webhook WhatsApp. |
| `/api/bot/status` | GET | État de configuration des canaux et URLs de webhook. |
| `/api/cron/ingest-jobs` | GET / POST | Importe les offres réelles dans `smartcv_jobs` (protégé par `CRON_SECRET`). `source=all` (défaut) · `emploitic` (gratuit) · `careerjet` (si clé) ; `pages`, `pageSize`, `location`, `keywords`, `dryRun`. |

## Déploiement

Voir [`DEPLOYMENT.md`](DEPLOYMENT.md) pour Vercel + Supabase (recommandé) et Docker/VPS.
