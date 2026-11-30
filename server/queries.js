// Every SQL statement the app runs.
//
// MS3: copied word for word from our Milestone 3 COMMANDS.sql (generated from
//      that file, so the text is identical). The app passes values as $1, $2, ...
// MS4: additional queries added while building the app, for data the MS3
//      queries don't return (e.g. offer status, names for display) or for
//      checks the app needs. MS3 queries are never edited; when a page needs
//      more, an MS4 query runs alongside the MS3 one.

const MS3 = {
  select_user: `
   SELECT u.user_id, u.name, u.phone, u.email, u.is_company, u.is_private, u.platform_currency,
          AVG(r.rating) AS avg_rating
   FROM app_user u
   LEFT JOIN review r
   ON r.recipient_user_id = u.user_id
   WHERE u.user_id = $1
   GROUP BY u.user_id`,

  select_login: `
   SELECT user_id, password_hashed
   FROM app_user
   WHERE email = $1`,

  select_upcoming: `
   SELECT * FROM event WHERE start_time > NOW()`,

  select_one_event: `
   SELECT * FROM event WHERE event_id = $1`,

  search_events: `
   SELECT event_id, location, start_time, end_time
   FROM event
   WHERE (event_name ILIKE $1 OR event_description ILIKE $1 OR location ILIKE $1)
   AND start_time > now()
   ORDER BY start_time`,

  select_attendee_count: `
   SELECT COUNT(*) AS attendee_count
   FROM event_registration
   WHERE event_id = $1`,

  select_inventory: `
   SELECT * FROM item WHERE user_id = $1`,

  select_active_listings: `
   SELECT l.*, i.name AS item_name
   FROM listing l
   INNER JOIN item i
   ON i.item_id = l.item_id
   WHERE l.status = 'active'
   AND seller_id = $1`,

  select_all_active_listings: `
   SELECT l.listing_id, l.asking_price, l.asking_item, l.listing_date_time,
          i.name AS item_name,
          u.name AS seller_name
   FROM listing l
   INNER JOIN item i
   ON i.item_id = l.item_id
   INNER JOIN app_user u
   ON u.user_id = l.seller_id
   WHERE l.status = 'active'
   ORDER BY l.listing_date_time DESC`,

  select_one_listing: `
   SELECT * FROM listing WHERE listing_id = $1`,

  select_cart: `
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
   WHERE o.user_id = $1 AND t.transaction_id IS NULL`,

  select_reviews: `
   SELECT r.*, a.name AS author_name
   FROM review r
   INNER JOIN app_user a
   ON a.user_id = r.author_user_id
   WHERE r.recipient_user_id = $1`,

  select_transaction: `
   SELECT *
   FROM transaction
   WHERE transaction_id = $1`,

  insert_user: `
   INSERT INTO app_user(name, phone, email, password_hashed)
   VALUES ($1, $2, $3, $4)`,

  insert_event: `
   INSERT INTO event(user_id, location, capacity, start_time, end_time, event_name, event_description)
   VALUES ($1, $2, $3, $4, $5, $6, $7)`,

  register: `
   INSERT INTO event_registration(event_id, user_id, registration_time)
   VALUES ($1, $2, NOW())`,

  insert_item: `
   INSERT INTO item(user_id, name, company, description)
   VALUES ($1, $2, $3, $4)`,

  insert_listing: `
   INSERT INTO listing(item_id, seller_id, asking_price, asking_item, listing_date_time, end_time, status)
   VALUES ($1, $2, $3, $4, $5, $6, $7)`,

  insert_offer: `
   INSERT INTO offer(user_id, listing_id, item_id, price)
   VALUES ($1, $2, $3, $4)`,

  insert_review: `
   INSERT INTO review(transaction_id, author_user_id, recipient_user_id, comment, rating)
   VALUES ($1, $2, $3, $4, $5)`,

  insert_transaction: `
   INSERT INTO transaction (offer_id, billing_name, shipping_address_line1,
                           shipping_city, shipping_postal_code)
   VALUES ($1, $2, $3, $4, $5)`,

  update_user: `
   UPDATE app_user
   SET name = $2, phone = $3, email = $4
   WHERE user_id = $1`,

  update_balance: `
   UPDATE app_user
   SET platform_currency = platform_currency + $2
   WHERE user_id = $1`,

  update_event: `
   UPDATE event
   SET user_id = $2,
       location = $3,
       capacity = $4,
       start_time = $5,
       end_time = $6,
       event_name = $7,
       event_description = $8
   WHERE event_id = $1
   AND user_id = $2`,

  update_owner: `
   UPDATE item
   SET user_id = $2
   WHERE item_id = $1`,

  update_status_price: `
   UPDATE listing
   SET status = $3, asking_price = $4
   WHERE listing_id = $1 AND seller_id = $2`,

  delete_event: `
   DELETE FROM event
   WHERE event_id = $1
   AND user_id = $2`,

  unregister: `
   DELETE FROM event_registration
   WHERE event_id = $1 AND user_id = $2`,

  delete_item: `
   DELETE FROM item
   WHERE item_id = $1
   AND user_id = $2`,

  delete_listing: `
   DELETE FROM listing
   WHERE listing_id = $1 AND seller_id = $2`,

  delete_offer: `
   DELETE FROM offer
   WHERE offer_id = $1
   AND user_id = $2`,

  delete_review: `
   DELETE FROM review
   WHERE review_id = $1
   AND author_user_id = $2`,
  // Advanced function from Milestone 3 (called, not redefined)
  accept_offer_and_transact: `
   SELECT accept_offer_and_transact($1, $2, $3, $4, $5, $6) AS transaction_id`,
};

