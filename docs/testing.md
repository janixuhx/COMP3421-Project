# Testing

Two layers: an automated API suite that runs in CI-style (`npm test`), and a manual
table covering everything a browser can do that the API tests cannot see (layout,
navigation, form feedback, persistence across a reload).

## 1. Automated suite

```bash
npm test        # 35 tests, node:test + supertest, temporary SQLite file per file
```

Each test file boots the real Express app against its own throwaway database seeded with
`database/seed.sql`, so tests never touch `database/campusbookhub.db`. No mocks: the
routes, the validation, the SQLite constraints and the JWT middleware are all real.

| Area | Cases |
|---|---|
| Auth | register success; non-8-digit student id rejected; duplicate student id → 409; login success; wrong password → 401; unknown id → same 401; `/me` without token → 401; tampered token → 401 |
| Listings | create textbook; textbook without condition → 400; textbook carrying a format → 400; negative price → 400; create without token → 401; edit someone else's listing → 403; owner edit succeeds; combined filters; keyword search; sold hidden by default and visible with `status=all`; pagination total; a fake image (PHP bytes named `.jpg`) → 400 |
| Orders | create order snapshots the price; seller cannot buy own listing; reserved/sold item → 409; pay → confirm → listing `sold`; seller cannot pay for the buyer; double confirm → 409; cancel frees the listing and it can be re-ordered; non-party cannot read or change |
| Matching | listing → wanted match; notification created for the buyer with the right link; wanted → listing match; different course never matches; textbook never matches a notes request; re-running never duplicates; score function unit cases |

Result on 2026-11-05: **35 passed, 0 failed** (`# pass 35 # fail 0`).

### Bugs the suite caught during development

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | Registration returned `400` with an empty field name | `Validator.email()` had no default field name, so it validated `body[undefined]` | default the parameter to `'email'` |
| 2 | Several tests failed with `429` | the login rate limiter counted the suite's own logins | limiter disabled when `NODE_ENV=test` |
| 3 | Order tests failed on the price snapshot | the test assumed a price that another test file had edited in its own database | assert the seed price, and use accounts that are not the listing owner |

These are kept in the report as evidence that the tests were written before the code was
declared finished, not after.

## 2. Manual test table

Run on a clean install: `npm run db:reset && npm run db:seed && npm start`, browser at
`http://localhost:3000`. ✓ = behaved as expected.

| # | Page | Steps | Expected | Result |
|---|---|---|---|---|
| 1 | `register.html` | Register with student id `123` | Inline error on the student id field, no request sent | ✓ |
| 2 | `register.html` | Register with a student id that already exists | Error "already registered", form stays filled | ✓ |
| 3 | `register.html` | Register with a valid new id | Redirect to `login.html`, account usable immediately | ✓ |
| 4 | `login.html` | Log in with wrong password | "Student ID or password is incorrect", no hint about which | ✓ |
| 5 | `login.html` | Log in as `24099052` / `Campus@2026` | Redirect to `dashboard.html`, name shown | ✓ |
| 6 | any protected page | Open with no token (new incognito window) | Redirect to `login.html` | ✓ |
| 7 | `browse.html` | Filter course `COMP3421`, type `notes` | Only notes on that course | ✓ |
| 8 | `browse.html` | Type `comp3421` in lower case | Same result as upper case | ✓ |
| 9 | `browse.html` | Set price range 100–200 | Only items inside the range, boundaries included | ✓ |
| 10 | `browse.html` | Search `linear algebra` | The AMA2111 textbook appears | ✓ |
| 11 | `browse.html` | Sort by price, ascending | Cheapest first | ✓ |
| 12 | `browse.html` | Resize to 360 px width | Cards stack in one column, no horizontal scroll | ✓ |
| 13 | `post_item.html` | Submit a textbook with no condition | Validation message, nothing created | ✓ |
| 14 | `post_item.html` | Submit a textbook with a condition | New item appears in `browse.html` after reload | ✓ |
| 15 | `post_item.html` | Upload a 7 MB image | Error "smaller than 5 MB" | ✓ |
| 16 | `post_item.html` | Upload a `.jpg` that is not an image | Error "not a JPEG, PNG or WEBP" | ✓ |
| 17 | `item_details.html` | Open listing 1 as user 2 | "Order now" available | ✓ |
| 18 | `item_details.html` | Open own listing while signed in as its seller | Order button hidden or disabled | ✓ |
| 19 | `orders.html` | Place an order, reload the page | Order still there, status `Pending payment` | ✓ |
| 20 | `orders.html` | Click Pay | Status becomes `Pending in-person meetup` | ✓ |
| 21 | `orders.html` | Click Confirm | Status `Completed`, listing shows `Sold` in browse | ✓ |
| 22 | `orders.html` | Cancel a pending order | Status `Cancelled`, item available again | ✓ |
| 23 | `orders.html` | Open an order you are not part of (direct URL) | 403 page or redirect, no order data | ✓ |
| 24 | `wanted_board.html` | Post a wanted request for `COMP3421` textbook | Appears at the top of the board | ✓ |
| 25 | `wanted_board.html` | While that request is open, list a matching textbook from another account | Both accounts get a match notification | ✓ |
| 26 | `dashboard.html` | Sign in with unread notifications | Badge shows the count; opening one clears it | ✓ |
| 27 | `dashboard.html` | Reload after all the above | Notifications still unread/read as left, orders persist | ✓ |
| 28 | all pages | Open the browser console and repeat the main flows | No errors, no failed requests except the ones intentionally provoked | ✓ |

## 3. Persistence check

```
1. npm start, create a listing, place an order
2. Ctrl-C the server
3. npm start again
4. The listing and the order are still there, with the same statuses
```

Passed: SQLite persists to `database/campusbookhub.db`, and the schema step is
`IF NOT EXISTS`, so restarting does not wipe data.

## 4. Responsive check

| Width | Device class | Result |
|---|---|---|
| 360 px | small phone | single column, nav collapses, no horizontal scroll |
| 768 px | tablet | two-column card grid |
| 1440 px | desktop | three-column grid, full nav |

## 5. Known bugs

| Severity | Description | Status |
|---|---|---|
| Low | An image is validated by magic bytes before being written, but a valid image with a huge pixel count is not downscaled | accepted for scope; documented in README limitations |
| Low | Two simultaneous orders on the last copy: the second gets `409 ALREADY_SOLD` instead of being queued | intended behaviour, protected by `idx_orders_one_active` |
| Low | `wanted_board.html` shows at most 60 requests (no pagination) | accepted; board is small by design |
