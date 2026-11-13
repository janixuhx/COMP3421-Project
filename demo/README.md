# Demo

Two ways to show the project. Use (1) if the pages are wired to the API by the
demo date, use (2) regardless — it proves the server side on its own.

## 1. Through the browser

```bash
cd source
npm install          # first time only
npm run db:seed      # demo users, listings, wanted posts, orders
npm start            # http://localhost:3000
```

Suggested order (about 6 minutes):

| Step | Where | What to show |
|---|---|---|
| 1 | `/login.html` | log in as `24130117` / `Campus@2026` |
| 2 | `/browse.html` | filter COMP3421 + Used, results change |
| 3 | item detail | description, price, seller, condition tag |
| 4 | post item | upload a photo, publish, it appears in Browse |
| 5 | dashboard | My Listings / My Orders / Notifications |
| 6 | order flow | pay → status becomes Pending Meetup → confirm → Completed, listing turns Sold |
| 7 | wanted board | post a request, matching engine proposes listings |

Accounts (password `Campus@2026`): `24130117` WANG Yanzhen, `24099052` Zhang
Shuyuan, `23045678`, `23112233`, `22104455`.

## 2. Server side only

```bash
cd source
npm run db:seed
npm start                       # terminal 1
node ../demo/api-walkthrough.mjs   # terminal 2
```

It logs in, filters the catalogue, places an order, pays, confirms, shows the
listing flipping to sold, prints the seller's notifications and the matching
engine's suggestions. Every call goes through HTTP, so it is unaffected by the
state of the client pages.

## 3. Automated tests

```bash
cd source
npm test        # 35 tests: auth, listings, orders, matching
```

## Known state at packaging time

- Server and database: complete, 35 automated tests passing, verified by hand.
- Client pages: delivered by the front-end member. The pages render from
  in-file sample data; the `fetch` calls that would populate them from `/api`
  were not written, so use demo (2) to demonstrate the server.
