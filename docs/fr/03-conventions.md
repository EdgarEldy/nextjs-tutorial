# Conventions

- Next.js 16 App Router, React 19 et TypeScript strict
- TanStack Query v5, Zustand, Axios, React Hook Form et Zod
- Un fichier par commit
- Commits conventionnels : `<type>(<scope>): <resume>`
- Pas de `any` ni d'assertions non-null
- JSDoc sur les fonctions exportees, les hooks et les actions du store
- Texte d'interface visible en anglais
- Les composants n'appellent jamais Axios directement
- Les services decapsulent `ApiResponse<T>` et retournent `res.data.data`
- Composants serveur pour les coquilles non interactives ; composants client pour les
  listes, les dialogues, les gardes et les ecrans de mutation
