# Configuration de déploiement Vercel

Ce document explique comment configurer Vercel pour déployer automatiquement les branches `develop` et `main` sur des domaines différents.

## Architecture de déploiement

- **Branche `develop`** → `staging.reseautageclub.com` (Environnement de staging)
- **Branche `main`** → `reseautageclub.com` (Environnement de production)

## Configuration dans Vercel Dashboard

### 1. Connexion du projet GitHub

1. Connectez-vous à [Vercel](https://vercel.com)
2. Importez votre projet depuis GitHub : `wadieaymen0-cell/reseautageclub`
3. Assurez-vous que Vercel a accès au repository

### 2. Configuration des branches

Dans les paramètres du projet Vercel :

1. Allez dans **Settings** → **Git**
2. Configurez la **Production Branch** : `main`
3. Dans **Deploy Hooks**, activez les déploiements automatiques pour :
   - `main` (production)
   - `develop` (preview/staging)

### 3. Configuration des domaines

#### Pour la production (main)
1. Allez dans **Settings** → **Domains**
2. Ajoutez le domaine : `reseautageclub.com`
3. Configurez également `www.reseautageclub.com` (optionnel)
4. Assignez ce domaine à la branche `main`

#### Pour le staging (develop)
1. Dans **Settings** → **Domains**
2. Ajoutez le domaine : `staging.reseautageclub.com`
3. Assignez ce domaine à la branche `develop`

### 4. Configuration DNS

Dans votre fournisseur DNS (ex: Cloudflare, OVH, etc.) :

#### Pour reseautageclub.com
```
Type: A
Name: @
Value: 76.76.21.21 (Vercel IP)

Type: CNAME
Name: www
Value: cname.vercel-dns.com
```

#### Pour staging.reseautageclub.com
```
Type: CNAME
Name: staging
Value: cname.vercel-dns.com
```

### 5. Variables d'environnement

Dans **Settings** → **Environment Variables** :

#### Pour Production (main)
- `NEXT_PUBLIC_ENV` = `production`
- Autres variables spécifiques à la production (API keys, database URLs, etc.)

#### Pour Staging (develop)
- `NEXT_PUBLIC_ENV` = `staging`
- Autres variables spécifiques au staging

**Important** : Sélectionnez la branche appropriée pour chaque variable d'environnement.

## Workflow de développement

### Développement sur staging
```bash
# Sur la branche develop
git checkout develop
git add .
git commit -m "Votre message"
git push origin develop
```

Le push déclenchera automatiquement un déploiement sur `staging.reseautageclub.com`.

### Déploiement en production
```bash
# Merge develop vers main
git checkout main
git merge develop
git push origin main
```

Le push déclenchera automatiquement un déploiement sur `reseautageclub.com`.

## Vérification des déploiements

1. **Via Vercel Dashboard** : Consultez l'onglet "Deployments" pour voir l'état
2. **Via CLI Vercel** :
   ```bash
   npm i -g vercel
   vercel list
   ```

## Rollback en cas de problème

Si un déploiement pose problème :

1. Allez dans **Deployments** sur Vercel
2. Trouvez le déploiement précédent stable
3. Cliquez sur "Promote to Production"

Ou via CLI :
```bash
vercel rollback
```

## Notes importantes

- Le fichier `vercel.json` à la racine du projet configure les options communes
- Les déploiements sont automatiques dès qu'un push est effectué sur `main` ou `develop`
- Les Preview Deployments sont créés automatiquement pour les Pull Requests
- Assurez-vous que toutes les variables d'environnement sensibles sont configurées dans Vercel (pas dans le code)

## Troubleshooting

### Le domaine ne fonctionne pas
- Vérifiez la propagation DNS (peut prendre jusqu'à 48h)
- Vérifiez que le domaine est bien assigné à la bonne branche dans Vercel
- Vérifiez les enregistrements DNS chez votre provider

### Build échoue
- Vérifiez les logs dans l'onglet "Deployments"
- Assurez-vous que toutes les dépendances sont dans `package.json`
- Vérifiez que les variables d'environnement sont bien configurées

### Les changements ne sont pas déployés
- Vérifiez que Git Deployments est activé dans les settings
- Vérifiez que le commit a bien été poussé sur GitHub
- Consultez les webhooks GitHub → Settings → Webhooks