const MS4 = {
  // ---- ids: the id generated by the INSERT just run on the same connection
  last_insert_id: `SELECT lastval() AS id`,

  // ---- accounts
  set_user_flags: `
   UPDATE app_user SET is_private = $2, is_company = $3 WHERE user_id = $1`,
  search_users: `
   SELECT u.user_id, u.name, AVG(r.rating) AS avg_rating
   FROM app_user u LEFT JOIN review r ON r.recipient_user_id = u.user_id
   WHERE u.name ILIKE $1
   GROUP BY u.user_id ORDER BY u.name`,
  user_names: `
   SELECT user_id, name FROM app_user WHERE user_id = ANY($1)`,

  // ---- items and listings
  item_details: `
   SELECT item_id, name, company, description FROM item WHERE item_id = $1`,
  listed_item_ids: `
   SELECT item_id FROM listing WHERE seller_id = $1 AND status = 'active'`,
  item_has_active_listing: `
   SELECT 1 FROM listing WHERE item_id = $1 AND status = 'active'`,
  owns_item: `
   SELECT 1 FROM item WHERE item_id = $1 AND user_id = $2`,
  search_listings: `
   SELECT l.listing_id, l.asking_price, l.asking_item, l.listing_date_time,
          i.name AS item_name, u.name AS seller_name
   FROM listing l
   INNER JOIN item i ON i.item_id = l.item_id
   INNER JOIN app_user u ON u.user_id = l.seller_id
   WHERE l.status = 'active'
     AND (i.name ILIKE $1 OR i.description ILIKE $1 OR l.asking_item ILIKE $1)
   ORDER BY l.listing_date_time DESC`,

  // ---- offers (offer.status is the one column added in Milestone 4)
  set_offer_accepted: `
   UPDATE offer SET status = 'accepted' WHERE offer_id = $1`,
  open_offer: `
   SELECT o.offer_id FROM offer o
   LEFT JOIN transaction t ON t.offer_id = o.offer_id
   WHERE o.user_id = $1 AND o.listing_id = $2 AND t.transaction_id IS NULL`,
  cart_status: `
   SELECT o.offer_id, o.status, l.status AS listing_status, l.seller_id, s.name AS seller_name
   FROM offer o
   JOIN listing l ON l.listing_id = o.listing_id
   JOIN app_user s ON s.user_id = l.seller_id
   WHERE o.user_id = $1`,
  offers_on_listing: `
   SELECT o.offer_id, o.price, o.status, o.date_time,
          b.user_id AS buyer_id, b.name AS buyer_name, ti.name AS trade_item_name
   FROM offer o
   JOIN listing l ON l.listing_id = o.listing_id
   JOIN app_user b ON b.user_id = o.user_id
   LEFT JOIN item ti ON ti.item_id = o.item_id
   LEFT JOIN transaction t ON t.offer_id = o.offer_id
   WHERE o.listing_id = $1 AND l.seller_id = $2 AND t.transaction_id IS NULL
   ORDER BY o.date_time DESC`,
  seller_decides_offer: `
   UPDATE offer o
   SET status = $3
   FROM listing l
   WHERE o.offer_id = $1 AND o.listing_id = l.listing_id
     AND l.seller_id = $2 AND l.status = 'active' AND o.status = 'pending'`,
  ready_to_checkout: `
   SELECT o.offer_id, l.seller_id, o.item_id AS trade_item_id
   FROM offer o
   JOIN listing l ON l.listing_id = o.listing_id
   LEFT JOIN transaction t ON t.offer_id = o.offer_id
   WHERE o.user_id = $1 AND o.status = 'accepted'
     AND l.status = 'active' AND t.transaction_id IS NULL`,

  // ---- orders and reviews
  my_orders: `
   SELECT t.transaction_id, t.created_at, o.price,
          i.name AS item_name, ti.name AS trade_item_name,
          CASE WHEN o.user_id = $1 THEN 'purchase' ELSE 'sale' END AS role,
          CASE WHEN o.user_id = $1 THEN s.name ELSE b.name END AS other_party
   FROM transaction t
   JOIN offer o ON o.offer_id = t.offer_id
   JOIN listing l ON l.listing_id = o.listing_id
   JOIN item i ON i.item_id = l.item_id
   LEFT JOIN item ti ON ti.item_id = o.item_id
   JOIN app_user b ON b.user_id = o.user_id
   JOIN app_user s ON s.user_id = l.seller_id
   WHERE o.user_id = $1 OR l.seller_id = $1
   ORDER BY t.created_at DESC`,
  transaction_parties: `
   SELECT o.price, o.user_id AS buyer_id, l.seller_id, l.listing_id,
          i.name AS item_name, ti.name AS trade_item_name,
          b.name AS buyer_name, b.email AS buyer_email,
          s.name AS seller_name, s.email AS seller_email
   FROM offer o
   JOIN listing l ON l.listing_id = o.listing_id
   JOIN item i ON i.item_id = l.item_id
   LEFT JOIN item ti ON ti.item_id = o.item_id
   JOIN app_user b ON b.user_id = o.user_id
   JOIN app_user s ON s.user_id = l.seller_id
   WHERE o.offer_id = $1`,
  review_for_transaction: `
   SELECT * FROM review WHERE transaction_id = $1`,

  // ---- events
  event_counts: `
   SELECT event_id, COUNT(*) AS attendee_count
   FROM event_registration WHERE event_id = ANY($1) GROUP BY event_id`,
  event_names: `
   SELECT event_id, event_name, capacity FROM event WHERE event_id = ANY($1)`,
  hosted_events: `
   SELECT * FROM event WHERE user_id = $1 ORDER BY start_time DESC`,
  event_attendees: `
   SELECT u.user_id, u.name
   FROM event_registration r JOIN app_user u ON u.user_id = r.user_id
   WHERE r.event_id = $1 ORDER BY r.registration_time`,
  event_has_started: `
   SELECT (start_time <= now()) AS has_started FROM event WHERE event_id = $1`,
  lock_event: `
   SELECT capacity, (start_time <= now()) AS has_started FROM event WHERE event_id = $1 FOR UPDATE`,
  is_registered: `
   SELECT 1 FROM event_registration WHERE event_id = $1 AND user_id = $2`,
  delete_event_registrations: `
   DELETE FROM event_registration r USING event e
   WHERE r.event_id = e.event_id AND e.event_id = $1 AND e.user_id = $2`,
};

module.exports = { ...MS3, ...MS4, MS3_NAMES: Object.keys(MS3), MS4_NAMES: Object.keys(MS4) };
