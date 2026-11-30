-- Create tables:
CREATE TABLE app_user (
 user_ID INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 phone VARCHAR(16) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE,
 is_company boolean NOT NULL DEFAULT FALSE,
 is_private boolean NOT NULL DEFAULT FALSE,
 platform_currency DECIMAL(12, 2) NOT NULL DEFAULT 0 CHECK (platform_currency >= 0),
 password_hashed VARCHAR(255) NOT NULL
 );

CREATE TABLE item (
  item_id INT,
  user_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  company VARCHAR(255),
  description TEXT,
  CONSTRAINT pk_item PRIMARY KEY (item_id),
  CONSTRAINT fk_item_user FOREIGN KEY (user_id) REFERENCES app_user(user_id)
);

CREATE TABLE listing (
  listing_id INT,
  item_id INT NOT NULL,
  seller_id INT NOT NULL,
  asking_price DECIMAL(12, 2),
  asking_item VARCHAR(50),
  listing_date_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  end_time TIMESTAMPTZ,
  status VARCHAR(10) NOT NULL DEFAULT 'active',
  CONSTRAINT pk_listing PRIMARY KEY (listing_id),
  CONSTRAINT fk_listing_item FOREIGN KEY (item_id) REFERENCES item(item_id),
  CONSTRAINT fk_listing_seller FOREIGN KEY (seller_id) REFERENCES app_user(user_id),
  CONSTRAINT check_asking_price CHECK (asking_price >= 0),
  CONSTRAINT check_price_or_item CHECK (asking_price IS NOT NULL OR asking_item IS NOT NULL),
  CONSTRAINT check_end_time CHECK (end_time IS NULL OR end_time > listing_date_time),
  CONSTRAINT check_status CHECK (status IN ('active', 'sold', 'cancelled'))
);

CREATE TABLE offer (
 offer_id INT PRIMARY KEY,
 user_id INT NOT NULL REFERENCES app_user(user_id),
 listing_id INT NOT NULL REFERENCES listing(listing_id),
 item_id INT REFERENCES item(item_id),
 price DECIMAL(12, 2) CHECK (price >= 0),
 date_time TIMESTAMPTZ NOT NULL DEFAULT now(),
 CONSTRAINT check_if_offer_empty CHECK (item_id IS NOT NULL OR price IS NOT NULL)
);

CREATE TABLE transaction (
    transaction_id INT PRIMARY KEY,
    offer_id INT NOT NULL,
   
    -- Snapshot columns
    billing_name VARCHAR(255) NOT NULL,
    shipping_address_line1 VARCHAR(255) NOT NULL,
    shipping_city VARCHAR(100) NOT NULL,
    shipping_postal_code VARCHAR(20) NOT NULL,
   
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_transaction_offer FOREIGN KEY (offer_id) REFERENCES offer(offer_id)
);

CREATE TABLE review (
    review_id INT PRIMARY KEY,
    transaction_id INT NOT NULL,
    author_user_id INT NOT NULL,
    recipient_user_id INT NOT NULL,
    comment TEXT,
    rating INT NOT NULL,
   
    -- Constraints
    CONSTRAINT chk_rating_scale CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_review_transaction FOREIGN KEY (transaction_id) REFERENCES transaction(transaction_id),
    CONSTRAINT fk_review_author_appuser FOREIGN KEY (author_user_id) REFERENCES app_user(user_id),
    CONSTRAINT fk_review_recipient_appuser FOREIGN KEY (recipient_user_id) REFERENCES app_user(user_id)
);

CREATE TABLE event (
    event_id INT PRIMARY KEY,
    user_id INT NOT NULL,
    event_name VARCHAR(255),
    event_description TEXT,
    location VARCHAR(255),
    capacity INT NOT NULL,
    start_time TIMESTAMP,
    end_time TIMESTAMP,


    -- Constraints
    CONSTRAINT fk_event_appuser FOREIGN KEY (user_id) REFERENCES app_user(user_id)
);

