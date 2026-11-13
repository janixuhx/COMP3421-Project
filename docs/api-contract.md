# CampusBookHub — API Contract v0

**Owner:** Zhang Shuyuan (backend) · **Consumer:** WANG Yanzhen (frontend)
**Base URL (dev):** `http://localhost:3000/api` · **Format:** JSON, `Content-Type: application/json` (except image upload, which is `multipart/form-data`).

This file is the single source of truth between the two halves of the project. If the
frontend needs a field that is not here, we add it here first, then both sides change.

---

## 1. Conventions

### Response envelope

Every response — success or failure — uses the same shape, so the frontend never has to
guess:

```json
// success
{ "ok": true,  "data": { ... } }

// failure
{ "ok": false, "error": { "code": "VALIDATION_FAILED", "message": "price must be a number >= 0", "details": [ ... ] } }
```

`details` is optional and only present for field-level validation errors; it is an array of
`{ "field": "price", "message": "must be >= 0" }`.

### Status codes

| Code | When |
|---|---|
| `200` | OK |
| `201` | Created (register, create listing/order/wanted) |
| `400` | Malformed body, failed validation |
| `401` | Missing / invalid / expired token |
| `403` | Authenticated but not allowed (e.g. editing someone else's listing) |
| `404` | Resource not found |
| `409` | Conflict (state transition not allowed, duplicate student ID, item already sold) |
| `413` | Uploaded image too large |
| `500` | Unexpected server error (never leaks a stack trace to the client) |

### Error codes

| `code` | Meaning |
|---|---|
| `VALIDATION_FAILED` | One or more fields invalid; see `details` |
| `UNAUTHENTICATED` | No or bad token |
| `FORBIDDEN` | Token valid, action not allowed |
| `NOT_FOUND` | No such record |
| `DUPLICATE_ACCOUNT` | Student ID or email already registered |
| `INVALID_CREDENTIALS` | Wrong student ID / password |
| `INVALID_TRANSITION` | Order state change not allowed from the current state |
| `ALREADY_SOLD` | Listing already has an active or completed order |
| `FILE_TOO_LARGE` | Image over the 5 MB limit |
| `INTERNAL_ERROR` | Anything unexpected |

### Authentication

`POST /api/auth/login` returns a JWT. The frontend sends it on every protected request:

```
Authorization: Bearer <token>
```

Token payload: `{ sub: <user id>, student_id, role, iat, exp }`, lifetime 7 days, signed with
`JWT_SECRET` from `.env`. Protected routes re-read the user from the database, so a deleted
account cannot keep acting with an old token.

### Money

All prices are JSON numbers (HKD), two decimals, `>= 0`. No currency field: the app is
PolyU-only and everything is in HKD.

### Time

All timestamps are ISO-8601 UTC strings, e.g. `2026-11-20T09:30:00Z`. The frontend formats
them for display.

---

## 2. Auth — `/api/auth`

| Method | Path | Auth | Input | Output |
|---|---|---|---|---|
| POST | `/register` | — | `{ student_id, name, email, password }` | `201 { token, user }` |
| POST | `/login` | — | `{ student_id, password }` | `200 { token, user }` |
| GET | `/me` | ✅ | — | `200 { user }` |

`user` object (returned everywhere):

```json
{ "id": 3, "student_id": "24099052", "name": "Zhang Shuyuan",
  "email": "24099052@connect.polyu.hk", "role": "student", "created_at": "..." }
```

Rules enforced server-side:
- `student_id` matches `^\d{8}$` and is unique (409 `DUPLICATE_ACCOUNT` otherwise).
- `email` matches a basic address pattern and is unique.
- `password` is 8–64 characters. Hashed with bcrypt (cost 10) before storage; the hash is never returned.
- Register and login return the **same** `INVALID_CREDENTIALS` message on bad login, so the API does not reveal which student IDs exist.

---

## 3. Listings — `/api/listings`

| Method | Path | Auth | Body / query | Output |
|---|---|---|---|---|
| GET | `/` | — | filters (below) | `200 { items, page, page_size, total }` |
| GET | `/:id` | — | — | `200 { listing }` |
| POST | `/` | ✅ | multipart: `image` + fields | `201 { listing }` |
| PATCH | `/:id` | ✅ owner | fields to change | `200 { listing }` |
| DELETE | `/:id` | ✅ owner | — | `200 { ok }` (soft delete: `status='removed'`) |
| GET | `/mine` | ✅ | — | `200 { items }` — everything the caller is selling |

### Filters for `GET /api/listings`

All optional and combine with AND:

| Query | Type | Notes |
|---|---|---|
| `q` | string | keyword over `title` and `description` (LIKE, case-insensitive) |
| `type` | `textbook` \| `notes` | |
| `course_code` | string | case-insensitive exact match, e.g. `comp3421` finds `COMP3421` |
| `department` | string | case-insensitive exact match |
| `major` | string | partial match |
| `condition` | `brand_new` \| `like_new` \| `used` | textbooks only |
| `format` | `handwritten` \| `printed` \| `digital` | notes only |
| `min_price` / `max_price` | number | inclusive |
| `status` | `available` (default) \| `sold` \| `all` | |
| `sort` | `newest` (default) \| `price_asc` \| `price_desc` | |
| `page`, `page_size` | int | default 1 / 12, max 50 |

### Listing object

```json
{ "id": 7, "seller_id": 2, "seller_name": "WANG Yanzhen",
  "type": "textbook", "title": "Linear Algebra Done Right (4th ed)",
  "course_code": "AMA2111", "department": "AMA", "major": "Data Science",
  "condition": "like_new", "format": null,
  "price": 180, "description": "No highlights except ch.3.",
  "image_path": "/uploads/7a9f3c.jpg",
  "status": "available",
  "created_at": "2026-11-20T09:30:00Z", "updated_at": "2026-11-20T09:30:00Z" }
```

### Validation on create / update

| Field | Rule |
|---|---|
| `type` | required, `textbook` or `notes` |
| `title` | required, trimmed, 2–120 chars |
| `course_code` | required, `^[A-Z]{2,5}\d{3,4}[A-Z]?$` after upper-casing (e.g. `COMP3421`, `AMA2111`) |
| `department` | required, 2–8 letters |
| `price` | required, number, `0 <= price <= 10000` |
| `condition` | required when `type = textbook`; must be `null`/absent when `type = notes` |
| `format` | required when `type = notes`; must be `null`/absent when `type = textbook` |
| `description` | optional, max 1000 chars |
| `image` | optional, `image/jpeg` \| `image/png` \| `image/webp`, ≤ 5 MB; MIME sniffed from the bytes, not trusted from the filename |

PATCH may update `title`, `price`, `description`, `condition`/`format`, and `status`
(`available` ↔ `sold` only, and `sold` only via the order flow unless the seller marks it
manually). Ownership: a request whose token belongs to another user gets `403 FORBIDDEN`.

---

## 4. Search helper — `GET /api/meta/courses`

Returns the course codes and departments that currently have listings, so the browse page
can build its dropdowns from real data instead of a hard-coded list.

```json
{ "ok": true, "data": { "courses": ["AMA2111","COMP3421","EEE2001"],
                        "departments": ["AMA","COMP","EEE"] } }
```

---

## 5. Orders — `/api/orders`

State machine (server-validated; the frontend must not be trusted to send the right order):

```
pending_payment --pay--> pending_meetup --confirm--> completed
       |                       |
       +--------cancel---------+--> cancelled
```

| Method | Path | Auth | Body | Output |
|---|---|---|---|---|
| POST | `/` | ✅ buyer | `{ listing_id, meetup_location?, meetup_time? }` | `201 { order }` |
| GET | `/` | ✅ | `?role=buyer\|seller` (default `buyer`) | `200 { items }` |
| GET | `/:id` | ✅ party | — | `200 { order }` |
| PATCH | `/:id` | ✅ party | `{ action, meetup_location?, meetup_time?, cancel_reason? }` | `200 { order }` |

Allowed `action` values and who may send them:

| `action` | From → To | Who |
|---|---|---|
| `pay` | `pending_payment` → `pending_meetup` | buyer |
| `confirm` | `pending_meetup` → `completed` | either party (the hand-over is mutual) |
| `cancel` | `pending_payment` or `pending_meetup` → `cancelled` | either party |

Every other combination returns `409 INVALID_TRANSITION` and leaves the row untouched.
On `pay`, the listing becomes `reserved`; on `completed`, `sold`; on `cancel`, back to
`available`. Re-using a listing that already has an active order returns `409 ALREADY_SOLD`.
A buyer may not order their own listing (`403`).

`order` object carries a snapshot `price` taken from the listing at creation time, plus
`listing_title` and `buyer_name` / `seller_name` for the orders page.

---

## 6. Wanted requests — `/api/wanted`

| Method | Path | Auth | Body / query | Output |
|---|---|---|---|---|
| GET | `/` | — | `?q=&type=&course_code=&department=&status=open` | `200 { items }` |
| GET | `/:id` | — | — | `200 { wanted }` |
| POST | `/` | ✅ | `{ type, title, course_code, department, major?, max_price?, description? }` | `201 { wanted }` |
| PATCH | `/:id` | ✅ owner | fields, or `{ status: 'closed' }` | `200 { wanted }` |
| DELETE | `/:id` | ✅ owner | — | `200 { ok }` |

Validation mirrors listings. `max_price` optional; when present it participates in matching.

---

## 7. Notifications — `/api/notifications`

| Method | Path | Auth | Body | Output |
|---|---|---|---|---|
| GET | `/` | ✅ | `?unread=1` optional | `200 { items, unread_count }` |
| PATCH | `/:id/read` | ✅ | — | `200 { ok }` |
| POST | `/read-all` | ✅ | — | `200 { ok }` |

`notification` object: `{ id, kind, title, body, link, is_read, created_at }`.

---

## 8. Matching engine — internal, observable through two endpoints

The engine is not a route the user calls directly; it fires inside `POST /api/listings` and
`POST /api/wanted`, and can be re-run from the dashboard.

Matching rule (documented so it can be defended in the Q&A):

1. Candidates must share the same **course code** (case-insensitive) and the same **type**
   (`textbook` vs `notes`). This is the hard filter — no cross-course suggestions.
2. Among candidates, score each pair: `+0.4` course match, `+0.3` department match,
   `+0.2` price compatibility (`listing.price <= wanted.max_price`, or `+0.2` when the
   wanted has no budget), `+0.1` major match. A pair below `0.6` is not announced.
3. For each accepted pair, write a `matches` row (unique per pair, so re-running never
   duplicates), then create one `match` notification for the seller and one for the buyer,
   each linking to the counterpart's page.

| Method | Path | Auth | Output |
|---|---|---|---|
| GET | `/api/matches/:wantedId` | ✅ owner | `200 { items }` — listings matched to this wanted request |
| POST | `/api/matches/run` | ✅ | `200 { created }` — re-scan all open wanted requests, useful for the demo |

---

## 9. Health

| Method | Path | Output |
|---|---|---|
| GET | `/api/health` | `200 { ok: true, data: { db: "ok", uptime: 1234 } }` |

Used by the README smoke test and by the deployment check.

---

## 10. Static pages the server also serves

For a single-origin deployment the Express app serves the teammate's pages from the
repository root (`index.html`, `browse.html`, …), so the browser calls `/api/...` on the same
host and there is no CORS problem. During development the frontend may open pages from
`file://` or a separate static server instead; in that case the API adds
`Access-Control-Allow-Origin` for the dev origin only (never `*` with credentials).
