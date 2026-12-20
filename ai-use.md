# AI use declaration

**Project:** CampusBookHub · COMP3421 Final Project 2026/27
**Group:** WANG Yanzhen (24130117D), Zhang Shuyuan (24099052D)
**Coding route declared:** **Vibe coding** — AI-generated code and mock data are included, so the hand-coding bonus is **not** claimed.

## 1. Tools used

| Tool | Version / model | Where |
|---|---|---|
| Doubao (cloud agent) | `Doubao` work mode, 2026 | Back-end scaffolding, database schema, API modules, documentation drafts |
| DeepSeek | DeepSeek (2026) | Specific front-end JS effects not yet covered in class, code optimization and debugging, and mock data for the expanded seed dataset |

No other AI tool was used to generate source code or seed data. No AI tool was used to invent test outcomes — those come from running this repository.

## 2. What the AI generated

Back-end code under `server/`, database SQL under `database/`, and selected front-end helpers / mock records:

| File / area | AI involvement |
|---|---|
| `server/src/app.js`, `server.js`, `config.js`, `db.js` | generated with Doubao, then reviewed and edited by Zhang Shuyuan |
| `server/src/middleware/auth.js`, `upload.js`, `error.js` | generated with Doubao |
| `server/src/routes/auth.js`, `listings.js`, `wanted.js`, `orders.js`, `notifications.js`, `matches.js`, `meta.js` | generated with Doubao |
| `server/src/services/matching.js`, `notifications.js` | generated with Doubao; scoring weights and threshold were discussed and adjusted by the team |
| `server/src/utils/ApiError.js`, `validate.js` | generated with Doubao |
| `server/src/scripts/seed.js`, `reset-db.js` | generated with Doubao |
| `database/schema.sql`, `seed.sql` | base schema and initial seed generated with Doubao and reviewed column by column; expanded mock dataset records generated with DeepSeek and verified by the team |
| `README.md`, `docs/api-contract.md`, `docs/testing.md` | drafted with AI, edited by both members |
| `tests/` | generated with Doubao, then extended with cases designed by the team |
| `demo/api-walkthrough.mjs` | generated with Doubao |
| `source/client/` (HTML, CSS, JS) | core structure and main framework written by WANG Yanzhen; DeepSeek used for specific JS effects not yet learned in class, code optimization, and debugging |

## 3. How the generated code and data were verified

1. **End-to-end app and database runs.** The server was initialized and started from a clean database (`npm run db:reset`, `npm run db:seed`, `npm start`) and exercised through the front-end pages and API flows against the live SQLite database.
2. **Automated tests.** `npm test` runs 35 integration tests (`0` failed) covering registration, login, authorisation, listing CRUD, image upload validation, both matching directions, and order state transitions.
3. **Deliberate failure and UI checks.** Invalid student IDs, duplicate accounts, editing another user's listing, paying as the seller, confirming a completed order, ordering a sold item, uploading a spoofed image, and responsive/interactive UI states were tested and verified.
4. **Reading and debugging the code.** Both members reviewed the code in their respective areas, diagnosed and fixed defects, and can explain how each module works and why constraints live in SQLite rather than only in JavaScript.

## 4. What the team can explain in the Q&A

- Why the order status machine is validated on the server (`routes/orders.js`, `TRANSITIONS`) and why the partial unique index `idx_orders_one_active` exists in addition to the application check.
- How the matching engine's hard filter and weighted score work (`services/matching.js`, `scorePair`), and why a pair below 0.65 is not announced.
- Why images are checked by magic bytes rather than by MIME type (`middleware/upload.js`, `detectImage`).
- Why the listing price is copied into the order at creation time rather than read from the listing later.
- Why soft deletes are used for listings and hard deletes for wanted requests.

## 5. Declaration

We understand that we are responsible for every line of code and seed data in this repository, that vibe coding is permitted under the course rules when declared, and that the hand-coding bonus does not apply to this submission. This declaration is accurate to the best of our knowledge.
