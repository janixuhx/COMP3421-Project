#!/usr/bin/env node
/**
 * End-to-end API walkthrough, no dependencies.
 *
 * Exercises the whole order lifecycle against a running server and prints what
 * happened, so the back end can be demonstrated on its own.
 *
 *   cd source && npm run db:seed && npm start        # terminal 1
 *   node demo/api-walkthrough.mjs                    # terminal 2
 *
 * Use BASE=http://localhost:3000 to point somewhere else.
 */

const BASE = process.env.BASE || 'http://localhost:3000';
const PASSWORD = 'Campus@2026';
const BUYER = '24130117';
// Seed accounts by user id, used to log in as the owner of a listing we picked.
const SEED_ACCOUNTS = { 1: '24130117', 2: '24099052', 3: '23045678', 4: '23112233', 5: '22104455' };

async function call(method, path, { token, body } = {}) {
    const res = await fetch(BASE + path, {
        method,
        headers: {
            ...(body ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({ ok: false, error: { code: 'NOT_JSON' } }));
    return { status: res.status, json };
}

async function login(studentId) {
    const res = await call('POST', '/api/auth/login', {
        body: { student_id: studentId, password: PASSWORD },
    });
    return res.json.ok ? res.json.data.token : null;
}

function step(n, title, result) {
    const body = result.json;
    const tail = body.ok ? JSON.stringify(body.data).slice(0, 130) : JSON.stringify(body.error);
    console.log(`\n[${n}] ${title}\n    ${result.status}  ${tail}`);
    return body.ok ? body.data : null;
}

const run = async () => {
    console.log(`CampusBookHub API walkthrough against ${BASE}`);

    step(1, 'Health check', await call('GET', '/api/health'));

    const buyerToken = await login(BUYER);
    if (!buyerToken) throw new Error('login failed - did you run npm run db:seed?');
    const buyer = step(2, `Log in as ${BUYER} with a PolyU student id (an e-mail works too)`,
        await call('GET', '/api/auth/me', { token: buyerToken }));

    const catalog = step(3, 'Browse COMP3421, filtered and sorted by price',
        await call('GET', '/api/listings?course_code=comp3421&sort=price_asc'));
    for (const i of catalog.items) console.log(`    #${i.id}  ${i.title}  HK$${i.price}  (${i.seller_name})`);

    const open = (await call('GET', '/api/listings?status=available&type=notes')).json.data.items
        .find((i) => i.seller_id !== buyer.user.id);
    if (!open) throw new Error('every seeded listing is sold - reseed with: npm run db:seed');

    const created = step(4, `Order listing #${open.id}: the server copies the price itself`,
        await call('POST', '/api/orders', {
            token: buyerToken,
            body: { listing_id: open.id, meetup_location: 'PolyU Library, 3/F', meetup_time: '2026-11-20 15:00' },
        }));

    step(5, 'Pay  ->  pending_meetup',
        await call('PATCH', `/api/orders/${created.order.id}`, { token: buyerToken, body: { action: 'pay' } }));

    step(6, 'Confirm the hand-over  ->  completed',
        await call('PATCH', `/api/orders/${created.order.id}`, { token: buyerToken, body: { action: 'confirm' } }));

    const after = await call('GET', `/api/listings/${open.id}`);
    console.log(`\n[7] Listing status is now "${after.json.data.listing.status}" without any client write`);

    const sellerId = SEED_ACCOUNTS[created.order.seller_id];
    const sellerToken = await login(sellerId);
    const notes = (await call('GET', '/api/notifications', { token: sellerToken })).json.data;
    console.log(`\n[8] Seller ${sellerId} was notified (unread ${notes.unread_count})`);
    for (const n of notes.items.slice(0, 3)) console.log(`    - ${n.title}: ${n.body.replace(/\s+/g, ' ').slice(0, 70)}`);

    // The matching engine: find a wanted request (any seed account) that actually
    // produced matches, so this step shows real scores rather than an empty list.
    console.log('\n[9] Two-way matching engine');
    // Demo account that has a seeded wanted request with matches. Keeping the
    // number of logins low matters: /api/auth/login is rate limited to 10 per 15
    // minutes per IP, which is a feature, not a bug.
    let shown = false;
    for (const account of ['23112233', '22104455', '23045678']) {
        const token = await login(account);
        if (!token) continue;
        const me = (await call('GET', '/api/auth/me', { token })).json.data.user;
        // /api/wanted is the public board, so keep only this account's own requests:
        // /api/matches is owner-only and answers 403 for anyone else's.
        const wanted = (await call('GET', '/api/wanted', { token })).json.data.items
            .filter((w) => w.buyer_id === me.id);
        for (const w of wanted) {
            const res = await call('GET', `/api/matches/${w.id}`, { token });
            const m = res.json.ok ? res.json.data : { items: [] };
            if (!m.items.length) continue;
            console.log(`    wanted #${w.id} "${w.title}" (${w.course_code}, budget HK$${w.max_price})`);
            for (const item of m.items.slice(0, 3)) {
                console.log(`      ${(item.score * 100).toFixed(0)}%  #${item.id}  ${item.title}  HK$${item.price}`);
            }
            shown = true;
            break;
        }
        if (shown) break;
    }
    if (!shown) console.log('    no match for this account - reseed the database.');
    console.log('\nDone. Every call above went through HTTP, not the database file.');
};

run().catch((err) => {
    console.error('\nwalkthrough failed:', err.message);
    process.exit(1);
});
