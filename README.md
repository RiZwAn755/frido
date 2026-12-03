# ReturnDesk

A returns desk for a small online store. An agent raises a return request against an order, reviews it, approves or rejects it, records how it is resolved (refund, replacement or store credit), leaves notes along the way and closes it out.

**Live app:** https://frido-chi.vercel.app

**Time spent:** roughly 6–7 hours.

## Tech stack

- Next.js 16 (App Router) with React 19, plain JavaScript
- Next.js route handlers for the API (Node.js runtime)
- PostgreSQL on Neon, accessed through Prisma 6
- zod for request validation
- Tailwind CSS 4
- Deployed on Vercel

## Running it locally

You need Node.js 20.9 or newer, pnpm (`npm i -g pnpm`) and a PostgreSQL database. I used a free Neon database.

```bash
git clone https://github.com/RiZwAn755/frido.git
cd frido
pnpm install          # also runs `prisma generate`
cp .env.example .env  # then fill in the two connection strings
pnpm db:migrate       # builds the schema from an empty database
pnpm db:seed          # loads the sample data
pnpm dev              # http://localhost:3000
```

### Environment variables

| Variable | Used for |
|---|---|
| `DATABASE_URL` | Connection the app uses at runtime. On Neon this is the pooled string (host contains `-pooler`). |
| `DIRECT_URL` | Direct, non-pooled connection used by `prisma migrate`. If your Postgres has no pooler, use the same URL for both. |

Neon's free tier suspends the database when idle, so the first request after a break can be slow. Adding `&connect_timeout=15` to both URLs gives it time to wake up.

### Database setup and seed

- `pnpm db:migrate` runs `prisma migrate deploy`, which applies the SQL in `prisma/migrations/`. That creates the tables, enums, indexes, the reference sequence and the CHECK constraints.
- `pnpm db:seed` runs `prisma/seed.mjs`. It **truncates both tables** and resets the reference sequence, then inserts 35 requests covering every status and every reason, with notes on most of them. It also adds one removed request (`RD-00036`) so the soft delete can be checked in the database. It can be run any number of times and gives the same result each time. Don't run it against a database whose data you want to keep.

## Project structure

```
prisma/
  schema.prisma              tables, enums, relations
  migrations/                SQL that builds the database from empty
  seed.mjs                   sample data
src/
  lib/
    rules.js                 the business rules as plain functions (shared by server and UI)
    requests.js              all database work and rule enforcement
    validation.js            zod schemas for every request body / query string
    errors.js                ApiError, error response format, Prisma error mapping
    db.js                    Prisma client
    labels.js, format.js     display labels, date and money formatting
    api.js, useApi.js        browser-side fetch helper and data hook
  app/
    api/requests/...         route handlers (thin: parse, call requests.js, respond)
    api/[...path]/           JSON 404 for unknown API routes
    page.js                  request list
    requests/new/            raise a request
    requests/[reference]/    request detail, and /edit
  components/                list, detail, action panel, notes, form, status badge
```

## API

All endpoints are under `/api` and talk JSON. Requests are addressed by their reference (`RD-00042`), not the internal id.

| Method | Path | What it does | Success |
|---|---|---|---|
| GET | `/api/requests` | List with `q`, `status`, `reason`, `sort`, `order`, `page`, `pageSize` | 200 |
| POST | `/api/requests` | Raise a request | 201 + `Location` header |
| GET | `/api/requests/:reference` | One request with all its notes, oldest first | 200 |
| PATCH | `/api/requests/:reference` | Correct customer / item details (partial update) | 200 |
| DELETE | `/api/requests/:reference` | Take a request off the desk (soft delete) | 204 |
| POST | `/api/requests/:reference/transitions` | Move to another status: `{ "to", "resolution"?, "refundAmount"? }` | 200 |
| POST | `/api/requests/:reference/notes` | Add a note: `{ "body" }` | 201 |