CREATE TABLE event_registration (
    event_id INT NOT NULL,
    user_id INT NOT NULL,
    registration_time timestamp DEFAULT CURRENT_TIMESTAMP,


    -- Constraints
    CONSTRAINT pk_event_registration PRIMARY KEY (event_id, user_id),
    CONSTRAINT fk_registration_event FOREIGN KEY (event_id) REFERENCES event(event_id),
    CONSTRAINT fk_registration_appuser FOREIGN KEY (user_id) REFERENCES app_user(user_id)
);

INSERT INTO app_user (user_id, name, phone, email, is_company, is_private, platform_currency, password_hashed)
OVERRIDING SYSTEM VALUE
VALUES (12, 'Garrik',  '555-555-0101', 'garrik@example.com',  FALSE, FALSE,   100.00, '$2b$10$qoxbRAf7UPTCR54rszRIUuBWrP5YwBcmAjcXSuWX9Sj1iDDz/N2qG'),
       (13, 'Danny',   '555-555-0102', 'danny@example.com',   FALSE, FALSE,   150.00, '$2b$10$ImqbfnD/Dslj1i67TeaanOJzJP2S4h1lpLCzVGhiO4xAjXsorFT8C'),
       (14, 'Jason',   '555-555-0102', 'jason@example.com',   FALSE, FALSE,   200.00, '$2b$10$cK6l7RA.1OvwoJjXtMK4ieKnqwUUqf.q3QlPaFWa5Ly.daTCuMQV.'),
       (15, 'Bob',     '555-555-0102', 'bob@example.com',     FALSE, FALSE,   250.00, '$2b$10$hxcR2HUwhRqa./UIs3zB6ei13oi6o1TlblBHGDgBJgddjK5yDPt.i'),
       (16, 'John',    '555-555-0102', 'john@example.com',    FALSE, FALSE,  1000.00, '$2b$10$/cdzmc6qlE8Xvb0PA4jnyO3Mnqur2qANwMubl62hTT.K7lI0EUXaq'),
       (17, 'Stanley', '555-555-0102', 'stanley@example.com', FALSE, FALSE,  2000.00, '$2b$10$UwGBjOOVUsNOkOvGH6AKlOW0S0cZRrfEiXMQi9lyoYh7kXqRZGMpi'),
       (18, 'Alex',    '555-555-0102', 'alex@example.com',    FALSE, FALSE,   750.00, '$2b$10$/W.ZUWAXLQ1yugPQvVE8u.pS8JzITqp1Co3UcUHirC4jdeRWDJ//e'),
       (19, 'Jacob',   '555-555-0102', 'jacob@example.com',   FALSE, FALSE, 15000.00, '$2b$10$Sx.7o18msOAsxMcB6U46gOld2i061fWqw/SSiKE0.WdonaloXT6m2'),
       (20, 'Nelson',  '555-555-0102', 'nelson@example.com',  FALSE, FALSE,    30.00, '$2b$10$7yrMEUPINrLu57isu7KP3ea55u4TTJHJOnq685iFyay4XMIUY.y4W'),
       (21, 'Thomas',  '555-555-0102', 'thomas@example.com',  FALSE, FALSE,  1000.00, '$2b$10$/C3/HhqJBPPmh22Hx/8yYehjq43FtRpi2sco2BrGh.NHSYxC4tRMy');

INSERT INTO item (item_id, user_id, name, company, description)
VALUES (1, 12, 'Polaroid Camera', 'Polaroid', 'Type: camera; Color: white; Model: SX-70'),
       (2, 18, 'Game Boy Color', 'Nintendo', 'Type: console; Color: teal; Model: CGB-001'),
       (3, 19, 'Canon Camera', 'Canon', 'Type: camera; Color: black; Model: EOS R100'),
       (4, 12, 'Abbey Road Vinyl', 'Apple Records', 'Type: vinyl; Genre: rock; Maker: The Beatles'),
       (5, 13, 'Pikachu card', 'Nintendo', 'Type: TCG; Year Released: 2001'),
       (6, 14, 'Knife skin', 'Valve', 'Type: digital skin; Game: CS2; Weapon: Knife'),
       (7, 15, 'Sony Headphones', 'Sony', 'Type: headphones; Color: black;'),
       (8, 16, 'NES Console', 'Nintendo', 'Type: console; Color: gray; Model: NES-001; Includes two controllers'),
       (9, 17, 'Hatsune Miku Figurine', 'Good Smile Company', 'Type: figurine; Genre: vocaloid; Condition: loose, complete'),
       (10, 20, 'GTX 1080 Ti', 'NVIDIA', 'Type: computer part; Color: silver; Condition: New');

