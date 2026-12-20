# Tests, CI et deploiement

## Tests

Les tests utilisent Vitest, React Testing Library et MSW, et vivent a cote du fichier
source qu'ils couvrent. MSW simule le backend pour que les tests s'executent sans API
reelle.

Par fonctionnalite, les tests couvrent :

- les parametres de service et les reponses `ApiResponse<T>` decapsulees
- les etats de chargement et de donnees des requetes
- l'invalidation du cache des mutations
- les etats de chargement, d'erreur, vide et de donnees des listes
- le controle d'acces des actions ADMIN
- la validation des dialogues
- la gestion des reponses backend 400, 409 et 422
- le comportement 404 du detail
- le flux de panier et de paiement

Lancer les tests avec :

```powershell
npm test
```

## Integration continue

`.github/workflows/ci.yml` s'execute sur chaque pull request ciblant `master`. Le job
recupere le depot, installe Node.js 24 avec cache npm, puis lance dans l'ordre :

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

Il n'y a pas de job de deploiement separe ; la CI ne fait que verifier la pull request.

## Docker

Ce depot n'a ni Dockerfile ni fichier docker-compose. Il n'existe aucune configuration
conteneurisee a construire ou a lancer.

## Deploiement

La production s'execute comme un serveur Next.js construit, pas comme un export statique :

```powershell
npm run build
npm run start
```

`next.config.ts` reecrit `/api/v1/*` vers le backend afin que le navigateur appelle une
seule origine et evite les requetes preflight CORS. En developpement, la reecriture cible
`http://localhost:8080`. En production, la destination de la reecriture doit pointer vers
la vraie origine du backend, et la plateforme qui heberge l'application a besoin d'une
regle equivalente de reecriture ou de reverse-proxy (par exemple une reecriture Vercel ou
un bloc `location` nginx) pour que `/api/v1/*` atteigne toujours le backend.
