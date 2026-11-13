# Architecture

This document holds the diagrams the report reuses. Mermaid blocks render on GitHub,
so the same source can be screenshotted for the PDF without being redrawn.

## 1. System context

```
                        ┌──────────────────────────────┐
                        │  Browser (student)           │
                        │  HTML + CSS + JS pages       │
                        └───────────────┬──────────────┘
                                        │ fetch('/api/...') + JWT
                                        ▼
                        ┌──────────────────────────────┐
                        │  Express 5 application       │
                        │  ┌────────────────────────┐  │
                        │  │ routes/  (7 modules)   │  │
                        │  ├────────────────────────┤  │
                        │  │ middleware/ auth,      │  │
                        │  │ upload, error          │  │
                        │  ├────────────────────────┤  │
                        │  │ services/ matching,    │  │
                        │  │ notifications          │  │
                        │  └────────────────────────┘  │
                        └───────────────┬──────────────┘
                                        │ better-sqlite3 (sync)
                                        ▼
                        ┌──────────────────────────────┐
                        │  SQLite file                 │
                        │  database/campusbookhub.db   │
                        └──────────────────────────────┘
```

One origin: the same Express process serves the pages, `/uploads` and `/api`. That
removes CORS from the normal path and means a single deployment URL is enough.

## 2. Component responsibilities

| Layer | File | Responsibility |
|---|---|---|
| Entry | `server/src/server.js` | listen, graceful shutdown, log the active database |
| App | `server/src/app.js` | middleware order, static files, mount routes, 404 + error handler |
| Config | `server/src/config.js` | read env once, refuse to boot in production with the placeholder secret |
| Data | `server/src/db.js` | one connection, WAL, foreign keys on, apply schema |
| Auth | `middleware/auth.js` | sign/verify JWT, re-read the user per request, `assertOwner` |
| Upload | `middleware/upload.js` | memory storage, magic-byte check, random filename, delete old file |
| Errors | `middleware/error.js` | map ApiError / Multer / SQLite constraint to the JSON envelope |
| Routes | `routes/*.js` | HTTP shape only; no SQL beyond the module's own statements |
| Engine | `services/matching.js` | score pairs, insert matches, notify both sides |
| Inbox | `services/notifications.js` | single insert path for all notification writers |

Routes never build an error response themselves; they throw `ApiError` and the middleware
formats it. That is why every failure looks the same to the client.

## 3. Data model (ERD)

```mermaid
erDiagram
    users ||--o{ listings : "sells"
    users ||--o{ wanted_requests : "posts"
    users ||--o{ orders : "buys"
    users ||--o{ orders : "sells"
    users ||--o{ notifications : "receives"
    listings ||--o{ matches : "matched by"
    wanted_requests ||--o{ matches : "matched with"
    listings ||--o{ orders : "ordered as"

    users {
        INTEGER id PK
        TEXT student_id UK "8 digits"
        TEXT name
        TEXT email UK
        TEXT password_hash "bcrypt cost 10"
        TEXT role "student | admin"
        TEXT created_at
    }

    listings {
        INTEGER id PK
        INTEGER seller_id FK
        TEXT type "textbook | notes"
        TEXT title
        TEXT course_code "COMP3421"
        TEXT department "COMP"
        TEXT major
        TEXT condition "brand_new | like_new | used (textbooks only)"
        TEXT format "handwritten | printed | digital (notes only)"
        REAL price
        TEXT description
        TEXT image_path
        TEXT status "available | reserved | sold | removed"
        TEXT created_at
        TEXT updated_at
    }

    wanted_requests {
        INTEGER id PK
        INTEGER buyer_id FK
        TEXT type
        TEXT title
        TEXT course_code
        TEXT department
        TEXT major
        REAL max_price
        TEXT description
        TEXT status "open | matched | closed"
        TEXT created_at
    }

    orders {
        INTEGER id PK
        INTEGER listing_id FK
        INTEGER buyer_id FK
        INTEGER seller_id FK
        REAL price "snapshot at order time"
        TEXT status "pending_payment | pending_meetup | completed | cancelled"
        TEXT meetup_location
        TEXT meetup_time
        TEXT cancel_reason
        INTEGER cancelled_by FK
        TEXT created_at
        TEXT updated_at
    }

    matches {
        INTEGER id PK
        INTEGER listing_id FK
        INTEGER wanted_id FK
        REAL score "0..1"
        TEXT created_at
    }

    notifications {
        INTEGER id PK
        INTEGER user_id FK
        TEXT kind "match | order | system"
        TEXT title
        TEXT body
        TEXT link
        INTEGER is_read
        TEXT created_at
    }
```

