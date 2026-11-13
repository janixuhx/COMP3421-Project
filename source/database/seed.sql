-- CampusBookHub - seed data for demonstration and marking.
-- Every account uses the password  Campus@2026  (see README.md).
-- Ids are explicit so links and report screenshots stay stable across reseeds.

PRAGMA foreign_keys = OFF;

DELETE FROM notifications;
DELETE FROM matches;
DELETE FROM orders;
DELETE FROM wanted_requests;
DELETE FROM listings;
DELETE FROM users;

PRAGMA foreign_keys = ON;

-- Users -----------------------------------------------------------------------
INSERT INTO users (id, student_id, name, email, password_hash, role, created_at) VALUES
(1, '24130117', 'Wang Yanzhen',  '24130117@connect.polyu.hk',
 '$2b$10$cQxHqIzHY05yl2ada6wEceZeRvDbTIFKRyYpkx.XbqpT/Z60/6GL6', 'student', '2026-10-20 09:00:00'),
(2, '24099052', 'Zhang Shuyuan', '24099052@connect.polyu.hk',
 '$2b$10$cQxHqIzHY05yl2ada6wEceZeRvDbTIFKRyYpkx.XbqpT/Z60/6GL6', 'student', '2026-10-20 09:05:00'),
(3, '23045678', 'Chan Ka Ming',  '23045678@connect.polyu.hk',
 '$2b$10$cQxHqIzHY05yl2ada6wEceZeRvDbTIFKRyYpkx.XbqpT/Z60/6GL6', 'student', '2026-10-21 10:00:00'),
(4, '23112233', 'Li Wing Sze',   '23112233@connect.polyu.hk',
 '$2b$10$cQxHqIzHY05yl2ada6wEceZeRvDbTIFKRyYpkx.XbqpT/Z60/6GL6', 'student', '2026-10-22 14:00:00'),
(5, '22104455', 'Ho Chun Hei',   '22104455@connect.polyu.hk',
 '$2b$10$cQxHqIzHY05yl2ada6wEceZeRvDbTIFKRyYpkx.XbqpT/Z60/6GL6', 'student', '2026-10-23 16:00:00');

-- Listings --------------------------------------------------------------------
INSERT INTO listings
(id, seller_id, type, title, course_code, department, major, condition, format, price,
 description, image_path, status, created_at, updated_at) VALUES
(1, 1, 'textbook', 'Linear Algebra Done Right (4th edition)', 'AMA2111', 'AMA', 'Data Science',
 'like_new', NULL, 180,
 'Bought in semester 1. No highlights except chapter 3, cover clean.', NULL, 'available',
 '2026-10-25 11:00:00', '2026-10-25 11:00:00'),
(2, 1, 'notes', 'COMP3421 Lecture Notes 2026 (handwritten)', 'COMP3421', 'COMP', 'Computer Science',
 NULL, 'handwritten', 120,
 'All 12 chapters, includes the WebSocket demo notes and exam hints from the last tutorial.', NULL, 'available',
 '2026-10-25 11:10:00', '2026-10-25 11:10:00'),
(3, 3, 'textbook', 'Introduction to Algorithms (CLRS 4th edition)', 'COMP3401', 'COMP', 'Computer Science',
 'used', NULL, 250,
 'Some pencil marks in part II. Spine intact, no missing pages.', NULL, 'available',
 '2026-10-26 09:30:00', '2026-10-26 09:30:00'),
(4, 4, 'notes', 'COMP2011 Data Structures revision pack (printed)', 'COMP2011', 'COMP', 'Computer Science',
 NULL, 'printed', 75,
 'Printed slides with my own summaries of AVL trees and hashing, 40 pages.', NULL, 'available',
 '2026-10-26 15:00:00', '2026-10-26 15:00:00'),
(5, 5, 'textbook', 'Probability and Statistics for Engineering (9th edition)', 'AMA2260', 'AMA', 'Data Science',
 'brand_new', NULL, 320,
 'Still sealed, bought an extra copy by mistake.', NULL, 'available',
 '2026-10-27 10:20:00', '2026-10-27 10:20:00'),
(6, 2, 'textbook', 'Discrete Mathematics and Its Applications (8th edition)', 'COMP2411', 'COMP', 'Data Science',
 'like_new', NULL, 200,
 'Used for one semester, bookmark included. No writing inside.', NULL, 'available',
 '2026-10-27 14:45:00', '2026-10-27 14:45:00'),
(7, 3, 'notes', 'COMP2411 Tutorial Solutions (digital PDF)', 'COMP2411', 'COMP', 'Computer Science',
 NULL, 'digital', 60,
 'All 10 tutorial solution sets plus midterm review, sent by email after payment.', NULL, 'available',
 '2026-10-28 09:15:00', '2026-10-28 09:15:00'),
