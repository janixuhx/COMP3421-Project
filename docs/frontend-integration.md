# Frontend integration guide

**For: WANG Yanzhen (front-end).** Backend is done and tested; this file tells you
exactly what to call from each page, what values to send, and what to render.
Full endpoint list and validation rules: [`docs/api-contract.md`](api-contract.md).

---

## 0. How to run the back end

Drop these folders/files at the **root of the repo** (next to `browse.html`):

```
server/  database/  docs/  tests/  package.json  package-lock.json
.env.example  .gitignore  README.md  ai-use.md
```

Then:

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run db:seed             # loads demo data
npm start                   # http://localhost:3000
```

Open `http://localhost:3000/login.html`. The same Express process serves your pages
and the API — **do not open the .html files directly as `file://`**, use the URL above.

> Note: `login.html` currently references `css/bootstrap.css` and `js/bootstrap.bundle.js`,
> which are not in the repo. Either add those files to the repo or switch to the CDN
> `<link>`/`<script>` you actually use — pick one before the demo.

---

## 1. Shared helper — put this in `js/api.js`, include it on every page

```js
// js/api.js — tiny wrapper around fetch. Do not duplicate this code per page.
const API = {
  base: '/api',

  token()  { return localStorage.getItem('cb_token'); },
  user()   { try { return JSON.parse(localStorage.getItem('cb_user') || 'null'); } catch { return null; } },

  setSession(token, user) {
    localStorage.setItem('cb_token', token);
    localStorage.setItem('cb_user', JSON.stringify(user));
  },
  logout() { localStorage.removeItem('cb_token'); localStorage.removeItem('cb_user'); },

  async call(path, { method = 'GET', body, isForm = false } = {}) {
    const headers = {};
    if (this.token()) headers['Authorization'] = 'Bearer ' + this.token();
    if (!isForm) headers['Content-Type'] = 'application/json';

    const res = await fetch(this.base + path, {
      method,
      headers,
      body: isForm ? body : (body ? JSON.stringify(body) : undefined),
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {            // session expired / not logged in
      this.logout();
      location.href = 'login.html';
      throw new Error(data.error?.message || 'Not logged in');
    }
    if (!data.ok) throw new Error(data.error?.message || 'Request failed');
    return data.data;
  },

  get(p)              { return this.call(p); },
  post(p, body)       { return this.call(p, { method: 'POST', body }); },
  patch(p, body)      { return this.call(p, { method: 'PATCH', body }); },
  del(p)              { return this.call(p, { method: 'DELETE' }); },
  upload(p, formData) { return this.call(p, { method: 'POST', body: formData, isForm: true }); },
};

// Call on every protected page to bounce guests to login.html
function requireLogin() {
  if (!API.token()) { location.href = 'login.html'; return false; }
  return true;
}
```

Response shape everywhere:

```json
{ "ok": true,  "data": { ... } }
{ "ok": false, "error": { "code": "VALIDATION_FAILED", "message": "...", "details": [{"field":"price","message":"..."}] } }
```

Show `error.message` in your existing alert/toast. `details[].field` tells you which
input to mark red.

---

## 2. `login.html`

Your form has `#emailInput` and `#passwordInput`.

```js
document.querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { token, user } = await API.post('/auth/login', {
      email: document.getElementById('emailInput').value.trim(),
      password: document.getElementById('passwordInput').value,
    });
    API.setSession(token, user);
    location.href = 'browse.html';
  } catch (err) {
    alert(err.message);           // "Student ID or password is incorrect"
  }
});
```

The API also accepts `{ student_id: "24099052", password: ... }` — either field works.

## 3. `register.html`

```js
await API.post('/auth/register', {
  student_id: '25012345',        // 8 digits, required
  name: 'Your Name',
  email: 'you@connect.polyu.hk',
  password: 'at-least-8-chars',
});
// returns { token, user } — log them straight in
```

## 4. `browse.html` — this is your current search form (v2 markup)

