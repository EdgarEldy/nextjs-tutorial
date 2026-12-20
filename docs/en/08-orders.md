# Orders

Orders provides flat paginated results, page-scoped customer and product filters, detail,
cart, checkout and status updates.

Create adds cart items before checkout with `POST /orders` and no request body. The cart
total is labelled as an estimate. The saved order total always comes from the server
`total_amount`, never the cart's own total.
