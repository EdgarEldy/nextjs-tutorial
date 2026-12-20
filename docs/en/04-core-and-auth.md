# Core, authentication and RBAC

The core branch provides Axios instances, error mapping, authentication state, guards,
layout, theme and public routes.

Public GET endpoints use `publicApi`. Protected mutations use `api`.

Admin routes use `ProtectedRoute`, `RoleRoute` and `HasRole`. JWT claims provide roles and
permissions; a restored or malformed session is treated as unauthenticated.

Users, roles and permissions administration is available to ADMIN sessions, subject to
backend authorization. Frontend guards are presentation aids only.