The v2 sidebar has no subject-code input; it has two mode tabs, one department
`<select>` per mode, and two multi-selects. Map them like this:

| Your control | sends |
|---|---|
| `.mode-tab[data-mode=exact]` (Textbooks) | `type=textbook` |
| `.mode-tab[data-mode=fuzzy]` (Study Notes) | `type=notes` |
| `#department-textbook` (textbook mode) | `department` |
| `#department` (notes mode) | `department` |
| `#condition-select` checkboxes `name="condition"` | `condition` — comma-joined, the API accepts several |
| `#format-select` checkboxes `name="format"` | `format` — comma-joined, the API accepts several |

**Department values in your `<select>` are `comp / math / eng`. The API stores
`COMP / AMA / EEE`.** Map them client-side:

```js
const DEPT_MAP = { comp: 'COMP', math: 'AMA', eng: 'EEE' };

// your condition checkboxes -> API values
const COND_MAP = {
  'new':       'brand_new',
  'like-new':  'like_new',
  'used':      'used',
};
```

Build the query string:

```js
async function search() {
  const params = new URLSearchParams();
  const mode = document.querySelector('.mode-tab.active').dataset.mode;

  // 两个 department select 只有一个可见，取有值的那个
  const deptRaw = mode === 'exact'
    ? document.getElementById('department-textbook').value
    : document.getElementById('department').value;
  const dept = DEPT_MAP[deptRaw] || '';

  const conds = [...document.querySelectorAll('#condition-select input:checked')]
    .map(cb => COND_MAP[cb.value]).filter(Boolean);

  const formats = [...document.querySelectorAll('#format-select input:checked')]
    .map(cb => cb.value);

  params.set('type', mode === 'exact' ? 'textbook' : 'notes');
  if (dept) params.set('department', dept);
  if (conds.length)   params.set('condition', conds.join(','));
  if (formats.length) params.set('format', formats.join(','));

  const { items } = await API.get('/listings?status=available&' + params.toString());
  renderCards(items);
}
```

### Note-tag mismatch — needs your decision

Your Format checkboxes are `pdf / docx / pptx` (file formats). The database stores
the **delivery form**: `handwritten / printed / digital`. They are not the same
concept, so no mapping on my side can be faithful.

Simplest fix (recommended): change the three checkbox labels to
`Handwritten / Printed / Digital` with values `handwritten / printed / digital`.
That matches the outline ("notes labelled Handwritten / Printed / Digital") and the
grading criteria. If you would rather keep PDF/Word/PPT, tell me and I will add a
`file_format` column instead — but that is a schema change, so decide early.

Render each item into your existing `.product-card` template:

```js
function renderCards(items) {
  const grid = document.querySelector('.product-grid');
  grid.innerHTML = items.map(item => `
    <article class="product-card" data-id="${item.id}">
      <div class="card-image-wrapper">
        <img src="${item.image_path || 'https://via.placeholder.com/400x250?text=No+image'}"
             alt="${escapeHtml(item.title)}">
        <span class="status-tag">${item.condition || item.format}</span>
      </div>
      <div class="card-content">
        <span class="course-code">${item.course_code}</span>
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        <div class="card-footer">
          <span class="price">HK$${item.price}</span>
          <span class="seller"><i class="fas fa-user"></i> ${escapeHtml(item.seller_name)}</span>
        </div>
      </div>
    </article>`).join('');

  // clicking a card -> detail page
  grid.querySelectorAll('.product-card').forEach(card =>
    card.addEventListener('click', () => location.href = 'item_details.html?id=' + card.dataset.id));
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
```

Replace the three hard-coded cards with this render. Default page load: call
`API.get('/listings?status=available')`.

## 5. `item_details.html`