INSERT INTO listing (listing_id, item_id, seller_id, asking_price, asking_item, listing_date_time, end_time, status)
VALUES (16, 1, 21, 60.00, NULL, '2026-09-10 10:00:00', NULL, 'sold'),
       (17, 3, 15, 300.00, NULL, '2026-09-12 12:30:00', NULL, 'sold'),
       (18, 4, 17,  35.00, NULL, '2026-09-15 15:00:00', NULL, 'sold'),
       (19, 7, 12,  90.00, NULL, '2026-09-18 18:20:00', NULL, 'sold'),
       (20, 8, 20, 120.00, NULL, '2026-09-20 11:10:00', NULL, 'sold'),
       (21, 9, 16,  80.00, NULL, '2026-09-24 14:45:00', NULL, 'sold'),
       (22, 3, 21, 350.00, NULL, '2026-09-28 10:30:00', NULL, 'sold'),   
       (23, 2, 13, NULL, 'Any Pokemon card', '2026-10-02 16:00:00', NULL, 'sold'),
       (24, 6, 19, 400.00, NULL, '2026-10-05 13:15:00', NULL, 'sold'),
       (25, 10, 14, 200.00, NULL, '2026-10-08 09:00:00', NULL, 'sold'),
       (26, 4, 12,  50.00, NULL, '2026-10-20 19:30:00', NULL, 'cancelled'),
       (27, 8, 16, NULL,   'Sega Genesis console', '2026-10-25 17:00:00', NULL, 'active'),
       (28, 6, 14, 450.00, NULL, '2026-10-30 12:00:00', '2026-12-01 23:59:00', 'active'),
       (29, 9, 17,  95.00, NULL, '2026-11-01 09:30:00', NULL, 'active'),
       (30, 10 , 20, 150.00, 'RTX 3060 or cash', '2026-11-03 20:15:00', '2026-12-15 23:59:00', 'active');

INSERT INTO offer (offer_id, user_id, listing_id, item_id, price, date_time) 
VALUES (1, 12, 16, NULL,  60.00, '2026-09-11 14:30:00'),
       (2, 21, 17, NULL, 300.00, '2026-09-13 09:45:00'),
       (3, 12, 18, NULL,  35.00, '2026-09-16 19:10:00'),
       (4, 15, 19, NULL,  90.00, '2026-09-19 08:20:00'),
       (5, 16, 20, NULL, 120.00, '2026-09-21 21:05:00'),
       (6, 17, 21, NULL,  80.00, '2026-09-25 12:40:00'),
       (7, 19, 22, NULL, 350.00, '2026-09-29 10:15:00'),
       (8, 18, 23,    5,   NULL, '2026-10-03 17:50:00'),
       (9, 14, 24, NULL, 400.00, '2026-10-06 11:35:00'),
       (10, 20, 25, NULL, 200.00, '2026-10-09 15:25:00'),
       (11, 13, 16, NULL,  50.00, '2026-09-10 18:00:00'), 
       (12, 18, 27,    2,  20.00, '2026-10-27 13:20:00'), 
       (13, 19, 28, NULL, 420.00, '2026-11-01 16:45:00'),   
       (14, 16, 29, NULL,  85.00, '2026-11-02 09:55:00'),   
       (15, 21, 30, NULL, 140.00, '2026-11-04 18:05:00');

