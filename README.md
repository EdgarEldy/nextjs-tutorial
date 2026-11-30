# nextjs-tutorial

A **Next.js 16** management application for ShopAdmin, connected to a Spring Boot REST API
secured with JWT. It provides authentication, administration, catalog management, customers,
orders, cart checkout and an operational dashboard.

This document specifies the application to be built, its real backend integration and the
branch-by-branch implementation. It also explains the Next.js concepts used by the project.

## Table of contents

- [What is Next.js?](#what-is-nextjs)
- [Application overview](#application-overview)
- [Installation and configuration](#installation-and-configuration)
- [Backend contract](#backend-contract)
- [Tech stack](#tech-stack)
- [Branching strategy](#branching-strategy)
- [Project structure](#project-structure)
- [Rendering and server/client components](#rendering-and-serverclient-components)
- [Working with the REST API](#working-with-the-rest-api)
- [Authentication and RBAC](#authentication-and-rbac)
- [Error handling](#error-handling)
- [Mockup and UI](#mockup-and-ui)
- [Forms and dialogs](#forms-and-dialogs)
- [Testing strategy](#testing-strategy)
- [feature/core-architecture](#featurecore-architecture)
- [feature/auth](#featureauth)
- [feature/rbac](#featurerbac)
- [feature/categories](#featurecategories)
- [feature/products](#featureproducts)
- [feature/customers](#featurecustomers)
- [feature/orders](#featureorders)
- [feature/dashboard](#featuredashboard)
- [feature/docs](#featuredocs)
- [Order of work](#order-of-work)
- [Concepts covered](#concepts-covered)
- [Git workflow](#git-workflow)
- [Troubleshooting](#troubleshooting)

---

## What is Next.js?

**React** is a JavaScript library for building user interfaces from components. It provides
JSX, state, hooks and a rendering model. Developers can combine React with their choice of
router, build tools and server configuration to create an application.

**Next.js** is a framework built on **React**. It uses React to build the interface and adds
an integrated application structure, routing, rendering and deployment tooling. Next.js does
not replace React: this project still uses React components, hooks and TypeScript/TSX.
React can be used without Next.js; Next.js applications use React.

### What Next.js adds to React

| Concern | React application | Next.js application |
|---|---|---|
| Components | React renders components and manages state. | Uses the same React components, state and hooks. |
| Routing | Typically add and configure a router. | App Router creates routes from folders and special files. |
| Rendering | Commonly renders in the browser; server rendering is possible with additional setup. | Integrates server rendering, prerendering and client-side navigation. |
| Shared page structure | Compose shared components and configure how routes use them. | Nested layouts provide a built-in convention for shared route UI. |
| Server code | Choose and configure a server when one is needed. | Supports Server Components and server endpoints alongside the React application. |
| Application setup | Choose and configure build tools and integrations. | Supplies build defaults, routing conventions and deployment options. |

These are differences in **defaults and integration**, not capabilities exclusive to Next.js.
React can be used with routing and server rendering through suitable libraries and setup.
Next.js brings these choices together, but introduces concepts such as the server/client
boundary and additional rendering and caching decisions.

For example, this is a React component:

```tsx
export default function ProductsPage() {
  return <h1>Products</h1>
}
```

In a React application, a routing library can be configured to display that component at
`/products`. In Next.js App Router, placing it in
`src/app/(dashboard)/products/page.tsx` makes it the `/products` page by convention.
The component is still React; the file-based route is provided by Next.js. Similarly,
`src/app/(dashboard)/products/[id]/page.tsx` defines a dynamic product detail route.

### How this project uses Next.js

| Next.js feature | Purpose in ShopAdmin |
|---|---|
| App Router | Define authentication and management routes using files under `src/app/`. |
| Route groups | Organize `(auth)` and `(dashboard)` layouts without changing URL paths. |
| Layouts | Share the root application structure and the ShopAdmin shell between pages. |
| Server Components | Render non-interactive shells and server-side layout concerns. |
| Client Components | Implement interactive lists, forms, dialogs, guards and mutations. |
| `loading.tsx`, `error.tsx`, `not-found.tsx` | Provide route-level loading, error and not-found UI. |
| API rewrite | Forward browser requests under `/api/v1` to the backend in development. |

The Next.js server delivers the frontend and can run server-side application code. It does
not replace the separate Spring Boot REST API, which remains responsible for business data,
authentication and authorization.

### Pages, navigation and layouts

App Router maps folders to URL segments and `page.tsx` files to accessible pages:

| Page file | URL |
|---|---|
| `src/app/(auth)/login/page.tsx` | `/login` |
| `src/app/(dashboard)/products/page.tsx` | `/products` |
| `src/app/(dashboard)/products/[id]/page.tsx` | `/products/:id` |

Parenthesized route groups organize files and layouts but do not appear in the URL. `[id]`
is a dynamic segment. `src/app/layout.tsx` defines the root HTML structure; nested layouts
wrap their pages through `children`. Next.js `Link` enables client-side navigation between
routes after the application has loaded.

The UI access wrappers in this project control navigation and presentation in the browser;
they are not a security boundary. The backend must enforce authorization on every request.

---

## Application overview

ShopAdmin is an interactive administration application, not a static mockup. Its screens
read and update real records through the REST API:

| Area | Application behavior |
|---|---|
| Authentication | Register and activate accounts, sign in, manage a session and recover passwords. |
| Administration | Manage users, roles and permissions, subject to API authorization. |
| Catalog | Browse categories and products; administrators manage their records. |
| Customers | Search customers, manage their details and inspect their order history. |
| Orders and cart | Add products to a cart, check out, inspect orders and manage their status. |
| Dashboard | Show available API-backed counts and order information with clear labels. |

The mockup defines appearance, not data. Counts, records, statuses and monetary totals come
from API responses; no hard-coded examples are presented as actual business data. Where
the API lacks a metric or supported ordering, the UI must not invent one. Errors, empty
results and unavailable data remain visible to the user.

The API is a separate service: the application must not be treated as a replacement backend.
Tests may use MSW or isolated test data, but normal application flows use the configured API.

---

## Installation and configuration

### Prerequisites

- Node.js and npm compatible with the project's Next.js version.
- The application source, including `package.json` and `package-lock.json`.
- Access to the existing backend API; its local address in the examples is
  `http://localhost:8080`.

### Install dependencies

From the application root, install the versions recorded in the lockfile:

```bash
npm ci
```

### Configure the API

Create `.env.local` in the application root:

```dotenv
NEXT_PUBLIC_API_BASE_URL=/api/v1
```

This value is available in browser JavaScript and is not a secret. The Axios clients use it
for API requests. Configure the rewrite in `next.config.ts` to forward `/api/v1/*` to
`http://localhost:8080/api/v1/*`. For example, include this in the existing configuration:

```ts
async rewrites() {
  return [
    { source: '/api/v1/:path*', destination: 'http://localhost:8080/api/v1/:path*' },
  ]
}
```

Change the destination when the backend runs elsewhere. Do not put credentials or tokens in
public environment variables or commit local secrets. Restart the development server after
changing environment configuration.

### Run and verify

```bash
npm run dev
```

Open `http://localhost:3000`. Check that the application loads and a public catalog request
reaches the configured API. Sign in with an existing account to verify authenticated flows.
Before merging changes, run:

```bash
npm run lint
npm test
npm run build
```

To run the production build locally, use `npm run build` followed by `npm run start`.
Ensure the API rewrite or deployment proxy reaches the backend in that environment too.

---

## Backend contract

| Item | Value |
|---|---|
| Project | `spring-boot-tutorial` |
| Path prefix | `/api/v1` |
| Authentication | `POST /api/v1/auth/login` returns the JWT |

Every response uses `ApiResponse<T>`:

```ts
interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  timestamp: string
}

interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

interface ProblemDetail {
  type?: string
  title: string
  status: number
  detail: string
  instance: string
  fieldErrors?: Record<string, string>
}

interface AppError {
  kind:
    | 'VALIDATION'
    | 'UNAUTHENTICATED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'BUSINESS_RULE'
    | 'SERVER'
    | 'NETWORK'
  status: number
  message: string
  fieldErrors?: Record<string, string>
}
```

Frontend models mirror the API JSON exactly. JSON fields use snake_case:
`first_name`, `role_name`, `category_name`, `unit_price`, `total_amount`.

### Auth endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/api/v1/auth/register` | Public | Body `RegisterRequest`; creates a disabled account and sends a 6-digit OTP; returns `UserResponse` |
| POST | `/api/v1/auth/activate-account` | Public | Body `ActivateAccountRequest`; returns `UserResponse` |
| POST | `/api/v1/auth/login` | Public | Body `LoginRequest`; returns `AuthResponse` |
| POST | `/api/v1/auth/logout` | Authenticated | Blacklists the JWT |
| POST | `/api/v1/auth/refresh-token` | Authenticated | Send the refresh token as Bearer; returns `AuthResponse` |
| GET | `/api/v1/auth/me` | Authenticated | Returns the current `UserResponse` |
| POST | `/api/v1/auth/forgot-password` | Public | Body `ForgotPasswordRequest`; always returns a neutral confirmation |
| POST | `/api/v1/auth/reset-password?token=` | Public | Body `ResetPasswordRequest`; token is a query parameter |

### Users endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/users` | ADMIN | Paginated user list |
| GET | `/api/v1/users/{id}` | ADMIN | Detail with roles |
| PUT | `/api/v1/users/{id}` | ADMIN | Body `UpdateProfileRequest`; updates username and/or email |
| DELETE | `/api/v1/users/{id}` | ADMIN | Deletes a user; the UI disables deleting the current account |
| PATCH | `/api/v1/users/{id}/lock` | ADMIN | 422 if locking the current account |
| PATCH | `/api/v1/users/{id}/unlock` | ADMIN | Unlocks an account |
| PATCH | `/api/v1/users/{id}/roles` | ADMIN | Body `UpdateUserRolesRequest` |

### Roles endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/roles` | ADMIN | Paginated role list |
| POST | `/api/v1/roles` | ADMIN | Body `RoleRequest` |
| PUT | `/api/v1/roles/{id}` | ADMIN | Body `RoleRequest` |
| DELETE | `/api/v1/roles/{id}` | ADMIN | 422 if still assigned to users |
| PATCH | `/api/v1/roles/{roleId}/permissions` | ADMIN | Body `UpdateRolePermissionsRequest` |

### Permissions endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/permissions` | ADMIN | Paginated permission list |
| POST | `/api/v1/permissions` | ADMIN | Body `PermissionRequest` |
| DELETE | `/api/v1/permissions/{id}` | ADMIN | 422 if still assigned to a role |

### Categories endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/categories` | Public | Paginated; `products` is empty in list responses |
| GET | `/api/v1/categories/{id}` | Public | Detail with `products` filled |
| POST | `/api/v1/categories` | ADMIN | Body `CategoryRequest` |
| PUT | `/api/v1/categories/{id}` | ADMIN | Body `CategoryRequest` |
| DELETE | `/api/v1/categories/{id}` | ADMIN | 422 if category still has products |

```ts
interface CategoryRequest {
  category_name: string
}

interface CategoryResponse {
  id: number
  category_name: string
  created_at: string
  updated_at: string
  products: ProductResponse[]
}
```

### Products endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/products` | Public | Paginated; filters: `categoryId`, `productName`, `minPrice`, `maxPrice`, `sort` |
| GET | `/api/v1/products/{id}` | Public | Product detail |
| POST | `/api/v1/products` | ADMIN | Body `ProductRequest`; 404 if the category does not exist |
| PUT | `/api/v1/products/{id}` | ADMIN | Body `ProductRequest`; 409 if the product changed elsewhere |
| DELETE | `/api/v1/products/{id}` | ADMIN | Deletes a product |

```ts
interface ProductRequest {
  category_id: number
  product_name: string
  unit_price: number
  description?: string
}

interface ProductResponse {
  id: number
  product_name: string
  unit_price: number
  description: string
  active: boolean
  category_id: number
  category_name: string
  images: ProductImageResponse[]
}

interface ProductImageResponse {
  id: number
  image_url: string
  alt_text: string
  is_primary: boolean
  display_order: number
}
```

### Customers endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/customers` | Authenticated | Paginated; optional name search |
| GET | `/api/v1/customers/{id}` | Authenticated | Detail with `products` and `total` |
| GET | `/api/v1/customers/{id}/orders` | Authenticated | Paginated order history |
| POST | `/api/v1/customers` | ADMIN | Body `CustomerRequest`; 422 if email is already used |
| PUT | `/api/v1/customers/{id}` | ADMIN | Body `CustomerRequest` |
| DELETE | `/api/v1/customers/{id}` | ADMIN | Deletes a customer |

`CustomerResponse.products` contains one line per order. If the same product is ordered
twice, the response contains two entries with separate `order_id` values.

### Orders endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/orders` | Authenticated | Flat paginated list |
| GET | `/api/v1/orders/{id}` | Authenticated | Detail with customer and items |
| POST | `/api/v1/orders` | Authenticated | Checkout the current cart; no request body |
| PUT | `/api/v1/orders/{id}` | ADMIN | Body `OrderRequest` |
| PATCH | `/api/v1/orders/{id}/status` | ADMIN | Body `OrderStatusUpdateRequest` |
| DELETE | `/api/v1/orders/{id}` | ADMIN | Deletes an order |

The order total field is `total_amount`, never `total`.
The contract describes `customer` and `product` as non-null, but responses have sometimes
contained `null`. Handle missing associations without crashing and allow selecting missing
references during editing; this tolerance does not change the contractual model.

### Cart endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/cart` | Authenticated | Returns the current cart |
| POST | `/api/v1/cart/items` | Authenticated | Body `CartItemRequest`; returns the updated cart |
| PATCH | `/api/v1/cart/items/{itemId}` | Authenticated | Body `CartItemUpdateRequest`; returns the updated cart |
| DELETE | `/api/v1/cart/items/{itemId}` | Authenticated | Removes an item |
| DELETE | `/api/v1/cart` | Authenticated | Clears the cart |

### Additional request and response models

These models, together with the shared, category and product models above, mirror the
backend JSON. Optional `add` and `remove` arrays contain IDs; omit unchanged IDs and never
send an empty diff.

```ts
interface RegisterRequest {
  first_name: string; last_name: string; username: string; email: string
  password: string; confirm_password: string
}
interface ActivateAccountRequest { email: string; activation_code: string }
interface LoginRequest { email: string; password: string }
interface AuthResponse { access_token: string; token_type: string; refresh_token: string; expires_in: number }
interface ForgotPasswordRequest { email: string }
interface ResetPasswordRequest { new_password: string; confirm_password: string }
interface JwtClaims { sub: string; roles: string[]; permissions: string[]; exp: number; jti: string }

interface PermissionResponse { id: number; resource: string; action: string }
interface PermissionRequest { resource: string; action: string }
interface RoleResponse { id: number; role_name: string; permissions: PermissionResponse[] }
interface RoleRequest { role_name: string }
interface UserResponse {
  id: number; first_name: string; last_name: string; username: string; email: string
  enabled: boolean; account_locked: boolean; roles: RoleResponse[]
}
interface UpdateProfileRequest { username?: string; email?: string }
interface UpdateUserRolesRequest { add?: number[]; remove?: number[] }
interface UpdateRolePermissionsRequest { add?: number[]; remove?: number[] }

interface CustomerRequest { first_name: string; last_name: string; telephone: string; email: string; address: string }
interface OrderedProductResponse {
  order_id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; total: number
}
interface CustomerResponse extends CustomerRequest { id: number; products: OrderedProductResponse[]; total: number }

type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED'
interface OrderRequest { customer_id: number; product_id: number; quantity: number }
interface OrderStatusUpdateRequest { status: OrderStatus }
interface OrderCustomerResponse extends CustomerRequest { id: number }
interface OrderItemResponse {
  id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; subtotal: number
}
interface OrderResponse {
  id: number; order_number: string; status: OrderStatus
  customer: OrderCustomerResponse; product: ProductResponse
  quantity: number; total_amount: number; items: OrderItemResponse[]
}
interface CartItemRequest { product_id: number; quantity: number }
interface CartItemUpdateRequest { quantity: number }
interface CartItemResponse {
  id: number; product_id: number; product_name: string; unit_price: number
  quantity: number; subtotal: number
}
interface CartResponse { id: number; items: CartItemResponse[]; total: number }
```

The client must also tolerate nullable order `customer` and `product` associations observed
in responses, without treating that tolerance as a change to the contractual model.

---

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 App Router |
| UI | React 19 |
| Language | TypeScript strict mode |
| Styling | Tailwind CSS |
| Components | shadcn/ui and Radix UI |
| Server state | TanStack Query v5 |
| HTTP | Axios |
| Auth state | Zustand |
| Forms | React Hook Form |
| Validation | Zod |
| Testing | Vitest, React Testing Library and MSW |
| Package manager | npm |

Use Server Components only for non-interactive shells or server-side layout concerns.
List pages, dialogs, route guards and mutation screens are Client Components.

---

## Branching strategy

```text
feature/core-architecture
feature/auth
feature/rbac
feature/categories
feature/products
feature/customers
feature/orders
feature/dashboard
feature/docs
```

Each feature branch merges directly into `develop`. The only final pull request is
`develop -> master`.

Never commit directly to `develop` or `master`. Never create a branch outside the
planned order.

---

## Project structure

The project follows Next.js App Router conventions and separates routes from feature logic:

```text
nextjs-tutorial/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   └── not-found.tsx
│   ├── components/
│   │   ├── auth/
│   │   ├── layout/
│   │   └── ui/
│   ├── features/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── roles/
│   │   ├── permissions/
│   │   ├── categories/
│   │   ├── products/
│   │   ├── customers/
│   │   └── orders/
│   ├── providers/
│   ├── hooks/
│   ├── lib/
│   ├── stores/
│   └── types/
├── contracts/
├── public/
├── tests/
├── next.config.ts
├── package.json
└── README.md
```

Each feature owns its API, hooks, dialogs and UI:

```text
src/features/<name>/
  api/
  components/
  dialogs/
  hooks/
  types/
```

`src/app/` owns routes and layouts. `src/features/` owns domain behavior. `src/components/`
owns reusable application components. `src/lib/` owns infrastructure and pure helpers.

---

## Rendering and server/client components

### Rendering, SSR and hydration

**Rendering** turns components and data into a user interface. With client-side rendering,
the browser downloads and runs JavaScript to build the page. With **server-side rendering**
(SSR), the server produces HTML for the initial request and sends it to the browser. The
browser can display that HTML before the interactive JavaScript is ready.

**Hydration** is the process by which React attaches event handlers and makes the rendered
interface interactive. On later navigation, Next.js can update the page through the client
router instead of loading a full new document. SSR can improve how soon initial content
appears and make that content available to crawlers, but it introduces server work and
requires server-safe rendering.

SSR and **React Server Components** are related but different concepts. SSR produces HTML;
Server Components execute on the server and produce a React Server Component (RSC) payload.
On an initial load, Next.js uses that payload together with Client Components to produce
HTML. In the browser, React uses the payload to reconcile the component tree and hydrates
the interactive Client Components.

### Server Components and Client Components

In App Router, pages and layouts are Server Components by default. They can render
non-interactive UI and run server-side code without sending their implementation to the
browser. In this project they are used for non-interactive shells and layout concerns,
not for fetching the interactive feature lists.

Add `'use client'` at the top of a file to define a Client Component boundary. Client
Components support state, effects, event handlers and browser APIs. The boundary includes
its imported client module graph; server-rendered elements can also be passed as `children`
from a Server Component. Props crossing from server to client must be serializable.

**Client Component does not mean browser-only initial rendering.** Next.js can prerender
Client Components on the server for the first load. Avoid reading `window` or `localStorage`
during render; access browser storage after mounting. Server and initial client output must
match to avoid hydration errors. On subsequent client navigation, Client Components render
in the browser.

### Example: the product list in this project

1. A visitor opens `/products`. Next.js matches the product page and renders the applicable
   layout and initial UI. Interactive product listing belongs to a Client Component.
2. The browser receives the initial HTML and RSC payload, loads the client JavaScript and
   hydrates the interactive interface.
3. The product feature uses TanStack Query and its Axios service to request the public
   product list. The service unwraps the API response; the component displays loading,
   error, empty or data states.
4. Filtering updates the query parameters and query key. On a successful mutation, the
   relevant queries are invalidated so the displayed data can be refreshed.

The initial HTML may contain the shell or a loading state rather than product data: this
tutorial does not require server-side fetching of the list. TanStack Query's browser cache
is separate from Next.js server rendering and caching. Do not fetch the same list on both
server and client without an explicit hydration and cache strategy.

### Session and server safety

The access token is stored in browser `localStorage`; it is unavailable to Server Components
during an initial request. Restore the session in client code before issuing protected
requests or displaying protected content. UI guards do not authorize API requests; the
backend must validate the token and permissions.

Never expose server secrets through client props, the RSC payload or public environment
variables. If server-side fetching or caching of user-specific data is added later, design
request isolation and authorization explicitly rather than sharing a user cache globally.
For verification, inspect initial HTML and the browser network, test direct navigation and
reload, and check that tokens and protected data are not leaked in the initial response.

Further reading: [Next.js pages and layouts](https://nextjs.org/docs/app/getting-started/layouts-and-pages),
[Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
and [data fetching](https://nextjs.org/docs/app/getting-started/fetching-data).

---

## Working with the REST API

- One API prefix: `NEXT_PUBLIC_API_BASE_URL=/api/v1`
- Two Axios instances: `api` and `publicApi`
- `api` adds `Authorization: Bearer <token>`
- `publicApi` sends no auth header
- Feature services unwrap `ApiResponse<T>` and return `res.data.data`
- Components never call Axios directly
- Models preserve snake_case field names
- Pagination parameters are plain objects
- Empty filters are omitted before sending
- Fetch all required pages for option lists; do not assume `size=1000` contains every result
- `GET /orders` has no documented customer or product filters; any such UI filters apply
  only to the loaded page and must be labelled accordingly

After a successful mutation:

```ts
await queryClient.invalidateQueries({ queryKey: featureKeys.all })
```

---

## Authentication and RBAC

The JWT is stored in `localStorage` under one key. UI authorization uses decoded JWT
claims and is never used as a security boundary.

Reject invalid or expired claims and an empty `jti` before enabling protected queries.
Scope protected query keys, including current-user, administration, customer, order and cart
data, to the access token's `jti`. On logout, expiration, account replacement or a session
change in another tab, immediately hide protected content, cancel in-flight protected
queries and remove protected cached data before enabling the new session's queries. Pass
the query cancellation signal to the HTTP request. Guard late query and mutation callbacks
and 401 handling with the session that initiated them, so an old response cannot repopulate
the cache, display old data or clear a newer session. Cancellation cannot undo a mutation
already accepted by the server.

The profile is available to authenticated users through `GET /auth/me`; only ADMIN can edit
username or email through `PUT /users/{id}`. Hide the edit action for other users and keep
the backend as the authorization authority.

Zustand owns:

- `token`
- `claims`
- `roles`
- `permissions`
- `isAuthenticated`
- `isAdmin`
- `currentUser`
- `setToken`
- `clearToken`

Create reusable wrappers:

- `ProtectedRoute`
- `RoleRoute`
- `HasRole`
- `HasPermission`
- `useAuth`
- `useHasRole`
- `useHasPermission`

Roles and permissions come from JWT claims, not `/auth/me`.

---

## Error handling

| Status | Kind | UI behavior |
|---|---|---|
| 400 | `VALIDATION` | Map `fieldErrors` to fields and keep dialog open |
| 401 | `UNAUTHENTICATED` | Clear the initiating session and redirect if it is still current, except login 401 |
| 403 | `FORBIDDEN` | Toast notification |
| 404 | `NOT_FOUND` | Not-found detail state |
| 409 | `CONFLICT` | Inline message and Reload action |
| 422 | `BUSINESS_RULE` | Inline message and keep dialog or row |
| 5xx | `SERVER` | Retryable error state |
| 0 | `NETWORK` | Retryable error state |

Each list and detail screen has loading, error, empty and data states.

---

## Mockup and UI

The [ShopAdmin mockup](https://claude.ai/artifact/9xN3Xq5UykUbQjmF6Wdtp5) is the visual
source of truth. It defines:

- indigo theme
- dark sidebar
- toolbar
- Dashboard
- Categories
- Products
- Customers
- Orders
- Users
- Roles
- Permissions
- row kebab menus
- cards and badges
- loading and empty states

Use shadcn/ui components and English visible text.

Table row actions use `DropdownMenu` with a `MoreHorizontal` trigger.

---

## Forms and dialogs

Use shadcn `Dialog`, `Form`, `Input`, `Select`, React Hook Form and Zod.

Every dialog:

- resets in create mode
- pre-fills in edit mode
- disables submit while pending
- maps 400 field errors to fields
- keeps open on 422 or 409
- closes on success
- displays server totals after checkout

Validation rules include:

| Field | Rule |
|---|---|
| `email` | Required and valid |
| `category_name` | Required and not blank |
| `product_name` | Required and not blank |
| `category_id` | Required |
| `customer_id` | Required |
| `product_id` | Required |
| `unit_price` | Required and greater than zero |
| `quantity` | Positive integer |
| `telephone` | `^\+?[0-9()\-\s]{7,20}$` |
| `first_name` | Required and not blank |
| `last_name` | Required and not blank |
| `address` | Required and not blank |

---

## Testing strategy

Use Vitest, React Testing Library and MSW. Tests live next to source files.

Test the following for each feature:

- service params and unwrapped responses
- query loading and data states
- mutation cache invalidation
- list loading, error, empty and data states
- ADMIN action gating
- dialog validation
- backend 400, 409 and 422 behavior
- detail 404 behavior
- cart and checkout flow

Automated tests use MSW without requiring a real backend. Manual integration checks use a
configured backend and explicitly isolated test data, never shared or production records.

---

## feature/core-architecture

### Tasks

- [ ] Initialize Next.js App Router with TypeScript, Tailwind CSS and shadcn/ui
- [ ] Configure `dev`, `start`, `lint`, `test` and `build` scripts in `package.json`
- [ ] Configure the `@/*` path alias and API rewrite to `localhost:8080`
- [ ] Create `src/app/layout.tsx` with metadata and application providers
- [ ] Create `src/app/globals.css` with the indigo ShopAdmin theme
- [ ] Create `src/types/api.ts` with `ApiResponse`, `PageResponse`, `ProblemDetail` and `AppError`
- [ ] Create `src/lib/jwt.ts` to decode JWT claims without signature verification
- [ ] Create `src/lib/errorMapper.ts` for 400, 401, 403, 404, 409, 422, 5xx and network errors
- [ ] Create `src/lib/axios.ts` with authenticated `api` and public `publicApi` instances
- [ ] Add the Bearer token request interceptor to `api`
- [ ] Add the AppError response interceptor to both Axios instances
- [ ] Create `src/lib/queryClient.ts` and `src/providers/AppProviders.tsx`
- [ ] Create `src/stores/auth.store.ts` with Zustand
- [ ] Implement `setToken`, `clearToken`, `isAuthenticated`, `isAdmin`, `roles` and `permissions`
- [ ] Create `src/hooks/useAuth.ts`
- [ ] Create `src/hooks/useHasRole.ts`
- [ ] Create `src/hooks/useHasPermission.ts`
- [ ] Create `src/hooks/usePagination.ts`
- [ ] Create `src/components/auth/ProtectedRoute.tsx`
- [ ] Create `src/components/auth/RoleRoute.tsx`
- [ ] Create `src/components/auth/HasRole.tsx`
- [ ] Create `src/components/auth/HasPermission.tsx`
- [ ] Create `src/components/layout/Shell.tsx`
- [ ] Create `src/components/layout/NotFound.tsx`
- [ ] Create `src/components/ui/PageHeader.tsx`
- [ ] Create `src/components/ui/LoadingSpinner.tsx`
- [ ] Create `src/components/ui/ErrorBanner.tsx`
- [ ] Create `src/components/ui/EmptyState.tsx`
- [ ] Create `src/components/ui/ConfirmDialog.tsx`
- [ ] Create `(auth)` and `(dashboard)` route groups
- [ ] Create route loading, error and not-found UI
- [ ] Tests: JWT, error mapping, Axios instances, auth store and guards; verify cache isolation and stale 401 handling across session changes

---

## feature/auth

### Tasks

- [ ] Create `src/features/auth/types/index.ts`
- [ ] Create `src/features/auth/api/auth.service.ts`
- [ ] Implement login, register, activate, forgot-password and reset-password calls
- [ ] Implement logout and current-user calls
- [ ] Create `src/features/auth/api/useAuthMutations.ts`
- [ ] Create `src/app/(auth)/login/page.tsx`
- [ ] Create `src/app/(auth)/register/page.tsx`
- [ ] Create `src/app/(auth)/activate-account/page.tsx`
- [ ] Create `src/app/(auth)/forgot-password/page.tsx`
- [ ] Create `src/app/(auth)/reset-password/page.tsx`
- [ ] Create `src/app/(dashboard)/profile/page.tsx`
- [ ] Create login form with React Hook Form and Zod
- [ ] Show login 401 errors inline without clearing the session
- [ ] Redirect successful login to the return URL or Dashboard
- [ ] Create register form and navigate to activation after success
- [ ] Map activation 400 and 422 errors inline
- [ ] Create neutral forgot-password confirmation behavior
- [ ] Read reset token from the query string
- [ ] Create profile view for authenticated users and an ADMIN-only username/email edit dialog
- [ ] Start a bounded backend logout request and clear the local session immediately, even if it fails
- [ ] Tests: login, register, activation, password reset, ADMIN-only profile editing, session restore and late query/mutation responses after session replacement

---

## feature/rbac

### Tasks

- [ ] Create `src/features/users/types/index.ts`
- [ ] Create `src/features/users/api/users.service.ts`
- [ ] Create `src/features/users/api/useUsers.ts`
- [ ] Create `src/features/users/api/useUserMutations.ts`
- [ ] Create `src/app/(dashboard)/users/page.tsx`
- [ ] Create `src/features/users/pages/UsersPage.tsx`
- [ ] Create `src/features/users/dialogs/EditUserDialog.tsx`
- [ ] Create `src/features/users/dialogs/ManageRolesDialog.tsx`
- [ ] Disable lock and delete actions on the current account
- [ ] Implement lock, unlock and delete mutations
- [ ] Implement the role add/remove diff in one PATCH request
- [ ] Create role types, service, hooks and page
- [ ] Create role form and manage-permissions dialogs
- [ ] Create permission types, service, hooks, page and form dialog
- [ ] Protect administration routes with `RoleRoute role="ADMIN"`
- [ ] Show 422 role and permission deletion errors inline
- [ ] Tests: own-account protection, role diff, permission diff and 422 states

---

## feature/categories

### Tasks

- [ ] Create `src/features/categories/types/index.ts`
- [ ] Create `src/features/categories/api/categories.service.ts`
- [ ] Use `publicApi` for list and detail reads
- [ ] Create `src/features/categories/api/useCategories.ts`
- [ ] Create `src/features/categories/api/useCategoryMutations.ts`
- [ ] Use `api` for create, update and delete mutations
- [ ] Create `src/features/categories/dialogs/CategoryFormDialog.tsx`
- [ ] Create `src/app/(dashboard)/categories/page.tsx`
- [ ] Create `src/features/categories/pages/CategoriesPage.tsx`
- [ ] Create `src/app/(dashboard)/categories/[id]/page.tsx`
- [ ] Create `src/features/categories/pages/CategoryDetailPage.tsx`
- [ ] Implement paginated table and kebab actions
- [ ] Show 422 delete errors in a toast and keep the row visible
- [ ] Expose categories to the product dialog
- [ ] Tests: list states, detail, validation and delete rejection

---

## feature/products

### Tasks

- [ ] Create `src/features/products/types/index.ts`
- [ ] Create `src/features/products/api/products.service.ts`
- [ ] Use `publicApi` for product list and detail reads
- [ ] Create `src/features/products/api/useProducts.ts`
- [ ] Create `src/features/products/api/useProductMutations.ts`
- [ ] Create `src/features/products/dialogs/ProductFormDialog.tsx`
- [ ] Create `src/app/(dashboard)/products/page.tsx`
- [ ] Create `src/features/products/pages/ProductsPage.tsx`
- [ ] Create `src/app/(dashboard)/products/[id]/page.tsx`
- [ ] Create `src/features/products/pages/ProductDetailPage.tsx`
- [ ] Implement category, name, minimum-price and maximum-price filters
- [ ] Omit empty filters before sending Axios params
- [ ] Load all category options across pages and display loading failures
- [ ] Display `unit_price` with `formatMoney`
- [ ] Handle 409 update conflicts with Reload
- [ ] Display product status, images and primary image
- [ ] Tests: filters, omitted params, validation and 409 handling

---

## feature/customers

### Tasks

- [ ] Create `src/features/customers/types/index.ts`
- [ ] Create `src/features/customers/api/customers.service.ts`
- [ ] Use `api` for every customer endpoint
- [ ] Create `src/features/customers/api/useCustomers.ts`
- [ ] Create `src/features/customers/api/useCustomerMutations.ts`
- [ ] Create `src/features/customers/dialogs/CustomerFormDialog.tsx`
- [ ] Create `src/app/(dashboard)/customers/page.tsx`
- [ ] Create `src/features/customers/pages/CustomersPage.tsx`
- [ ] Create `src/app/(dashboard)/customers/[id]/page.tsx`
- [ ] Create `src/features/customers/pages/CustomerDetailPage.tsx`
- [ ] Implement paginated name search
- [ ] Render customer information and server `total`
- [ ] Render products as one row per order keyed by `order_id`
- [ ] Load paginated order history with `GET /customers/{id}/orders`
- [ ] Validate telephone with `^\+?[0-9()\-\s]{7,20}$`
- [ ] Keep the dialog open on duplicate-email 422
- [ ] Tests: list, detail, order history, telephone and 422

---

## feature/orders

### Tasks

- [ ] Create `src/features/orders/types/index.ts`
- [ ] Create `src/features/orders/api/cart.service.ts`
- [ ] Create `src/features/orders/api/orders.service.ts`
- [ ] Use `api` for every cart and order endpoint
- [ ] Create `src/features/orders/api/useCart.ts`
- [ ] Create `src/features/orders/api/useOrders.ts`
- [ ] Create `src/features/orders/api/useOrderMutations.ts`
- [ ] Create `src/features/orders/dialogs/OrderFormDialog.tsx`
- [ ] Create `src/app/(dashboard)/orders/page.tsx`
- [ ] Create `src/features/orders/pages/OrdersPage.tsx`
- [ ] Create `src/app/(dashboard)/orders/[id]/page.tsx`
- [ ] Create `src/features/orders/pages/OrderDetailPage.tsx`
- [ ] Implement flat paginated order list
- [ ] Implement customer and product filters limited to the loaded page; label their scope
- [ ] Implement cart add/remove in create mode
- [ ] Checkout with `POST /orders` and no request body
- [ ] Label cart `total` clearly as an estimate
- [ ] Display server `total_amount` after checkout
- [ ] Implement direct PUT edit mode without cart
- [ ] Implement status updates for PENDING, CONFIRMED and CANCELLED
- [ ] Load all customer and product options across pages and display loading failures
- [ ] Validate quantity as a positive integer
- [ ] Tests: cart, checkout, edit, status, filters and server totals

---

## feature/dashboard

The dashboard uses the existing domain services and queries. It must not present generated
or hard-coded example numbers as real data.

### Tasks

- [ ] Create an authenticated dashboard page with a mockup-aligned layout.
- [ ] Show category, product and customer counts using paginated `totalElements`.
- [ ] Show an order table with server-provided statuses and `total_amount`.
- [ ] Call orders recent only if the API supports a verified descending order sort; otherwise
      identify them as orders without claiming recency.
- [ ] Do not invent a global order value or treat the sum of one page as a global total.
- [ ] Provide loading, empty and retryable error states for each data source.
- [ ] Test access, counts, order display and data-source errors using isolated test data.

---

## feature/docs

Create one commit for French documentation and one commit for English documentation:

```text
docs(fr): add French Next.js tutorial guide
docs(en): add English Next.js tutorial guide
```

Documentation must cover setup, architecture, conventions, all feature branches,
testing, Docker, CI and deployment.

---

## Order of work

1. `feature/core-architecture`
2. `feature/auth`
3. `feature/rbac`
4. `feature/categories`
5. `feature/products`
6. `feature/customers`
7. `feature/orders`
8. `feature/dashboard`
9. `feature/docs`
10. `develop -> master`

---

## Concepts covered

- **Next.js:** App Router, file-based and dynamic routes, route groups, nested layouts,
  client navigation, route loading/error/not-found UI and API rewrites.
- **Rendering:** SSR, React Server Components, the RSC payload, Client Components,
  `'use client'`, hydration and the server/client boundary.
- **REST:** Axios public and authenticated clients, response envelopes, pagination,
  query parameters and error mapping.
- **Authentication and RBAC:** JWT claims, browser session storage, Zustand, protected
  routes, role/permission checks and server-side authorization.
- **Server state:** TanStack Query queries, mutations, query keys and cache invalidation;
  interactive feature data is fetched on the client in this tutorial.
- **Forms:** React Hook Form, Zod, field errors and conflict handling.
- **Testing:** Vitest, React Testing Library and MSW for services, hooks and components.

---

## Git workflow

Commit format:

```text
<type>(<scope>): <short summary>
```

Rules:

- one file per commit
- body of 2 or 3 paragraphs
- no Conventional Commit prefix on merge commits
- no merge commit body
- no em dashes
- no AI attribution
- never commit directly to `develop` or `master`
- merge feature branches with exact merge titles

Merge title examples:

```text
Merge 'develop' into feature/<name>
Merge 'feature/<name>' into develop
```

Before merging a branch:

```powershell
npm run lint
npm test
npm run build
```

---

## Troubleshooting

| Symptom | Check |
|---|---|
| API requests fail | Confirm the backend is running, the `/api/v1` rewrite points to it and the endpoint is reachable. |
| Login redirects or protected data is missing | Check the token, its expiry and session restoration; do not log the token itself. |
| Hydration warning or `window is not defined` | Move browser-only storage or DOM access out of server rendering and ensure initial markup matches. |
| A selector omits entries | Verify that every page is loaded and that errors are visible rather than treated as empty results. |
| Changes do not appear after a save | Check the mutation result and invalidation of the relevant TanStack Query key. |
