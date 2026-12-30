# Project memory

## Product intent & audience

- Full-stack online thrift store; each item is one-of-a-kind (single piece per item).
- Customers: browse list (photo, price in PKR, size, condition, category), search + filters, product page, cart, checkout (name, phone, address) with Cash on Delivery.
- Ordering marks an item "Sold"; server rejects second orders; sold items removed from carts with a notice; "Add to cart" becomes disabled "Sold out".
- Admin: password login to add/edit/delete items, view orders with customer details, and mark a sold item "Available" again (for cancelled orders) — releasing an item also removes its order from the list.
- Sample data only (6 items); no real payment integration.

## Brand personality & voice

- Warm, friendly thrift-shop feel; simple, beginner-oriented tone in UI copy.

## Visual design & UX direction

- Mobile-friendly responsive layout; product cards for the list view; larger photo on product detail pages.
- Simple shared CSS across pages; clean, uncluttered cart and checkout flow; order confirmation shows an order number.
- Admin row actions grouped (Mark as Available / Edit / Delete); destructive or state-changing admin actions ask for confirmation.
- Multi-item cart edge case handled: checkout removes only ordered items, not the whole cart.

## Decisions, constraints & rationale

- Stack fixed by user: HTML, CSS, plain JavaScript, Node.js + Express; SQLite via Node's built-in `node:sqlite` module (replaced the npm native SQLite package after its compiled bindings vanished on environment refresh). Not Supabase/Bolt defaults.
- Simple code with short comments — user is a beginner.
- `npm run dev` starts the server (alongside `start`); listens on `process.env.PORT` or 3000, serves the shop at `/`.
- Server reads `.env` itself; `.env` is gitignored.
- Security: admin password stored only as a scrypt hash in `.env`; login issues expiring session tokens (password never stored in browser); 5 failed logins per IP → 15-minute lockout (expired locks cleaned up); every admin API route enforces auth server-side via middleware, including the un-sell/release route. Public shop routes unaffected.
- Express 5 lessons: auth checks must be proper middleware calling `next()` (boolean-returning functions hang requests); `req.ip` verified for lockout tracking.
- Idempotency pattern: releasing an item that isn't sold returns a clear "already available" message rather than erroring.
- Startup logs one harmless "experimental feature" warning from `node:sqlite` — expected.
- Smoke-tested: shop/cart/product/admin pages, sold-state enforcement + release flow, admin login rejection/lockout, item CRUD, PORT env var, fresh-database seeding of 6 items; DB reset after tests so shop starts clean.

## Open questions & assumptions

- Admin password should be changed; user may request a change anytime.
- No image uploads yet — items use photo links; may need upload support later.
- No order status model (only implicit delete on release); delivered/cancelled statuses may be needed later.
- Currency hardcoded to PKR; no shipping fees or delivery zones modeled.