# Architecture

```text
Route wrapper -> feature page -> TanStack Query hook -> service -> Axios -> API
```

- `src/app` contains file-based routes, route groups and thin server wrappers
- `src/features/<feature>/types` contains API models
- `src/features/<feature>/api` contains services and hooks
- `src/features/<feature>/pages` contains the client feature components
- `src/features/<feature>/dialogs` contains create and edit forms
- `src/lib/axios.ts` exposes `api` and `publicApi`
- `src/stores/auth.store.ts` contains the Zustand auth state
- `contracts/` is the API source of truth
