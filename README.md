# CampusBookHub

A campus marketplace for second-hand textbooks and study notes, built for COMP3421
(Web Application Design and Development) at PolyU.

Students buy and sell in the same account. A seller lists a textbook (tagged
`brand_new` / `like_new` / `used`) or a set of notes (tagged
`handwritten` / `printed` / `digital`); a buyer either browses by course code, department,
major, price and keyword, or posts a **wanted request** and lets the server find the
seller for them. The matching engine runs in both directions, so whoever acts second
gets connected automatically instead of having to search again.

| | |
|---|---|
| Group | WANG Yanzhen (24130117D) — front-end · Zhang Shuyuan (24099052D) — back-end |
| Stack | HTML / CSS / JavaScript client · Node.js + Express 5 server · SQLite database |
| Coding route | **Vibe coding** (see `ai-use.md`) |

---

## 1. What is in the box

```
COMP3421_Project_<GroupID>/
├── README.md
├── ai-use.md                       how AI was used, per module
├── report.pdf                      (written separately)
├── contribution-declaration.pdf    (signed separately)
├── docs/
│   ├── api-contract.md             endpoint table, validation rules, error codes
│   ├── architecture.md             context diagram, component table, ERD, state machine
│   ├── testing.md                  automated + manual test plan and results
│   └── frontend-integration.md     how the client talks to the API, page by page
├── demo/
│   ├── README.md                   demo script and what to show
│   └── api-walkthrough.sh          end-to-end API walkthrough (login → order → done)
└── source/
    ├── client/                     front-end pages: html, css, js, img
    ├── server/                     API
    │   └── src/
    │       ├── app.js              Express app (routes, static, error handling)
    │       ├── server.js           listener + graceful shutdown
    │       ├── config.js           environment configuration
    │       ├── db.js               SQLite connection, applies schema on start
    │       ├── middleware/         auth, upload, error handling
    │       ├── routes/             auth, listings, wanted, orders, notifications, matches, meta
    │       ├── services/           matching engine, notifications
    │       └── scripts/            seed, reset
    ├── database/
    │   ├── schema.sql              six tables, constraints and indexes
    │   ├── seed.sql                demo users, listings, requests, orders
    │   └── campusbookhub.db        created at runtime (not committed)
    ├── tests/                      automated API tests
    ├── uploads/                    listing images at runtime (not committed)
    ├── .env.example
    ├── .gitignore
    ├── package.json
    └── package-lock.json
```

Everything runnable lives in `source/`, so all commands below start with
`cd source`.

## 2. Prerequisites

- **Node.js 18 or newer** (`node -v`), and npm.
- No database server to install: SQLite is a single file, opened by the app.
- A terminal that can run `npm` in the project folder.

## 3. Install

```bash
cd source
npm install
```

## 4. Configure (optional)

```bash
cd source
cp .env.example .env
```

The server starts without an `.env` at all (development defaults). You only need it
to change the port or to set a real `JWT_SECRET`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | `production` disables the dev CORS header and refuses the placeholder JWT secret |
| `DB_PATH` | `database/campusbookhub.db` | SQLite file |
| `JWT_SECRET` | *(placeholder)* | Token signing key — **must** be replaced in production |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `UPLOAD_DIR` | `uploads` | Where listing images are written |
| `MAX_UPLOAD_MB` | `5` | Image size limit |

Generate a real secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 5. Database setup

The schema is applied automatically when the server starts (every statement is
`CREATE ... IF NOT EXISTS`), so a fresh clone already has working empty tables. To get
the demo data used in the report and the demo:

```bash
npm run db:seed      # load schema + demo rows (idempotent, clears demo tables first)
npm run db:reset     # throw the database away and recreate empty tables
```

`db:seed` also runs the matching engine over the seeded data instead of inserting
hand-written match rows, so the demo can never contain a pair the engine itself would
reject (same course code and same listing type are hard requirements). Running it twice
is harmless: matches are de-duplicated.

The database persists across restarts because it is a file, not memory:
`source/database/campusbookhub.db` (with `-wal` / `-shm` side files while running).

## 6. Run

```bash
cd source
npm start            # http://localhost:3000
npm run dev          # same, restarting on file changes
```

Open **http://localhost:3000/login.html** (or `/browse.html`). The Express app serves the client pages and
the API from the same origin, so no CORS setup is needed for normal use.

Smoke test:

```bash
curl http://localhost:3000/api/health
# {"ok":true,"data":{"db":"ok","uptime":3,"env":"development"}}
```

## 7. Test accounts

All demo accounts use the password **`Campus@2026`**.

| Student ID | Name | Role in the demo |
|---|---|---|
| `24130117` | Wang Yanzhen | seller with several listings, open wanted request |
| `24099052` | Zhang Shuyuan | seller and buyer with a live order |
| `23045678` | Chan Ka Ming | buyer, completed one order |
| `23112233` | Li Wing Sze | seller of the reserved item |
| `22104455` | Ho Chun Hei | seller of the sold item |

## 8. Main flows to try

1. **Register / log in** — `register.html`, `login.html`. The student ID must be eight digits.
2. **Browse and filter** — `browse.html?course_code=COMP3421&type=notes`.
3. **List an item** — `post_item.html`; a listing on `COMP3421` fires the matching engine
   and produces a notification for the buyer who posted wanted request #1.
4. **Post a wanted request** — `wanted_board.html`; it immediately matches available listings.
5. **Order** — `item_details.html` → *Order now* → `orders.html`; move the order
   `pending_payment` → `pending_meetup` → `completed`, or cancel it.
6. **Dashboard** — `dashboard.html` shows unread notifications, my listings and my orders.

## 9. API

Full endpoint table, request fields, validation rules and error codes:
[`docs/api-contract.md`](docs/api-contract.md).

Base path `/api`. Protected routes take `Authorization: Bearer <token>`.

## 10. Tests

```bash
npm test
```

The suite drives the real Express app through supertest against a temporary SQLite file,
so it exercises routes, validation, authorisation and the state machine — not mocks.

Manual test table with steps and results: `docs/testing.md`.

## 11. Deployment

_(filled in when the deployment is live)_

- URL: `TBD`
- Host: `TBD`
- The deployed build serves both the pages and `/api`; `GET /api/health` reports the database state.

## 12. Known limitations

- **Payment is simulated.** `pending_payment` records that the buyer says they have paid;
  no gateway is integrated, which the brief allows (no real payment details may be stored).
- **No real-time push.** Notifications are stored server-side and read when a page loads
  or refreshes; there is no WebSocket channel.
- **Single-process SQLite.** Correct and fast for a course project, but it does not scale
  across multiple app servers.
- **Image storage is local disk.** On an ephemeral cloud host, uploaded images are lost on
  redeploy even though database rows survive; the demo data therefore ships without images.
- **No email verification.** Student IDs are validated by format and uniqueness, not
  against the University registry.
- **English-only UI.** No internationalisation layer.

## 13. Third-party assets

| Asset | Licence |
|---|---|
| Express | MIT |
| better-sqlite3 | MIT |
| bcryptjs | MIT |
| jsonwebtoken | MIT |
| multer | MIT |
| express-rate-limit | MIT |
| Images in `images/` | team-created placeholders |
