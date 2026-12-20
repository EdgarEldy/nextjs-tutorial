# Conventions

- Next.js 16 App Router, React 19 and strict TypeScript
- TanStack Query v5, Zustand, Axios, React Hook Form and Zod
- One file per commit
- Conventional commits: `<type>(<scope>): <summary>`
- No `any` or non-null assertions
- JSDoc on exported functions, hooks and store actions
- Visible UI text in English
- Components never call Axios directly
- Services unwrap `ApiResponse<T>` and return `res.data.data`
- Server Components for non-interactive shells; Client Components for lists, dialogs,
  guards and mutation screens