INSERT INTO transaction (transaction_id, offer_id, billing_name, shipping_address_line1, shipping_city, shipping_postal_code, created_at) VALUES
(1,  1, 'Garrik',   '412 Bedford Ave Apt 3B',   'Brooklyn',    '11211', '2026-09-12 10:05:00'),
(2,  2, 'Thomas',   '88 Hudson St',             'Jersey City', '07302', '2026-09-14 17:30:00'),
(3,  3, 'Garrik',   '412 Bedford Ave Apt 3B',   'Brooklyn',    '11211', '2026-09-17 12:10:00'),
(4,  4, 'Bob',      '150 W 28th St',            'New York',    '10001', '2026-09-20 09:40:00'),
(5,  5, 'John',     '301 Court St',             'Brooklyn',    '11231', '2026-09-22 19:15:00'),
(6,  6, 'Stanley',  '25-14 31st Ave',           'Astoria',     '11106', '2026-09-26 14:00:00'),
(7,  7, 'Jacob',    '742 Flushing Ave',         'Brooklyn',    '11206', '2026-09-30 11:25:00'),
(8,  8, 'Alex',     '19 Orchard St Apt 5',      'New York',    '10002', '2026-10-04 16:50:00'),
(9,  9, 'Jason',    '60 Wythe Ave',             'Brooklyn',    '11249', '2026-10-07 13:35:00'),
(10, 10, 'Nelson',   '1200 Atlantic Ave Unit 2', 'Brooklyn',    '11216', '2026-10-10 20:20:00');

INSERT INTO review (review_id, transaction_id, author_user_id, recipient_user_id, comment, rating) VALUES
( 1,  1, 12, 21, 'Polaroid works great and arrived well packed.', 5),
( 2,  2, 21, 15, 'Canon camera was as described. Shipping was a little slow.', 4),
( 3,  3, 12, 17, 'Vinyl was in great condition and shipped fast.', 5),
( 4,  4, 15, 12, 'Headphones sound great and were exactly as listed.', 5),
( 5,  5, 16, 20, 'NES works, but one controller was more worn than the photos showed.', 3),
( 6,  6, 17, 16, 'Figurine was complete and well protected. Quick replies.', 4),
( 7,  7, 19, 21, 'Camera is in excellent shape. Would buy from Thomas again.', 5),
( 8,  8, 18, 13, 'Smooth trade. The Game Boy works fine and the screen is clean.', 4),
( 9,  9, 14, 19, 'Skin transfer was instant and the seller was easy to reach.', 5),
(10, 10, 20, 14, 'Shipping was slow and the box arrived dented.', 2);

INSERT INTO event (event_id, user_id, location, capacity, start_time, end_time) VALUES
(1, 12, 'Central Park', 150, '2026-12-01 10:00:00', '2026-12-01 14:00:00'),
(2, 13, '6 Metrotech 10th Floor', 500, '2026-12-05 09:00:00', '2026-12-05 18:00:00'),
(3, 14, 'Washington Square Park', 50, '2026-12-10 18:30:00', '2026-12-10 21:00:00'),
(4, 12, 'Danny''s house', 100, '2026-12-12 13:00:00', '2026-12-12 17:00:00'),
(5, 15, 'NYU MakerSpace', 30, '2026-12-15 15:00:00', '2026-12-15 16:30:00'),
(6, 16, 'NYU MakerGarbage', 30, '2026-12-20 19:00:00', '2026-12-20 23:30:00'),
(7, 17, 'Grand Canyon', 200, '2026-12-22 08:00:00', '2026-12-22 12:00:00'),
(8, 18, 'Yellowstone Grand Park', 200, '2026-12-28 17:00:00', '2026-12-28 20:00:00'),
(9, 19, 'Arizona State University', 250, '2027-01-05 10:00:00', '2027-01-05 12:00:00'),
(10, 20, 'Florida State University', 20, '2027-01-10 14:00:00', '2027-01-10 16:00:00');

INSERT INTO event_registration (event_id, user_id) VALUES
(1, 13),
(1, 14),
(1, 15),
(2, 16),
(2, 17),
(3, 12),
(3, 18),
(4, 19),
(5, 20),
(6, 21);

-- Also just realized that for the tables (except app_user because we did it in the beginning), 
-- we were inserting ids explicitely when supabase will generate the ids for us, 
-- so the primary keys of all tables need to have generated keys with GENERATED BY DEFAULT AS IDENTITY

ALTER TABLE app_user ALTER COLUMN user_id RESTART WITH 22;

ALTER TABLE item ALTER COLUMN item_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 11);

ALTER TABLE listing ALTER COLUMN listing_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 31);

ALTER TABLE offer ALTER COLUMN offer_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 16);