```js
const id = new URLSearchParams(location.search).get('id');
const { listing } = await API.get('/listings/' + id);
// render title, course_code, price, description, seller_name, image

// "Order now" button:
async function orderNow() {
  if (!requireLogin()) return;
  try {
    const { order } = await API.post('/orders', { listing_id: Number(id) });
    location.href = 'orders.html?id=' + order.id;
  } catch (err) { alert(err.message); }   // e.g. "That item is no longer available"
}
```

## 6. `post_item.html` (multipart upload!)

```js
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!requireLogin()) return;

  const fd = new FormData();
  fd.append('title',        titleInput.value);
  fd.append('type',         typeSelect.value);          // textbook | notes
  fd.append('course_code',  courseInput.value);
  fd.append('department',   departmentInput.value.toUpperCase());
  fd.append('major',        majorInput.value);
  fd.append('price',        priceInput.value);
  fd.append('description',   descriptionInput.value);
  if (typeSelect.value === 'textbook') fd.append('condition', conditionSelect.value);
  else                                 fd.append('format',   formatSelect.value);
  fd.append('image',        imageFileInput.files[0]);   // optional

  try {
    const { listing, matched } = await API.upload('/listings', fd);
    alert(matched > 0 ? `Listed! We already found ${matched} matching buyer(s) for you.` : 'Listed!');
    location.href = 'item_details.html?id=' + listing.id;
  } catch (err) {
    alert(err.message);    // e.g. price out of range, fake image
  }
});
```

Image: optional JPEG/PNG/WEBP ≤ 5 MB. Anything else returns `400`.

## 7. `wanted_board.html`

- Load: `GET /api/wanted?status=open` → render cards (`title`, `course_code`,
  `max_price`, `buyer_name`).
- Post a request: `POST /api/wanted` with the same shape as listings minus image
  and minus condition/format (`type, title, course_code, department, major,
  max_price?, description?`). The response tells you `matched: n` — show it in the toast.

## 8. `orders.html`

- Load both sides:

```js
const buyerOrders = await API.get('/orders?role=buyer');
const sellerOrders = await API.get('/orders?role=seller');
```

- Each order has `status`: `pending_payment | pending_meetup | completed |
  cancelled`, plus `listing_title`, `price`, `buyer_name`, `seller_name`,
  `meetup_location`, `meetup_time`, `cancel_reason`.
- Buttons by state (only show what the current user may press):

| state | buyer sees | seller sees |
|---|---|---|
| `pending_payment` | **Pay** → `PATCH /api/orders/:id { action:'pay' }` | (no buttons) |
| `pending_meetup` | **Confirm handover** → `{ action:'confirm' }` | same button |
| any open | **Cancel** → `{ action:'cancel', cancel_reason:'...' }` | same button |
| `completed` / `cancelled` | nothing | nothing |

Invalid attempts return `409` — show the message, then reload the list.

## 9. `dashboard.html`

```js
if (!requireLogin()) return;
const me      = await API.get('/auth/me');                 // -> { user }
const mine    = await API.get('/listings/mine');           // my listings
const inbox   = await API.get('/notifications');           // { items, unread_count }
// show inbox.unread_count as the badge; clicking a notification:
// await API.patch('/notifications/' + id + '/read');
```

## 10. Field cheatsheet

| Meaning | Value |
|---|---|
| item type | `textbook` \| `notes` |
| textbook condition | `brand_new` \| `like_new` \| `used` |
| notes format | `handwritten` \| `printed` \| `digital` |
| listing status | `available` \| `reserved` \| `sold` \| `removed` |
| order status | `pending_payment` \| `pending_meetup` \| `completed` \| `cancelled` |
| price | number in HKD, e.g. `180` (render as `HK$180`) |

## 11. Smoke test before we meet

1. `npm run db:seed && npm start`
2. Register a new account → redirected to browse
3. Post a textbook on `COMP3421` with price 150
4. Open the dashboard → you should see a "match" notification
5. Log out, log in as `24099052 / Campus@2026`, order that item, pay → status changes

If a call fails, check `curl http://localhost:3000/api/health` first — if that
fails, the server isn't the API's fault.
