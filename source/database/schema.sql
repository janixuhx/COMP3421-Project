-- =============================================================================
-- CampusBookHub — database schema (SQLite 3)
-- COMP3421 Final Project 2026/27 · Group: WANG Yanzhen (24130117D) / Zhang Shuyuan (24099052D)
--
-- Six tables. Every constraint that protects data integrity lives here, so the
-- application cannot write an impossible row even if a route forgets a check.
-- Load order matters: schema.sql, then seed.sql.
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- users — one row per PolyU student. A user is both a buyer and a seller; the
-- role column only separates ordinary students from the admin account used for
-- moderation, it is not used to model the two market sides.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
                                     id            INTEGER PRIMARY KEY AUTOINCREMENT,
                                     student_id    TEXT    NOT NULL UNIQUE,          -- 8 digits, e.g. 24099052
                                     name          TEXT    NOT NULL,
                                     email         TEXT    NOT NULL UNIQUE,
                                     department    TEXT    NOT NULL,
                                     password_hash TEXT    NOT NULL,                 -- bcrypt, cost 10
                                     role          TEXT    NOT NULL DEFAULT 'student'
                                         CHECK (role IN ('student', 'admin')),
                                     created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- -----------------------------------------------------------------------------
-- listings — a textbook or a set of study notes offered for sale.
--
-- type decides which of the attribute groups is meaningful:
--   textbook -> condition (brand_new | like_new | used), language = NULL
--   notes    -> format (handwritten | printed | digital), language (en | zh | bilingual)
-- The groups that do not apply are stored as NULL, and a CHECK enforces that so
-- the browse filter can never return a half-tagged item.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS listings (
                                        id           INTEGER PRIMARY KEY AUTOINCREMENT,
                                        seller_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                        type         TEXT    NOT NULL CHECK (type IN ('textbook', 'notes')),
                                        title        TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
                                        course_code  TEXT    NOT NULL,                  -- e.g. COMP3421, ABCT1101
                                        department   TEXT    NOT NULL,                  -- e.g. COMP, EEE, MM
                                        major        TEXT,                              -- free text, e.g. Data Science
                                        condition    TEXT    CHECK (condition IN ('brand_new', 'like_new', 'used')),
                                        format       TEXT    CHECK (format IN ('handwritten', 'printed', 'digital')),
                                        language     TEXT    CHECK (language IN ('en', 'zh', 'bilingual')), -- 新增字段
                                        price        REAL    NOT NULL CHECK (price >= 0),
                                        description  TEXT,
                                        image_path   TEXT,                              -- relative path under /uploads
                                        status       TEXT    NOT NULL DEFAULT 'available'
                                            CHECK (status IN ('available', 'reserved', 'sold', 'removed')),
                                        created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
                                        updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    -- a textbook must carry a condition, notes must carry a format, never both
                                        CHECK (
                                            (type = 'textbook' AND condition IS NOT NULL AND format IS NULL) OR
                                            (type = 'notes'    AND format    IS NOT NULL AND condition IS NULL)
                                            )
);

CREATE INDEX IF NOT EXISTS idx_listings_course   ON listings(course_code);
CREATE INDEX IF NOT EXISTS idx_listings_department ON listings(department);
CREATE INDEX IF NOT EXISTS idx_listings_status   ON listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_seller   ON listings(seller_id);
CREATE INDEX IF NOT EXISTS idx_listings_language ON listings(language); -- 新增索引，加速筛选

-- -----------------------------------------------------------------------------
-- wanted_requests — the buy side. A student says what they are looking for;
-- the matching engine compares these against listings.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wanted_requests (
                                               id          INTEGER PRIMARY KEY AUTOINCREMENT,
                                               buyer_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                               type        TEXT    NOT NULL CHECK (type IN ('textbook', 'notes')),
                                               title       TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 120),
                                               course_code TEXT    NOT NULL,
                                               department  TEXT    NOT NULL,
                                               major       TEXT,
                                               max_price   REAL    CHECK (max_price >= 0),
                                               description TEXT,
                                               status      TEXT    NOT NULL DEFAULT 'open'
                                                   CHECK (status IN ('open', 'matched', 'closed')),
                                               created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_wanted_course ON wanted_requests(course_code);
CREATE INDEX IF NOT EXISTS idx_wanted_status ON wanted_requests(status);

-- -----------------------------------------------------------------------------
-- orders — the transaction between one buyer and one seller for one listing.
--
-- status is a state machine, enforced in two layers: this CHECK rejects unknown
-- values, and the server rejects transitions that are not on the allowed list
-- (see docs/state-machine.md). A listing can only be sold once, which the
-- partial unique index below guarantees at the storage level.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
                                      id              INTEGER PRIMARY KEY AUTOINCREMENT,
                                      listing_id      INTEGER NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
                                      buyer_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
                                      seller_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
                                      price           REAL    NOT NULL CHECK (price >= 0),   -- snapshot at order time
                                      status          TEXT    NOT NULL DEFAULT 'pending_payment'
                                          CHECK (status IN ('pending_payment', 'pending_meetup',
                                                            'completed', 'cancelled')),
                                      meetup_location TEXT,
                                      meetup_time     TEXT,
                                      cancel_reason   TEXT,
                                      cancelled_by    INTEGER REFERENCES users(id),
                                      created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
                                      updated_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    -- a buyer cannot order their own item
                                      CHECK (buyer_id <> seller_id)
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer  ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id);
CREATE INDEX IF NOT EXISTS idx_orders_listing ON orders(listing_id);

-- one active order per listing: a cancelled order frees the item again, but a
-- pending or completed one blocks a second buyer from ordering the same copy.
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_one_active
    ON orders(listing_id) WHERE status <> 'cancelled';

-- -----------------------------------------------------------------------------
-- matches — the audit trail of the two-way matching engine.
--
-- One row per (listing, wanted_request) pair the engine decided to connect.
-- Keeping this table lets us show, in the demo and in the report, exactly which
-- pair triggered which notification, and it makes the engine idempotent: before
-- inserting, the server looks for an existing row so the same pair is never
-- announced twice.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matches (
                                       id          INTEGER PRIMARY KEY AUTOINCREMENT,
                                       listing_id  INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
                                       wanted_id   INTEGER NOT NULL REFERENCES wanted_requests(id) ON DELETE CASCADE,
                                       score       REAL    NOT NULL DEFAULT 0,     -- 0..1 relevance, ties broken by price
                                       created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
                                       UNIQUE (listing_id, wanted_id)
);

-- -----------------------------------------------------------------------------
-- notifications — in-app inbox. Written by the matching engine and by order
-- status changes; read by the dashboard.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
                                             id         INTEGER PRIMARY KEY AUTOINCREMENT,
                                             user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                                             kind       TEXT    NOT NULL CHECK (kind IN ('match', 'order', 'system')),
                                             title      TEXT    NOT NULL,
                                             body       TEXT,
                                             link       TEXT,                              -- relative page, e.g. /item_details.html?id=7
                                             is_read    INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
                                             created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);