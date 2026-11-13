# AI use declaration

**Project:** CampusBookHub · COMP3421 Final Project 2026/27
**Group:** WANG Yanzhen (24130117D), Zhang Shuyuan (24099052D)
**Coding route declared:** **Vibe coding** — AI-generated code is included, so the
hand-coding bonus is **not** claimed.

## 1. Tools used

| Tool | Version / model | Where |
|---|---|---|
| Doubao (cloud agent) | `Doubao` work mode, 2026 | Back-end scaffolding, database schema, API modules, documentation drafts |

No other AI tool was used to generate source code. No AI tool was used to generate the
report's claims about testing — those come from runs of this repository.

## 2. What the AI generated

Back-end code under `server/`, and the database SQL under `database/`:

| File / area | AI involvement |
|---|---|
| `server/src/app.js`, `server.js`, `config.js`, `db.js` | generated, then reviewed and edited by Zhang Shuyuan |
| `server/src/middleware/auth.js`, `upload.js`, `error.js` | generated |
| `server/src/routes/auth.js`, `listings.js`, `wanted.js`, `orders.js`, `notifications.js`, `matches.js`, `meta.js` | generated |
| `server/src/services/matching.js`, `notifications.js` | generated; the scoring weights and threshold were discussed and adjusted by the team |
| `server/src/utils/ApiError.js`, `validate.js` | generated |
| `server/src/scripts/seed.js`, `reset-db.js` | generated |
| `database/schema.sql`, `seed.sql` | generated, reviewed column by column |
| `README.md`, `docs/api-contract.md`, `docs/testing.md` | drafted with AI, edited by both members |
| `tests/` | generated, then extended with cases the team designed |
| `demo/api-walkthrough.mjs` | generated |
| `source/client/` (HTML, CSS, JS) | written by WANG Yanzhen, no AI generation |

Client-side pages, CSS and JavaScript were written by WANG Yanzhen and are **not**
AI-generated.

## 3. How the generated code was verified

1. **Run, not read.** The server was started from a clean database
   (`npm run db:reset && npm run db:seed && npm start`) and every endpoint in
   `docs/api-contract.md` was called with `curl` and checked against the documented
   response.
2. **Automated tests.** `npm test` exercises registration, login, authorisation,
   listing CRUD, both matching directions and every allowed and forbidden order
   transition.
3. **Deliberate failure tests.** Invalid student IDs, duplicate accounts, editing
   another user's listing, paying as the seller, confirming a completed order, ordering
   a sold item and uploading a fake image were each confirmed to return the documented
   error code.
4. **Reading the code.** Both members read every back-end file before submission;
   each can explain what a route does and why a constraint lives in SQLite rather than
   only in JavaScript.

## 4. What the team can explain in the Q&A

- Why the order status machine is validated on the server (`routes/orders.js`,
  `TRANSITIONS`) and why the partial unique index `idx_orders_one_active` exists in
  addition to the application check.
- How the matching engine's hard filter and weighted score work
  (`services/matching.js`, `scorePair`), and why a pair below 0.65 is not announced.
- Why images are checked by magic bytes rather than by MIME type (`middleware/upload.js`,
  `detectImage`).
- Why the listing price is copied into the order at creation time rather than read from
  the listing later.
- Why soft deletes are used for listings and hard deletes for wanted requests.

## 5. Declaration

We understand that we are responsible for every line of code in this repository, that
vibe coding is permitted under the course rules when declared, and that the hand-coding
bonus does not apply to this submission. This declaration is accurate: the files marked
"generated" above were produced with the AI tool named in section 1.
