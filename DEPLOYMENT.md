# 🚀 Déploiement de Smart_cv

L'application est un **Next.js 14** avec deux modes de stockage :

| Variable `DATABASE_URL` (ou `POSTGRES_URL`) | Stockage | Recommandé pour |
|---|---|---|
| définie | **PostgreSQL** (Supabase, Neon, ou le service `db` de Docker) | production (Vercel, VPS) |
| absente | fichiers locaux `.users.json` / `.history.json` | développement local uniquement |

> 💡 L'app accepte aussi `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING` et `SUPABASE_DB_URL` (variables injectées automatiquement par l'intégration Supabase de Vercel).

Le schéma SQL (`db/schema.sql`) est créé **automatiquement** au premier appel API.
Tu peux aussi l'exécuter manuellement dans l'éditeur SQL de Supabase.

---

## Option A — Vercel + Supabase (recommandé pour un déploiement rapide)

### 1. Créer la base de données (Supabase)
1. Crée un projet sur [supabase.com](https://supabase.com) (région proche : `eu-west` / `eu-central`).
2. **Project Settings → Database → Connection string** → onglet **URI**.
   - Pour Vercel (serverless), utilise la **Transaction pooler** (port `6543`) ou la **Session pooler**.
   - Remplace `[YOUR-PASSWORD]` par le mot de passe de la base.
   - Exemple : `postgresql://postgres.xxxx:motdepasse@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require`
3. (Optionnel) Colle le contenu de `db/schema.sql` dans **SQL Editor** et exécute-le.

### 2. Configurer Vercel
1. Sur [vercel.com/new](https://vercel.com/new), importe le dépôt GitHub `Lotfibelmedrek/Smart_cv`.
2. Ajoute les variables d'environnement :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | l'URL PostgreSQL de Supabase |
| `AUTH_SESSION_SECRET` | un secret fort : `openssl rand -base64 32` |
| `N8N_WEBHOOK_URL` | l'URL de production de ton webhook n8n (`https://.../webhook/...`) ou `mock` |
| `N8N_WEBHOOK_TIMEOUT_MS` | `280000` (optionnel) |

3. Clique **Deploy**.

> ⚠️ **Durée des fonctions** : `/api/analyze-cv` demande `maxDuration = 300`. Selon ton plan Vercel, la limite réelle peut être plus basse (surtout en Hobby). Si ton workflow n8n est lent, héberge l'app sur un VPS (Option B) ou optimise n8n pour répondre en moins de ~60 s.
>
> ⚠️ **n8n** : le workflow doit être **actif** et utiliser l'URL de production `/webhook/...` (pas `/webhook-test/...`). Il doit répondre en moins de ~100 s (limite Cloudflare 524).

### 3. (Optionnel) Déployer en CLI
```bash
npm i -g vercel
vercel
vercel env add DATABASE_URL production
vercel env add AUTH_SESSION_SECRET production
vercel --prod
```

---

## Option B — VPS avec Docker (fonctionne sans limite de durée)

Prérequis : un VPS (Hetzner, OVH, Contabo…) avec Docker et Docker Compose, et idéalement un nom de domaine pointant vers l'IP du serveur.

```bash
git clone https://github.com/Lotfibelmedrek/Smart_cv.git
cd Smart_cv

# 1. Configurer l'environnement
cp .env.example .env
nano .env
#   - AUTH_SESSION_SECRET : génère un secret (openssl rand -base64 32)
#   - POSTGRES_PASSWORD   : mot de passe de la base
#   - N8N_WEBHOOK_URL     : URL de ton webhook n8n (ou "mock")
#   - DOMAIN              : ton domaine (si tu veux HTTPS)

# 2. Lancer l'application + PostgreSQL
docker compose up -d --build
#   → http://IP_DU_SERVEUR:3000

# 3. Avec HTTPS automatique (Caddy + Let's Encrypt, nécessite DOMAIN dans .env)
docker compose --profile https up -d --build
#   → https://ton-domaine
```

Commandes utiles :

```bash
docker compose logs -f app     # logs de l'app
docker compose ps              # état des services
docker compose down            # arrêter (les données restent dans le volume)
docker compose up -d --build   # mettre à jour après un git pull
```

Sauvegarde de la base :

```bash
docker compose exec db pg_dump -U smartcv smartcv > backup.sql
```

### Reverse proxy existant (Nginx / Traefik / Cloudflare Tunnel)
Si tu as déjà un reverse proxy sur le VPS, ne lance pas le profil `https` : expose simplement `APP_PORT` (par défaut `3000`) et pointe ton proxy vers `http://127.0.0.1:3000`.

---

## Développement local

```bash
npm install
npm run dev
# → http://localhost:3000 (stockage fichiers JSON si DATABASE_URL est vide)
```

Pour tester avec PostgreSQL :

```bash
docker compose up -d db
# puis mets DATABASE_URL=postgresql://smartcv:smartcv@localhost:5432/smartcv dans .env.local
npm run dev
```

---

## Variables d'environnement

| Variable | Requise | Description |
|---|---|---|
| `DATABASE_URL` | production | URL PostgreSQL (Supabase/Neon/VPS). Alias acceptés : `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `SUPABASE_DB_URL`. Vide = stockage fichiers local |
| `AUTH_SESSION_SECRET` | ✅ | Secret HMAC pour signer les cookies de session (défaut dangereux sinon) |
| `N8N_WEBHOOK_URL` | non | Webhook n8n d'analyse CV. `mock` ou vide = résultat de démo |
| `N8N_WEBHOOK_TIMEOUT_MS` | non | Timeout d'appel n8n en ms (défaut `280000`, min `10000`, max `600000`) |
| `DATABASE_POOL_MAX` | non | Taille max du pool PostgreSQL (défaut `5`) |

---

## 🔐 Checklist sécurité avant mise en ligne

- [ ] `AUTH_SESSION_SECRET` défini avec un secret fort (jamais la valeur par défaut)
- [ ] `DATABASE_URL` avec TLS (Supabase/Neon : `sslmode=require`)
- [ ] Workflow n8n **actif** en URL de production
- [ ] Envisager de protéger `/api/analyze-cv` derrière une authentification + rate limiting (actuellement ouvert, coût LLM potentiel)
- [ ] Ajouter un rate limiting sur `/api/auth/login` et `/api/auth/signup`
- [ ] Sauvegardes régulières de la base (`pg_dump`)