(8, 4, 'textbook', 'Electric Circuits (Nilsson 11th edition)', 'EEE2101', 'EEE', 'Electrical Engineering',
 'used', NULL, 160,
 'Highlighting in the first four chapters, otherwise fine.', NULL, 'reserved',
 '2026-10-28 16:30:00', '2026-10-30 12:00:00'),
(9, 5, 'textbook', 'Database System Concepts (7th edition)', 'COMP3311', 'COMP', 'Computer Science',
 'like_new', NULL, 240,
 'Kept it for the project, minimal use, no marks.', NULL, 'sold',
 '2026-10-29 10:00:00', '2026-10-31 18:00:00'),
(10, 2, 'notes', 'COMP3421 Lab 1-6 answers (handwritten)', 'COMP3421', 'COMP', 'Data Science',
 NULL, 'handwritten', 90,
 'Every lab including the Express/SQLite one, with screenshots of the expected output.', NULL, 'available',
 '2026-10-30 20:00:00', '2026-10-30 20:00:00');

-- Wanted requests -------------------------------------------------------------
INSERT INTO wanted_requests
(id, buyer_id, type, title, course_code, department, major, max_price, description, status, created_at) VALUES
(1, 3, 'textbook', 'Looking for COMP3421 recommended textbook', 'COMP3421', 'COMP', 'Computer Science',
 200, 'Any edition is fine, prefer someone from the same tutorial group.', 'open', '2026-10-26 12:00:00'),
(2, 4, 'textbook', 'Wanted: AMA2111 Linear Algebra textbook', 'AMA2111', 'AMA', 'Data Science',
 220, 'Need it before the midterm, can meet at the library.', 'open', '2026-10-29 13:00:00'),
(3, 5, 'notes', 'Need COMP2011 printed revision notes', 'COMP2011', 'COMP', 'Computer Science',
 100, 'Printed preferred, digital is fine too.', 'open', '2026-10-30 09:30:00'),
(4, 1, 'textbook', 'COMP3311 Database textbook wanted', 'COMP3311', 'COMP', 'Computer Science',
 260, 'Buying for next semester, no rush.', 'open', '2026-10-31 19:00:00'),
(5, 3, 'notes', 'COMP3421 digital notes (already found)', 'COMP3421', 'COMP', 'Computer Science',
 130, 'Found a seller, closing this request.', 'closed', '2026-10-25 08:00:00');

-- Orders ----------------------------------------------------------------------
INSERT INTO orders
(id, listing_id, buyer_id, seller_id, price, status, meetup_location, meetup_time,
 cancel_reason, cancelled_by, created_at, updated_at) VALUES
(1, 8, 2, 4, 160, 'pending_meetup', 'PolyU Library entrance', '2026-11-06 15:00',
 NULL, NULL, '2026-10-30 10:00:00', '2026-10-30 12:00:00'),
(2, 9, 3, 5, 240, 'completed', 'M core lift lobby', '2026-10-31 17:30',
 NULL, NULL, '2026-10-29 12:00:00', '2026-10-31 18:00:00'),
(3, 7, 2, 3, 60, 'cancelled', 'Zoom (digital item)', NULL,
 'Seller sold it to someone else first.', 3, '2026-10-28 10:00:00', '2026-10-28 11:00:00');

-- Matches and notifications ---------------------------------------------------
-- Matches are NOT written here. They are produced by the matching engine itself
-- when the seed runs (see scripts/seed.js), so the demo data can never contain a
-- pair the engine would refuse: same course code and same listing type are hard
-- requirements, and hand-written rows drifted away from that rule.

INSERT INTO notifications (user_id, kind, title, body, link, is_read, created_at) VALUES
(4, 'match', 'A seller has what you asked for',
 'Linear Algebra Done Right (4th edition) (AMA2111) was just listed for HK$180.',
 '/item_details.html?id=1', 0, '2026-10-29 13:05:00'),
(1, 'match', 'Someone is looking for your item',
 'A student posted a wanted request for AMA2111: "Wanted: AMA2111 Linear Algebra textbook".',
 '/wanted_board.html?id=2', 0, '2026-10-29 13:05:00'),
(5, 'order', 'New order on your listing',
 'Chan Ka Ming ordered "Database System Concepts (7th edition)" for HK$240.',
 '/orders.html?id=2', 1, '2026-10-29 12:00:00'),
(4, 'order', 'New order on your listing',
 'Zhang Shuyuan ordered "Electric Circuits (Nilsson 11th edition)" for HK$160.',
 '/orders.html?id=1', 0, '2026-10-30 10:00:00'),
(2, 'order', 'Payment recorded',
 'Your payment of HK$160 for "Electric Circuits" is recorded. Agree on a meet-up point.',
 '/orders.html?id=1', 0, '2026-10-30 12:00:00');