ALTER TABLE review ALTER COLUMN review_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 11);

ALTER TABLE event ALTER COLUMN event_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 11);

ALTER TABLE transaction ALTER COLUMN transaction_id ADD GENERATED BY DEFAULT AS IDENTITY (START WITH 12);

-- Retrieve data:
-- Selecting from app_user
PREPARE select_user(INT) AS
   SELECT u.user_id, u.name, u.phone, u.email, u.is_company, u.is_private, u.platform_currency,
          AVG(r.rating) AS avg_rating
   FROM app_user u
   LEFT JOIN review r
   ON r.recipient_user_id = u.user_id
   WHERE u.user_id = $1
   GROUP BY u.user_id;


PREPARE select_login(VARCHAR) AS
   SELECT user_id, password_hashed
   FROM app_user
   WHERE email = $1;

-- Selecting from events
PREPARE select_upcoming AS
   SELECT * FROM event WHERE start_time > NOW();


PREPARE select_one_event(INT) AS
   SELECT * FROM event WHERE event_id = $1;


PREPARE search_events(VARCHAR) AS
   SELECT event_id, location, start_time, end_time
   FROM event
   WHERE (event_name ILIKE $1 OR event_description ILIKE $1 OR location ILIKE $1)
   AND start_time > now()
   ORDER BY start_time;

-- Selecting from event registration
PREPARE select_attendee_count(INT) AS
   SELECT COUNT(*) AS attendee_count
   FROM event_registration
   WHERE event_id = $1;

-- Selecting from item
PREPARE select_inventory(INT) AS
   SELECT * FROM item WHERE user_id = $1;

-- Selecting from listing
PREPARE select_active_listings(INT) AS
   SELECT l.*, i.name AS item_name
   FROM listing l
   INNER JOIN item i
   ON i.item_id = l.item_id
   WHERE l.status = 'active'
   AND seller_id = $1;

PREPARE select_all_active_listings AS
   SELECT l.listing_id, l.asking_price, l.asking_item, l.listing_date_time,
          i.name AS item_name,
          u.name AS seller_name
   FROM listing l
   INNER JOIN item i
   ON i.item_id = l.item_id
   INNER JOIN app_user u
   ON u.user_id = l.seller_id
   WHERE l.status = 'active'
   ORDER BY l.listing_date_time DESC;

PREPARE select_one_listing(INT) AS
   SELECT * FROM listing WHERE listing_id = $1;

-- Selecting from offer
PREPARE select_cart(INT) AS
   SELECT o.offer_id, o.price, l.listing_id, l.asking_price, asked.name AS receive_item, offered.name AS give_item
   FROM offer o
   INNER JOIN listing l
   ON l.listing_id = o.listing_id
   INNER JOIN item asked
   ON asked.item_id = l.item_id
   LEFT JOIN item offered
   ON offered.item_id = o.item_id
   LEFT JOIN transaction t
   ON t.offer_id = o.offer_id
   WHERE o.user_id = $1 AND t.transaction_id IS NULL;

-- Selecting from review
PREPARE select_reviews(INT) AS
   SELECT r.*, a.name AS author_name
   FROM review r
   INNER JOIN app_user a
   ON a.user_id = r.author_user_id
   WHERE r.recipient_user_id = $1;

-- Selecting from transaction
PREPARE select_transaction(INT) AS
   SELECT *
   FROM transaction
   WHERE transaction_id = $1;

-- Add data:
-- Inserting a new app_user
PREPARE insert_user(VARCHAR, VARCHAR, VARCHAR, VARCHAR) AS
   INSERT INTO app_user(name, phone, email, password_hashed)
   VALUES ($1, $2, $3, $4);

-- Inserting a new event
PREPARE insert_event(INT,VARCHAR, INT, TIMESTAMP, TIMESTAMP, VARCHAR, TEXT) AS
   INSERT INTO event(user_id, location, capacity, start_time, end_time, event_name, event_description)
   VALUES ($1, $2, $3, $4, $5, $6, $7);
  
-- Registering a new attendee for an event
PREPARE register(INT, INT) AS
   INSERT INTO event_registration(event_id, user_id, registration_time)
   VALUES ($1, $2, NOW());