List query parameters: `q` searches reference, customer name, customer email and order number (case-insensitive, substring). `sort` is one of `createdAt` (default), `updatedAt`, `customerName`, `status`. `order` is `asc` or `desc` (default). `pageSize` defaults to 10, max 50.

### Response shapes

```json
{ "data": { ... } }
{ "data": [ ... ], "pagination": { "page": 1, "pageSize": 10, "total": 35, "totalPages": 4 } }
{ "error": { "code": "INVALID_TRANSITION", "message": "Cannot move a request from Open to Completed", "details": { "from": "OPEN", "to": "COMPLETED", "allowed": ["IN_REVIEW"] } } }
```

`code` is meant for code to branch on, `message` is meant for a person, and `details` carries extra data when there is any (for validation errors it is a list of `{ field, message }`, which the form uses to show errors under each input).

### Status codes

| Status | When | Codes |
|---|---|---|
| 400 | Body is not valid JSON | `INVALID_JSON` |
| 404 | Request doesn't exist or has been removed; unknown API route | `NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | The request is valid but the current state of the resource forbids it | `INVALID_TRANSITION`, `DUPLICATE_LIVE_REQUEST`, `REQUEST_LOCKED`, `CANNOT_REMOVE`, `STALE_REQUEST` |
| 422 | Fields are missing or invalid, or an approval has a bad resolution | `VALIDATION_FAILED`, `INVALID_RESOLUTION` |
| 503 | Database can't be reached | `DATABASE_UNAVAILABLE` |
| 500 | Anything unexpected | `INTERNAL_ERROR` |

## How the business rules are enforced

Every rule is checked on the server in `src/lib/requests.js`, using the functions in `src/lib/rules.js`. Where it makes sense the database enforces it as well, so a bug in the API or two requests racing each other still can't produce bad data.

1. **Status flow.** `rules.js` holds the transition map (`OPEN → IN_REVIEW → APPROVED → COMPLETED`, `IN_REVIEW → REJECTED`). Anything else returns 409 `INVALID_TRANSITION`, with the allowed next statuses in `details`. Status can only change through `/transitions`; the PATCH schema is strict and rejects a `status` field.
2. **Approval needs a resolution.** Approving without a resolution, a refund without an amount above zero, or a non-refund with an amount returns 422 `INVALID_RESOLUTION`. A CHECK constraint enforces the same pairing in the database (`refund_amount` only with `REFUND`, `resolution` only on approved/completed requests). Money is `DECIMAL(10,2)`.
3. **One live request per item.** Before inserting, the API looks for an existing request with the same order number and SKU that isn't rejected, completed or removed, and returns 409 with that request's reference. A partial unique index on `(order_number, item_sku) WHERE status NOT IN ('REJECTED','COMPLETED') AND deleted_at IS NULL` backs this up, which also covers two agents submitting at the same moment and edits that would create a duplicate. Order numbers and SKUs are stored upper-cased so `ord-1` and `ORD-1` count as the same.
4. **Locked once decided.** PATCH on an approved, rejected or completed request returns 409 `REQUEST_LOCKED`. Notes are still accepted.
5. **Removal.** DELETE sets `deleted_at` instead of deleting the row. Every read filters on `deleted_at IS NULL`, so a removed request disappears from the list and returns 404, but the row and its notes stay. Only open and rejected requests can be removed; anything else is 409 `CANNOT_REMOVE`.

Status changes, edits and removals use a conditional update (`WHERE id = ? AND status = <status we just read>`). If someone else changed the request in between, nothing is updated and the API returns 409 `STALE_REQUEST` instead of overwriting their change.

## Design decisions

