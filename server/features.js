// Orders, reviews, profiles and events.
// Plug into index.js with:  require('./features')(app, pool, requireLogin);

module.exports = function registerFeatures(app, pool, requireLogin) {
  // Wraps a route so any unexpected error returns a 500 instead of crashing.
  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Something went wrong.' });
    }
  };

  // ======================================================== BROWSE & SEARCH

  // select_all_active_listings from Milestone 3, plus an optional keyword ($1)
  // and a sort choice ($2: 'newest', 'price_asc' or 'price_desc').
  const LISTINGS_SQL = `
    SELECT l.listing_id, l.asking_price, l.asking_item, l.listing_date_time,
           i.name AS item_name, i.company, u.name AS seller_name
    FROM listing l
    INNER JOIN item i ON i.item_id = l.item_id
    INNER JOIN app_user u ON u.user_id = l.seller_id
    WHERE l.status = 'active'
      AND ($1::text IS NULL OR i.name ILIKE $1 OR i.description ILIKE $1 OR l.asking_item ILIKE $1)
    ORDER BY
      CASE WHEN $2 = 'price_asc'  THEN l.asking_price END ASC NULLS LAST,
      CASE WHEN $2 = 'price_desc' THEN l.asking_price END DESC NULLS LAST,
      l.listing_date_time DESC`;
  const SORTS = ['newest', 'price_asc', 'price_desc'];
  const sortOf = (req) => (SORTS.includes(req.query.sort) ? req.query.sort : 'newest');

  // Home page listings with sorting
  app.get('/api/browse', wrap(async (req, res) => {
    const { rows } = await pool.query(LISTINGS_SQL, [null, sortOf(req)]);
    res.json(rows);
  }));

  // Search bar: listings, profiles and events matching a keyword
  app.get('/api/search', wrap(async (req, res) => {
    const term = (req.query.q || '').trim();
    if (!term) return res.json({ listings: [], users: [], events: [] });
    const pattern = `%${term}%`;   // wildcards added here; the value is still sent separately
    const [listings, users, events] = await Promise.all([
      pool.query(LISTINGS_SQL, [pattern, sortOf(req)]),
      pool.query(
        `SELECT u.user_id, u.name, AVG(r.rating) AS avg_rating
         FROM app_user u LEFT JOIN review r ON r.recipient_user_id = u.user_id
         WHERE u.name ILIKE $1
         GROUP BY u.user_id ORDER BY u.name`,
        [pattern]
      ),
      // search_events from Milestone 3, plus event_name and capacity for the cards
      pool.query(
        `SELECT event_id, event_name, location, start_time, end_time, capacity
         FROM event
         WHERE (event_name ILIKE $1 OR event_description ILIKE $1 OR location ILIKE $1)
         AND start_time > now()
         ORDER BY start_time`,
        [pattern]
      ),
    ]);
    res.json({ listings: listings.rows, users: users.rows, events: events.rows });
  }));

  // ======================================================== ACCOUNT

  // Purchase Market Cash: update_balance from Milestone 3. No real payment is taken.
  app.post('/api/cash', requireLogin, wrap(async (req, res) => {
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
      return res.status(400).json({ error: 'Enter an amount between $1 and $10,000.' });
    }
    await pool.query(
      `UPDATE app_user SET platform_currency = platform_currency + $2 WHERE user_id = $1`,
      [req.session.userId, amount]
    );
    res.json({ ok: true });
  }));

  // Edit profile: update_user from Milestone 3, plus the privacy and business flags.
  // The id comes from the session, so people can only edit their own profile.
  app.put('/api/me', requireLogin, wrap(async (req, res) => {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const phone = (req.body.phone || '').trim();
    if (!name || !email || !phone) return res.status(400).json({ error: 'Name, email and phone are required.' });
    try {
      await pool.query(
        `UPDATE app_user
         SET name = $2, phone = $3, email = $4, is_private = $5, is_company = $6
         WHERE user_id = $1`,
        [req.session.userId, name, phone, email, Boolean(req.body.is_private), Boolean(req.body.is_company)]
      );
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ error: 'Another account already uses that email.' });
      throw err;
    }
    res.json({ ok: true });
  }));

  // ======================================================== ORDERS

  const MY_ORDERS_SQL = `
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
    ORDER BY t.created_at DESC`;

  // My purchases and sales
  app.get('/api/orders', requireLogin, wrap(async (req, res) => {
    const { rows } = await pool.query(MY_ORDERS_SQL, [req.session.userId]);
    res.json(rows);
  }));

  // Same data as a CSV download (the "export data" requirement)
  app.get('/api/orders/export.csv', requireLogin, wrap(async (req, res) => {
    const { rows } = await pool.query(MY_ORDERS_SQL, [req.session.userId]);
    const cell = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = 'transaction_id,date,type,item,traded_item,price,other_party';
    const lines = rows.map((r) => [
      r.transaction_id, r.created_at, r.role, r.item_name, r.trade_item_name, r.price, r.other_party,
    ].map(cell).join(','));
    res.set('Content-Type', 'text/csv');
    res.set('Content-Disposition', 'attachment; filename="bitmarket-orders.csv"');
    res.send([header, ...lines].join('\n'));
  }));

  // One order. Only its buyer and seller may see it.
  app.get('/api/orders/:id', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const { rows } = await pool.query(
      `SELECT t.*, o.price, o.user_id AS buyer_id, l.seller_id, l.listing_id,
              i.name AS item_name, ti.name AS trade_item_name,
              b.name AS buyer_name, b.email AS buyer_email,
              s.name AS seller_name, s.email AS seller_email
       FROM transaction t
       JOIN offer o ON o.offer_id = t.offer_id
       JOIN listing l ON l.listing_id = o.listing_id
       JOIN item i ON i.item_id = l.item_id
       LEFT JOIN item ti ON ti.item_id = o.item_id
       JOIN app_user b ON b.user_id = o.user_id
       JOIN app_user s ON s.user_id = l.seller_id
       WHERE t.transaction_id = $1`,
      [req.params.id]
    );
    const tx = rows[0];
    // Anyone else gets "not found", so they can't even tell the order exists.
    if (!tx || (tx.buyer_id !== me && tx.seller_id !== me)) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    const review = await pool.query(`SELECT * FROM review WHERE transaction_id = $1`, [tx.transaction_id]);
    res.json({ ...tx, is_buyer: tx.buyer_id === me, review: review.rows[0] || null });
  }));

  // ======================================================== REVIEWS

  // The buyer reviews the seller after a purchase.
  app.post('/api/orders/:id/review', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const rating = Number(req.body.rating);
    const comment = (req.body.comment || '').trim() || null;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Choose a rating from 1 to 5 stars.' });
    }
    const { rows } = await pool.query(
      `SELECT o.user_id AS buyer_id, l.seller_id
       FROM transaction t
       JOIN offer o ON o.offer_id = t.offer_id
       JOIN listing l ON l.listing_id = o.listing_id
       WHERE t.transaction_id = $1`,
      [req.params.id]
    );
    if (!rows.length || rows[0].buyer_id !== me) {
      return res.status(403).json({ error: 'Only the buyer can review this order.' });
    }
    const existing = await pool.query(`SELECT 1 FROM review WHERE transaction_id = $1`, [req.params.id]);
    if (existing.rows.length) return res.status(409).json({ error: 'You already reviewed this order.' });

    // insert_review from Milestone 3 (review_id is generated)
    await pool.query(
      `INSERT INTO review(transaction_id, author_user_id, recipient_user_id, comment, rating)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.params.id, me, rows[0].seller_id, comment, rating]
    );
    res.status(201).json({ ok: true });
  }));

  // delete_review from Milestone 3: only the author can delete
  app.delete('/api/reviews/:id', requireLogin, wrap(async (req, res) => {
    const result = await pool.query(
      `DELETE FROM review WHERE review_id = $1 AND author_user_id = $2`,
      [req.params.id, req.session.userId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Review not found.' });
    res.json({ ok: true });
  }));

  // ======================================================== PROFILES

  app.get('/api/users/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    const isMe = req.session.userId === id;
    // select_user from Milestone 3, plus a review count
    const { rows } = await pool.query(
      `SELECT u.user_id, u.name, u.phone, u.email, u.is_company, u.is_private,
              AVG(r.rating) AS avg_rating, COUNT(r.review_id) AS review_count
       FROM app_user u
       LEFT JOIN review r ON r.recipient_user_id = u.user_id
       WHERE u.user_id = $1
       GROUP BY u.user_id`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found.' });
    const user = rows[0];
    // Private profiles hide contact details from everyone but the owner.
    if (user.is_private && !isMe) {
      user.email = null;
      user.phone = null;
    }

    const [listings, reviews, events] = await Promise.all([
      // select_active_listings from Milestone 3
      pool.query(
        `SELECT l.*, i.name AS item_name
         FROM listing l INNER JOIN item i ON i.item_id = l.item_id
         WHERE l.status = 'active' AND l.seller_id = $1
         ORDER BY l.listing_date_time DESC`,
        [id]
      ),
      // select_reviews from Milestone 3
      pool.query(
        `SELECT r.*, a.name AS author_name
         FROM review r INNER JOIN app_user a ON a.user_id = r.author_user_id
         WHERE r.recipient_user_id = $1
         ORDER BY r.review_id DESC`,
        [id]
      ),
      pool.query(
        `SELECT e.*, (SELECT COUNT(*) FROM event_registration er WHERE er.event_id = e.event_id) AS attendee_count
         FROM event e WHERE e.user_id = $1 ORDER BY e.start_time DESC`,
        [id]
      ),
    ]);
    res.json({ user, isMe, listings: listings.rows, reviews: reviews.rows, events: events.rows });
  }));

  // ======================================================== EVENTS

  // Validate the create/edit form. Times arrive as "2026-12-20T14:00" from
  // <input type="datetime-local"> and are stored exactly as entered.
  function readEvent(body) {
    const v = {
      name: (body.event_name || '').trim(),
      description: (body.event_description || '').trim() || null,
      location: (body.location || '').trim(),
      capacity: Number(body.capacity),
      start: body.start_time,
      end: body.end_time,
    };
    const dt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
    if (!v.name) return { error: 'Event title is required.' };
    if (!v.location) return { error: 'Location is required.' };
    if (!Number.isInteger(v.capacity) || v.capacity < 1) return { error: 'Capacity must be a whole number of at least 1.' };
    if (!dt.test(v.start || '') || !dt.test(v.end || '')) return { error: 'Enter a start and end date and time.' };
    if (v.end <= v.start) return { error: 'The event must end after it starts.' };
    return { v };
  }

  // select_upcoming from Milestone 3, plus host name and attendee count
  app.get('/api/events', wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT e.*, u.name AS host_name,
              (SELECT COUNT(*) FROM event_registration r WHERE r.event_id = e.event_id) AS attendee_count
       FROM event e JOIN app_user u ON u.user_id = e.user_id
       WHERE e.start_time > now()
       ORDER BY e.start_time`
    );
    res.json(rows);
  }));

  app.get('/api/events/:id', wrap(async (req, res) => {
    const me = req.session.userId || null;
    // select_one_event from Milestone 3, plus the host's name
    const { rows } = await pool.query(
      `SELECT e.*, u.name AS host_name, (e.start_time <= now()) AS has_started
       FROM event e JOIN app_user u ON u.user_id = e.user_id
       WHERE e.event_id = $1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Event not found.' });
    const attendees = await pool.query(
      `SELECT u.user_id, u.name
       FROM event_registration r JOIN app_user u ON u.user_id = r.user_id
       WHERE r.event_id = $1 ORDER BY r.registration_time`,
      [req.params.id]
    );
    res.json({
      ...rows[0],
      attendees: attendees.rows,
      is_host: me === rows[0].user_id,
      is_registered: attendees.rows.some((a) => a.user_id === me),
    });
  }));

  // insert_event from Milestone 3
  app.post('/api/events', requireLogin, wrap(async (req, res) => {
    const { v, error } = readEvent(req.body);
    if (error) return res.status(400).json({ error });
    const { rows } = await pool.query(
      `INSERT INTO event(user_id, location, capacity, start_time, end_time, event_name, event_description)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING event_id`,
      [req.session.userId, v.location, v.capacity, v.start, v.end, v.name, v.description]
    );
    res.status(201).json({ event_id: rows[0].event_id });
  }));

  // update_event from Milestone 3 (host check in the WHERE clause)
  app.put('/api/events/:id', requireLogin, wrap(async (req, res) => {
    const { v, error } = readEvent(req.body);
    if (error) return res.status(400).json({ error });
    const result = await pool.query(
      `UPDATE event
       SET location = $3, capacity = $4, start_time = $5, end_time = $6,
           event_name = $7, event_description = $8
       WHERE event_id = $1 AND user_id = $2`,
      [req.params.id, req.session.userId, v.location, v.capacity, v.start, v.end, v.name, v.description]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'You can only edit events you host.' });
    res.json({ ok: true });
  }));

  // delete_event from Milestone 3. Registrations point at the event, so
  // they are removed first, inside one transaction.
  app.delete('/api/events/:id', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `DELETE FROM event_registration r USING event e
         WHERE r.event_id = e.event_id AND e.event_id = $1 AND e.user_id = $2`,
        [req.params.id, me]
      );
      const result = await client.query(`DELETE FROM event WHERE event_id = $1 AND user_id = $2`, [req.params.id, me]);
      await client.query('COMMIT');
      if (result.rowCount === 0) return res.status(404).json({ error: 'You can only delete events you host.' });
      res.json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }));

  // register from Milestone 3, with a capacity check
  app.post('/api/events/:id/register', requireLogin, wrap(async (req, res) => {
    const id = req.params.id;
    const me = req.session.userId;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Lock the event row so two people can't take the last spot at once.
      const ev = (await client.query(
        `SELECT capacity, (start_time <= now()) AS has_started FROM event WHERE event_id = $1 FOR UPDATE`, [id]
      )).rows[0];
      if (!ev) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Event not found.' }); }
      if (ev.has_started) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'This event has already started.' }); }

      const already = await client.query(
        `SELECT 1 FROM event_registration WHERE event_id = $1 AND user_id = $2`, [id, me]
      );
      if (already.rows.length) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'You are already registered.' }); }

      // select_attendee_count from Milestone 3
      const count = Number((await client.query(
        `SELECT COUNT(*) AS attendee_count FROM event_registration WHERE event_id = $1`, [id]
      )).rows[0].attendee_count);
      if (count >= ev.capacity) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'Sorry, this event is full.' }); }

      await client.query(
        `INSERT INTO event_registration(event_id, user_id, registration_time) VALUES ($1, $2, NOW())`, [id, me]
      );
      await client.query('COMMIT');
      res.status(201).json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err.code === '23505') return res.status(409).json({ error: 'You are already registered.' });
      throw err;
    } finally {
      client.release();
    }
  }));

  // unregister from Milestone 3
  app.delete('/api/events/:id/register', requireLogin, wrap(async (req, res) => {
    await pool.query(
      `DELETE FROM event_registration WHERE event_id = $1 AND user_id = $2`,
      [req.params.id, req.session.userId]
    );
    res.json({ ok: true });
  }));
};
