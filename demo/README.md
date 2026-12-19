# CampusBookHub

CampusBookHub is a full-stack web application built for PolyU students to buy, sell, and request second-hand textbooks and study notes on campus. It pairs a multi-view HTML/CSS/JavaScript client with a Node.js/Express REST API and a SQLite 3 database.

## 1. Quick Start (Full-Stack App)

```bash
cd source
npm install          # first time only
cp .env.example .env # optional for local dev (Windows: copy .env.example .env)
npm run db:reset     # optional: recreate empty schema
npm run db:seed      # load demo users, listings, wanted requests, orders & matches
npm start            # start server at http://localhost:3000
```

Open `http://localhost:3000/login.html` (or `http://localhost:3000/`) in your browser. Express serves both the client pages and the `/api` routes from the same origin.

## 2. Demo Accounts

All seeded accounts share the password **`Comp3421@2026`** (see `source/database/seed.sql` — update `seed.js` log output if it still prints `Campus@2026`):

- `24130117D` — WANG Yanzhen (COMP)
- `24167530D` — Ben Ho (AMA)
- `26136989R` — Cindy Mak (EEE)
- `22941585D` — David Yau (ME)
- `26777604R` — Elaine Ng (BEST)

*(25 student accounts in total are seeded across PolyU departments; guest browsing is also supported from the login page.)*

## 3. Suggested Demo Flow

| Step | Page | What to Show |
| --- | --- | --- |
| 1 | `/login.html` | Log in with a seeded account (e.g., `24130117D` / `Comp3421@2026`) or enter Guest mode |
| 2 | `/home.html` | Browse recent listings, paginate with Load More, and test keyword search |
| 3 | `/browse.html` | Switch between Textbooks and Study Notes; filter by department, condition/format/language; sort by recency or price |
| 4 | `/item_details.html` | Inspect item metadata, seller info, and related items; save or place an order |
| 5 | `/post_item.html` | Publish a new textbook or notes listing (with optional JPEG/PNG/WEBP image upload) and verify it persists after reload |
| 6 | `/wanted_board.html` | Browse open wanted requests for courses and budgets |
| 7 | `/dashboard.html` | Manage My Listings, Wanted Requests, Orders (`pay` -> `confirm` / `cancel`), Notifications (mark as read), and Profile |

## 4. Automated Tests

```bash
cd source
npm test        # 35 API tests: auth, listings, orders, matching
```

Tests run against temporary SQLite databases seeded from `source/database/seed.sql`, leaving `campusbookhub.db` untouched.

## 5. Project Structure

- `source/client/` — HTML views, CSS stylesheets, JS modules, and local media assets
- `source/server/src/` — Express app, routes, middleware (`auth`, `upload`, `error`), matching/notification services, `ApiError` / `Validator` utils, and DB scripts
- `source/database/` — `schema.sql` and `seed.sql`
- `source/tests/api/` — Automated API test suite

## 6. Known State & Limitations

- Frontend and backend are integrated end-to-end; database state persists across page reloads and server restarts in SQLite.
- Uploaded images are validated by magic bytes (JPEG/PNG/WEBP, max 5 MB) without server-side downscaling.
- Concurrent orders on the same active listing return `409 ALREADY_SOLD` via the partial unique index `idx_orders_one_active`.
- If the demo data is modified during testing, run `npm run db:seed` to restore the initial state.
~~~[cite: 37, 41, 42, 47, 48]
