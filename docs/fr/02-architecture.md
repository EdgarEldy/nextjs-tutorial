# Architecture

```text
Wrapper de route -> page de la fonctionnalite -> hook TanStack Query -> service -> Axios -> API
```

- `src/app` contient les routes basees sur les fichiers, les groupes de routes et les
  wrappers serveur minces
- `src/features/<feature>/types` contient les modeles de l'API
- `src/features/<feature>/api` contient les services et les hooks
- `src/features/<feature>/pages` contient les composants client de la fonctionnalite
- `src/features/<feature>/dialogs` contient les formulaires de creation et d'edition
- `src/lib/axios.ts` expose `api` et `publicApi`
- `src/stores/auth.store.ts` contient l'etat d'authentification Zustand
- `contracts/` est la source de verite de l'API