-- Inserting a new item
PREPARE insert_item(INT, VARCHAR, VARCHAR, VARCHAR) AS
   INSERT INTO item(user_id, name, company, description)
   VALUES ($1, $2, $3, $4);

-- Inserting a new listing
PREPARE insert_listing(INT, INT, NUMERIC, VARCHAR, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR) AS
   INSERT INTO listing(item_id, seller_id, asking_price, asking_item, listing_date_time, end_time, status)
   VALUES ($1, $2, $3, $4, $5, $6, $7);

-- Inserting a new offer
PREPARE insert_offer(INT, INT, INT, DECIMAL) AS
   INSERT INTO offer(user_id, listing_id, item_id, price)
   VALUES ($1, $2, $3, $4);

-- Inserting a review
PREPARE insert_review(INT, INT, INT, TEXT, INT) AS
   INSERT INTO review(transaction_id, author_user_id, recipient_user_id, comment, rating)
   VALUES ($1, $2, $3, $4, $5);
-- Inserting a transaction
PREPARE insert_transaction(INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR) AS
   INSERT INTO transaction (offer_id, billing_name, shipping_address_line1,
                           shipping_city, shipping_postal_code)
   VALUES ($1, $2, $3, $4, $5);

-- Update data:
-- Updating a user
PREPARE update_user(INT, VARCHAR, VARCHAR, VARCHAR) AS
   UPDATE app_user
   SET name = $2, phone = $3, email = $4
   WHERE user_id = $1;

PREPARE update_balance(INT, DECIMAL) AS
   UPDATE app_user
   SET platform_currency = platform_currency + $2
   WHERE user_id = $1;

-- Updating an event
PREPARE update_event(INT, INT, VARCHAR, INT, TIMESTAMP, TIMESTAMP, VARCHAR, TEXT) AS
   UPDATE event
   SET user_id = $2,
       location = $3,
       capacity = $4,
       start_time = $5,
       end_time = $6,
       event_name = $7,
       event_description = $8
   WHERE event_id = $1
   AND user_id = $2;

-- Updating item
PREPARE update_owner(INT, INT) AS
   UPDATE item
   SET user_id = $2
   WHERE item_id = $1;

-- Updating listing
PREPARE update_status_price(INT, INT, VARCHAR, NUMERIC) AS
   UPDATE listing
   SET status = $3, asking_price = $4
   WHERE listing_id = $1 AND seller_id = $2;

-- Delete data:
-- Deleting an event
PREPARE delete_event(INT, INT) AS
   DELETE FROM event
   WHERE event_id = $1
   AND user_id = $2;

-- Deleting an event registration
PREPARE unregister(INT, INT) AS
   DELETE FROM event_registration
   WHERE event_id = $1 AND user_id = $2;

-- Deleting an item
PREPARE delete_item(INT, INT) AS
   DELETE FROM item
   WHERE item_id = $1
   AND user_id = $2;

-- Deleting a listing
PREPARE delete_listing(INT, INT) AS
   DELETE FROM listing
   WHERE listing_id = $1 AND seller_id = $2;

-- Deleting an offer
PREPARE delete_offer(INT, INT) AS
   DELETE FROM offer
   WHERE offer_id = $1
   AND user_id = $2;

-- Deleting a review
PREPARE delete_review(INT, INT) AS
   DELETE FROM review
   WHERE review_id = $1
   AND author_user_id = $2;

-- Advanced SQL: Function/Stored Procedure for Seller Accepting Offer & Generating Transaction
CREATE OR REPLACE FUNCTION accept_offer_and_transact(
    p_offer_id               INT,
    p_seller_id              INT,
    p_billing_name           VARCHAR(255),
    p_shipping_address_line1 VARCHAR(255),
    p_shipping_city          VARCHAR(100),
    p_shipping_postal_code   VARCHAR(20)
) RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_listing_id       INT;
    v_listed_item_id   INT;
    v_actual_seller_id INT;
    v_listing_status   VARCHAR(10);
    
    v_buyer_id         INT;
    v_traded_item_id   INT;
    v_offer_price      DECIMAL(12, 2);
    
    v_buyer_balance    DECIMAL(12, 2);
    v_new_tx_id        INT;
