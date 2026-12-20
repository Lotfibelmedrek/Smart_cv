# Smart CV Matcher DZ

Plateforme d'employabilité pour les étudiants et jeunes diplômés en informatique en Algérie :
analyse de CV, matching sémantique avec des offres réelles, CV sur-mesure, simulateur d'entretien
et observatoire du marché tech local.

**Démo en ligne :** https://smart-cv-tau-olive.vercel.app

## Fonctionnalités

| Fonctionnalité | Description |
| --- | --- |
| Analyse de CV | Upload PDF (≤ 10 Mo), extraction du profil et score d'employabilité (n8n ou mode démo `mock`). |
| Offres d'emploi (`/jobs`) | 40 offres tech algériennes (Alger, Oran, Constantine…), filtres wilaya / niveau / contrat, salaires en DZD. |
| Matching sémantique | Embeddings du CV et des offres (vecteurs 1536 dims, similarité cosinus) + couverture des compétences. Chaque score est expliqué. |
| CV sur-mesure (`/tailor`) | Réécriture du CV pour une offre (accroche, points forts, mots-clés ATS), score ATS avant/après, lettre de motivation, export PDF. |
| Simulateur d'entretien (`/interview`) | Questions générées depuis le poste et les compétences, réponses texte ou dictée vocale, feedback STAR, score et rapport PDF. |
| Observatoire marché (`/market-trends`) | Statistiques calculées en temps réel : top compétences, salaires par niveau et wilaya, recruteurs, contrats. |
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
| `N8N_WEBHOOK_URL` | non | URL du workflow n8n d'analyse ; `mock` pour le mode démo. |
| `OPENAI_API_KEY` | non | Optionnel : améliore la rédaction du CV sur-mesure. Sinon générateur local. |
| `NEXT_PUBLIC_SITE_URL` | non | URL publique pour le sitemap / Open Graph. |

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

## Déploiement

Voir [`DEPLOYMENT.md`](DEPLOYMENT.md) pour Vercel + Supabase (recommandé) et Docker/VPS.