Six entities, above the four the brief requires for a pair. The relationships that matter
in a viva:

- **users → listings**: one seller, many items; `ON DELETE CASCADE`, but listings are
  soft-deleted (`status='removed'`) so order history survives.
- **listings ↔ wanted_requests** are not directly linked: the relationship only exists
  through `matches`, and only when the engine decides the pair is good enough. That is
  what makes the feature an *engine* rather than a foreign key.
- **orders**: `buyer_id <> seller_id` is a table-level CHECK, and the partial unique index
  `idx_orders_one_active` allows at most one non-cancelled order per listing.

## 4. Order state machine

```mermaid
stateDiagram-v2
    [*] --> pending_payment: buyer creates order
    pending_payment --> pending_meetup: pay (buyer only)
    pending_meetup --> completed: confirm (either party)
    pending_payment --> cancelled: cancel (either party)
    pending_meetup --> cancelled: cancel (either party)
    completed --> [*]
    cancelled --> [*]
```

Every transition is a row in `TRANSITIONS` in `routes/orders.js`; a move that is not in
that table gets `409 INVALID_TRANSITION` and the row is not touched. The listing's status
follows the order (`reserved` → `sold`, or back to `available` on cancel) inside the same
transaction, so the two tables cannot disagree.

## 5. Matching flow

```mermaid
sequenceDiagram
    participant S as Seller (browser)
    participant API as POST /api/listings
    participant DB as SQLite
    participant E as matching.js
    participant B as Buyer (browser)

    S->>API: title, course_code, type, price, condition
    API->>DB: INSERT listing (constraints validated first)
    API->>E: onListingCreated(listing)
    E->>DB: SELECT open wanted WHERE course_code = ? AND type = ?
    loop each candidate
        E->>E: scorePair() — 0.5 course + 0.2 dept + 0.2 budget + 0.1 major
        alt score >= 0.65
            E->>DB: INSERT OR IGNORE matches (unique pair)
            E->>DB: INSERT notification (buyer)
            E->>DB: INSERT notification (seller)
        end
    end
    API-->>S: 201 { listing, matched: n }
    B->>API: GET /api/notifications
    API-->>B: match notification with link to the new listing
```

The same function runs in reverse on `POST /api/wanted`, which is why the feature is
described as two-way: whichever side arrives second is the one that triggers the match.

## 6. Request lifecycle (why errors are uniform)

```
request
  → express.json
  → security headers
  → route middleware (requireAuth → assertOwner → upload)
  → Validator.check()  ── failure → throw ApiError(400, VALIDATION_FAILED, details[])
  → SQLite statement   ── UNIQUE violation → mapped to 409 ALREADY_SOLD
  → res.json({ ok: true, data })
  → errorHandler       ── ApiError → { ok:false, error:{ code, message, details } }
                        ── unknown  → log + { code: 'INTERNAL_ERROR' } (no stack trace)
```

## 7. Security decisions

| Risk | Decision |
|---|---|
| Password theft | bcrypt cost 10; hash never serialised; identical error for unknown id and wrong password |
| Token forgery | HS256 with a secret from env; production refuses the placeholder; user re-read from DB on every request so deleted accounts stop working |
| Stolen token scope | `owner` checks read the seller/buyer id from the token, never from the body |
| Malicious upload | magic-byte sniffing, 5 MB cap, random filename, no path from the client |
| SQL injection | every query is a prepared statement with bound parameters; no string concatenation of user input |
| Brute force | 10 login/register attempts per 15 minutes per IP |
| Price manipulation | order price copied from the listing at insert time |
| XSS | API returns JSON only; the client is responsible for escaping, documented in `docs/api-contract.md` |
| Secret leakage | `.env` git-ignored, `.env.example` committed instead |
