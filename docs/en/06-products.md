# Products

Products provides category/name/price filters, paginated data, detail, images and
administrator CRUD operations.

Empty filters are omitted from the request. Prices use `formatMoney`. A 409 concurrent
update keeps the dialog open and offers a Reload action instead of overwriting silently.