- **Rules in one place.** `rules.js` is plain functions with no database or framework code. The server uses them to enforce the rules and the UI uses the same functions to decide which buttons to show and to pre-check the approve form, so the logic isn't written twice. The server still checks everything; hiding a button is not treated as enforcement.
- **Thin route handlers.** Each handler only parses input with zod, calls one function in `requests.js` and returns the result. Errors are thrown as `ApiError` and turned into the JSON shape in one place (`withErrors`), so every endpoint fails the same way.
- **A separate transitions endpoint.** Changing status is an action with its own rules and payload, and it is still allowed after the details are locked (approved → completed). Keeping it out of PATCH means PATCH only ever touches details and there is exactly one path that changes status.
- **Constraints in the database too.** Enums for status, reason and resolution; CHECK constraints for quantity and the resolution/refund pairing; the partial unique index for rule 3; a foreign key from notes to requests with `ON DELETE RESTRICT`. Prisma's schema language can't express a sequence, a partial index or CHECK constraints, so they were added by hand to the first migration.
- **Human-readable reference from a Postgres sequence.** `RD-` plus a zero-padded `nextval`, set as the column default. The database hands out the numbers, so two concurrent inserts can't get the same one, and there is a unique constraint as well.
- **Searching, filtering, sorting and paging happen in SQL.** Prisma turns the filters into `WHERE ... ILIKE ...`, `ORDER BY <column>, id` and `LIMIT/OFFSET`, and the total comes from a `COUNT` in the same transaction. The sort column is picked from a whitelist, and `id` is always the second sort key so rows don't jump between pages when values tie.
- **Filters live in the URL** (`/?status=OPEN&q=kabir&page=2`), so the back button from a request returns to the same list and a filtered view can be shared as a link. Search waits 350 ms after the last keystroke before it updates the URL.
- **Database outages are reported as 503, not 500.** The UI retries a failed GET once after a second (Neon wakes up in that time); writes are never retried automatically so they can't be applied twice.

Some options I considered and didn't pick:

- A separate Express server. Route handlers already run on Node and keep everything in one deploy.
- `prisma db push` instead of migrations. It can't carry the hand-written constraints and gives no way to rebuild the database from empty.
- Putting `status` in PATCH. See above.
- Hard delete with an archive table. Soft delete is simpler and keeps the notes attached.

## Assumptions

Where the brief left room, I decided the following:

- Rule 3 is keyed on **order number + SKU**. An order belongs to one customer, so the customer isn't part of the key.
- A **removed** request no longer counts as live, so a new request for that item is allowed.
- **Rejected can only be reached from In Review**, following the diagram in the brief. An open request has to be reviewed before it can be rejected.
- The resolution is chosen when approving, carried over to Completed and can't be changed afterwards. Sending a resolution with any other transition is refused.
- Email is required, phone is optional. Quantity is 1–1000.
- Amounts are in INR. The refund amount isn't checked against the item price because there is no product or order catalogue; order number, SKU and item name are free text.
- There is no login. Everyone using the app is an agent, so notes don't have an author.
- If an insert fails after the sequence was advanced, that number is skipped, so references can have gaps.
- "Search by customer" covers name and email.

## What's not done / what I'd do next

- **No automated tests.** I tested the API by hand with curl against every rule (illegal transitions, duplicates, locked edits, removal, validation errors). Next step would be unit tests for `rules.js` and integration tests for the API against a test database.
- No status history. Status changes aren't recorded as events, so there is no "who moved this and when". I'd add a `request_events` table written in the same transaction as the update.
- No login or note authors.
- Search is `ILIKE '%term%'`, which can't use a normal index. Fine at this size; for a large table I'd add a `pg_trgm` index, and switch from offset to keyset pagination.
- 405 responses (for example `DELETE` on `/notes`) come from Next.js with an empty body instead of the JSON error shape.
- Prisma prints a deprecation warning for the `prisma.seed` setting in `package.json`; it goes away with Prisma 7's config file.
- There is a second migration (`..._seed`) that only re-sets the `reference` column default to the same value. Prisma generated it when comparing the hand-written default; it changes nothing.
