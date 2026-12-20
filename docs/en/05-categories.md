# Categories

Categories provides the paginated list, detail with filled-in products, and administrator
CRUD operations.

Reads use `publicApi`. Mutations use `api`.

A 404 category lookup shows a dedicated not-found empty state instead of a generic error.
A 422 delete rejection (category still has products) is shown inline and the row stays
visible.
