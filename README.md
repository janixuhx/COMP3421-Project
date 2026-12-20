# CampusBookHub

A campus marketplace for second-hand textbooks and study notes, built for COMP3421
(Web Application Design and Development) at PolyU.

Students buy and sell in the same account. A seller lists a textbook (tagged
`brand_new` / `like_new` / `used`) or a set of notes (tagged
`handwritten` / `printed` / `digital`, with language `en` / `zh` / `bilingual`);
a buyer either browses by course code, department, major, price and keyword, or posts
a **wanted request** and lets the server find the seller for them. The matching engine
runs in both directions, so whoever acts second gets connected automatically instead of
having to search again.

| | |
|---|---|
| Group | WANG Yanzhen (24130117D) — front-end & integration · Zhang Shuyuan (24099052D) — back-end & database |
| Stack | HTML / CSS / JavaScript client · Node.js + Express 5 server · SQLite database |
| Coding route | **Vibe coding** (see `ai-use.md`) |

---

## 1. What is in the box

```text
COMP3421_Project_Yanzhen_24130117D_Shuyuan_24099052D/
├── README.md
├── ai-use.md                       how AI was used, per module
├── report.pdf                      final project report
├── contribution-declaration.pdf    signed contribution declaration
├── demo_video.mp4                  project demonstration video
├── .env.example
├── package.json
└── source/
    ├── client/                     front-end pages: html, css, js, img, video
    ├── server/
    │   └── src/
    │       ├── app.js              Express app (routes, static, error handling)
    │       ├── server.js           listener + graceful shutdown
    │       ├── config.js           environment configuration
    │       ├── db.js               SQLite connection, applies schema on start
    │       ├── middleware/         auth, upload, error handling
    │       ├── routes/             auth, listings, wanted, orders, notifications, matches, meta
    │       ├── services/           matching engine, notifications
    │       ├── utils/              ApiError, Validator
    │       └── scripts/            seed, reset
    ├── database/
    │   ├── schema.sql              six tables, constraints and indexes
    │   └── seed.sql                demo users, listings, requests, orders, notifications
    ├── tests/api/                  automated API tests
    ├── uploads/                    listing images at runtime
    ├── package.json
    └── package-lock.json
```

Everything runnable lives in `source/`, so all commands below start with `cd source`.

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
cp .env.example .env        # Windows: copy .env.example .env
```

The server starts without an `.env` file using development defaults. You only need it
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

The schema is applied automatically when the server starts (`CREATE ... IF NOT EXISTS`),
so a fresh clone already has working empty tables. To load the demo data used in the
report and demo:

```bash
npm run db:reset     # throw the database away and recreate empty tables
npm run db:seed      # load schema + demo rows (idempotent, clears demo tables first)
```

`db:seed` also runs the real matching engine (`matching.runAll()`) over the seeded data
instead of inserting hard-coded match rows, so the demo can never contain a pair the
engine itself would reject (same course code and same listing type are hard filters).
Running it twice is harmless: matches are de-duplicated.

The database persists across restarts because it is stored on disk at
`source/database/campusbookhub.db` (with `-wal` / `-shm` side files while running).

## 6. Run

```bash
cd source
npm start            # http://localhost:3000
npm run dev          # same, restarting on file changes
```

Open **http://localhost:3000/login.html** (or `/home.html` / `/browse.html`). The Express
app serves both the client pages and the `/api` routes from the same origin, so no CORS
setup is needed for normal use.

Smoke test:

```bash
curl http://localhost:3000/api/health
# {"ok":true,"data":{"db":"ok","uptime":3,"env":"development"}}
```

## 7. Demo accounts

All seeded accounts share the password **`Comp3421@2026`** (per `source/database/seed.sql`;
verify `seed.js` log output matches before final submission).

| Student ID | Name | Department |
|---|---|---|
| `24130117D` | WANG Yanzhen | COMP |
| `24167530D` | Ben Ho | AMA |
| `26136989R` | Cindy Mak | EEE |
| `22941585D` | David Yau | ME |
| `26777604R` | Elaine Ng | BEST |

*(25 student accounts in total are seeded across PolyU departments; guest browsing is also supported from the login page.)*

## 8. Main flows to try

1. **Log in / Guest mode** — `login.html`. Log in with a seeded account or browse as a guest.
2. **Home & browse** — `home.html`, `browse.html`. Filter by `textbook` / `notes`, department, condition, format, language, keyword, and sort order.
3. **Item details & order** — `item_details.html`. Inspect metadata and seller info, save items, or place an order.
4. **List an item** — `post_item.html`. Upload an optional JPEG/PNG/WEBP image (<= 5 MB); creating a listing triggers the matching engine automatically.
5. **Wanted board** — `wanted_board.html`. Browse and post wanted requests; matching runs automatically against available listings.
6. **Dashboard** — `dashboard.html`. Manage My Listings, Wanted Requests, Orders (`pending_payment` -> `pending_meetup` -> `completed` or `cancelled`), Notifications (mark as read), and Profile.

## 9. Tests

```bash
cd source
npm test
```

The automated suite (35 tests across `auth`, `listings`, `orders`, and `matching`) drives
the real Express app through `supertest` against temporary SQLite databases seeded from
`source/database/seed.sql`, leaving `campusbookhub.db` untouched.

## 10. Known limitations

- **Payment is simulated.** `pending_payment` records that the buyer says they have paid;
  no payment gateway is integrated.
- **No real-time push.** Notifications are stored server-side and read when a page loads
  or refreshes; there is no WebSocket channel.
- **Single-process SQLite.** Fast and reliable for a course project, but not designed to
  scale across multiple app servers.
- **Image storage is local disk.** Uploaded images are validated by magic bytes (max 5 MB)
  without server-side downscaling; on an ephemeral cloud host, uploaded files are lost on
  redeploy.
- **No email verification.** Student IDs are validated by format and uniqueness, not
  against the University registry.
- **English-only UI.** No internationalisation layer.

## 11. Third-party assets

| Asset | Licence |
|---|---|
| Express | MIT |
| better-sqlite3 | MIT |
| bcryptjs | MIT |
| jsonwebtoken | MIT |
| multer | MIT |
| express-rate-limit | MIT |
| Images in `source/client/img/` | team-created placeholders |
~~~[cite: 41, 47, 49]

