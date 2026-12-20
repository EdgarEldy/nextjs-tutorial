# Testing, CI and deployment

## Testing

Tests use Vitest, React Testing Library and MSW, and live next to the source file they
cover. MSW mocks the backend so tests run without a real API.

Per feature, tests cover:

- service params and unwrapped `ApiResponse<T>` responses
- query loading and data states
- mutation cache invalidation
- list loading, error, empty and data states
- ADMIN action gating
- dialog validation
- backend 400, 409 and 422 handling
- detail 404 behavior
- the cart and checkout flow

Run tests with:

```powershell
npm test
```

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request targeting `master`. The job checks
out the repository, sets up Node.js 24 with npm caching, then runs in order:

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

There is no separate deploy job; CI only verifies the pull request.

## Docker

This repository has no Dockerfile and no docker-compose file. There is no containerized
setup to build or run.

## Deployment

Production runs as a built Next.js server, not a static export:

```powershell
npm run build
npm run start
```

`next.config.ts` rewrites `/api/v1/*` to the backend so the browser calls a single origin
and avoids CORS preflight requests. In development the rewrite targets
`http://localhost:8080`. In production, the rewrite destination must point at the real
backend origin, and whatever platform hosts the application needs an equivalent
rewrite or reverse-proxy rule (for example a Vercel rewrite or an nginx `location` block)
so `/api/v1/*` still reaches the backend.
