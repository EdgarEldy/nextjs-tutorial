# Customers

Customers provides paginated name search, detail, order-line history and administrator
CRUD operations.

Every customer endpoint uses `api`. The form validates name, telephone (international
format), email and address; a duplicate-email 422 keeps the dialog open.