BEGIN
    -- =========================================================================
    -- 1. LOCK & FETCH OFFER & LISTING DETAILS
    -- =========================================================================
    SELECT 
        o.user_id, o.listing_id, o.item_id, o.price,
        l.item_id, l.seller_id, l.status
    INTO 
        v_buyer_id, v_listing_id, v_traded_item_id, v_offer_price,
        v_listed_item_id, v_actual_seller_id, v_listing_status
    FROM offer o
    JOIN listing l ON o.listing_id = l.listing_id
    WHERE o.offer_id = p_offer_id
    FOR UPDATE OF l; -- Lock listing row to block concurrent checkouts

    -- Check if offer or listing exists
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer ID % not found.', p_offer_id;
    END IF;

    -- Verify the seller attempting to accept is the actual seller of the listing
    IF v_actual_seller_id <> p_seller_id THEN
        RAISE EXCEPTION 'Unauthorized: User % is not the owner of listing %.', p_seller_id, v_listing_id;
    END IF;

    -- Verify listing is active
    IF v_listing_status <> 'active' THEN
        RAISE EXCEPTION 'Listing % is no longer active (Current status: %).', v_listing_id, v_listing_status;
    END IF;

    -- Verify buyer is not the seller
    IF v_buyer_id = p_seller_id THEN
        RAISE EXCEPTION 'Invalid transaction: Seller cannot accept their own offer.';
    END IF;

    -- =========================================================================
    -- 2. LOCK USERS IN ORDERED SEQUENCE (DEADLOCK PREVENTION)
    -- =========================================================================
    -- Locking users in ascending order of user_id prevents cross-deadlocks when 
    -- multiple transactions involving the same users run concurrently.
    PERFORM user_id 
    FROM app_user 
    WHERE user_id IN (v_buyer_id, p_seller_id)
    ORDER BY user_id 
    FOR UPDATE;

    -- =========================================================================
    -- 3. FINANCIAL BALANCE CHECK & CURRENCY TRANSFER
    -- =========================================================================
    IF v_offer_price IS NOT NULL AND v_offer_price > 0 THEN
        SELECT platform_currency INTO v_buyer_balance
        FROM app_user
        WHERE user_id = v_buyer_id;

        IF v_buyer_balance < v_offer_price THEN
            RAISE EXCEPTION 'Transaction failed: Buyer (ID %) has insufficient currency balance (Required: %, Available: %).',
                v_buyer_id, v_offer_price, v_buyer_balance;
        END IF;

        -- Deduct from buyer
        UPDATE app_user
        SET platform_currency = platform_currency - v_offer_price
        WHERE user_id = v_buyer_id;

        -- Credit to seller
        UPDATE app_user
        SET platform_currency = platform_currency + v_offer_price
        WHERE user_id = p_seller_id;
    END IF;

    -- =========================================================================
    -- 4. ITEM OWNERSHIP TRANSFERS
    -- =========================================================================
    -- Transfer primary listed item from Seller to Buyer
    UPDATE item
    SET user_id = v_buyer_id
    WHERE item_id = v_listed_item_id;

    -- If offer included a trade item, transfer trade item from Buyer to Seller
    IF v_traded_item_id IS NOT NULL THEN
        UPDATE item
        SET user_id = p_seller_id
        WHERE item_id = v_traded_item_id;
    END IF;

    -- =========================================================================
    -- 5. UPDATE LISTING & OFFER STATUSES
    -- =========================================================================
    UPDATE listing
    SET status = 'sold',
        end_time = NOW()
    WHERE listing_id = v_listing_id;

    -- =========================================================================
    -- 6. RECORD TRANSACTION & RETRIEVE GENERATED ID
    -- =========================================================================
    INSERT INTO transaction (
        offer_id,
        billing_name,
        shipping_address_line1,
        shipping_city,
        shipping_postal_code
    ) VALUES (
        p_offer_id,
        p_billing_name,
        p_shipping_address_line1,
        p_shipping_city,
        p_shipping_postal_code
    )
    RETURNING transaction_id INTO v_new_tx_id;

    RETURN v_new_tx_id;
END;
$$;