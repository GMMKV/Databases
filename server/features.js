const Q = require('./queries');

module.exports = function registerFeatures(app, pool, requireLogin, wrap, insertAndGetId) {
  // Sort listings by the user's choice (the "sort data" requirement).
  function sortListings(rows, sort) {
    const price = (l) => (l.asking_price === null ? null : Number(l.asking_price));
    const byNewest = (a, b) => new Date(b.listing_date_time) - new Date(a.listing_date_time);
    const byPrice = (dir) => (a, b) => {
      if (price(a) === null) return 1;                 // trade-only listings last
      if (price(b) === null) return -1;
      return dir * (price(a) - price(b));
    };
    if (sort === 'price_asc') return [...rows].sort(byPrice(1));
    if (sort === 'price_desc') return [...rows].sort(byPrice(-1));
    return [...rows].sort(byNewest);
  }

  // Add host names and attendee counts to a list of events.
  async function withEventDetails(events) {
    if (!events.length) return events;
    const ids = events.map((e) => e.event_id);
    const [counts, hosts] = await Promise.all([
      pool.query(Q.event_counts, [ids]),
      pool.query(Q.user_names, [events.map((e) => e.user_id)]),
    ]);
    const countOf = new Map(counts.rows.map((c) => [c.event_id, Number(c.attendee_count)]));
    const nameOf = new Map(hosts.rows.map((u) => [u.user_id, u.name]));
    return events.map((e) => ({ ...e, attendee_count: countOf.get(e.event_id) || 0, host_name: nameOf.get(e.user_id) }));
  }

  // ======================================================== BROWSE & SEARCH

  app.get('/api/browse', wrap(async (req, res) => {
    const { rows } = await pool.query(Q.select_all_active_listings);
    res.json(sortListings(rows, req.query.sort));
  }));

  app.get('/api/search', wrap(async (req, res) => {
    const term = (req.query.q || '').trim();
    if (!term) return res.json({ listings: [], users: [], events: [] });
    const pattern = `%${term}%`;   // wildcards added here; the value is still sent separately
    const [listings, users, events] = await Promise.all([
      pool.query(Q.search_listings, [pattern]),
      pool.query(Q.search_users, [pattern]),
      pool.query(Q.search_events, [pattern]),
    ]);
    // search_events returns ids and locations; add names and capacity for the cards
    let eventRows = events.rows;
    if (eventRows.length) {
      const names = await pool.query(Q.event_names, [eventRows.map((e) => e.event_id)]);
      const byId = new Map(names.rows.map((n) => [n.event_id, n]));
      eventRows = eventRows.map((e) => ({ ...e, ...byId.get(e.event_id) }));
    }
    res.json({ listings: sortListings(listings.rows, req.query.sort), users: users.rows, events: eventRows });
  }));

  // ======================================================== ACCOUNT

  // Purchase Market Cash (demo; no real payment)
  app.post('/api/cash', requireLogin, wrap(async (req, res) => {
    const amount = Math.round(Number(req.body.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
      return res.status(400).json({ error: 'Enter an amount between $1 and $10,000.' });
    }
    await pool.query(Q.update_balance, [req.session.userId, amount]);
    res.json({ ok: true });
  }));

  // Edit profile. The id comes from the session, so people can only edit their own.
  app.put('/api/me', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const phone = (req.body.phone || '').trim();
    if (!name || !email || !phone) return res.status(400).json({ error: 'Name, email and phone are required.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(Q.update_user, [me, name, phone, email]);
      await client.query(Q.set_user_flags, [me, Boolean(req.body.is_private), Boolean(req.body.is_company)]);
      await client.query('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err.code === '23505') return res.status(409).json({ error: 'Another account already uses that email.' });
      throw err;
    } finally {
      client.release();
    }
  }));

  // ======================================================== ORDERS & REVIEWS

  app.get('/api/orders', requireLogin, wrap(async (req, res) => {
    const { rows } = await pool.query(Q.my_orders, [req.session.userId]);
    res.json(rows);
  }));

  // The same list as a CSV download (the "export data" requirement)
  app.get('/api/orders/export.csv', requireLogin, wrap(async (req, res) => {
    const { rows } = await pool.query(Q.my_orders, [req.session.userId]);
    const cell = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = rows.map((r) => [
      r.transaction_id, r.created_at, r.role, r.item_name, r.trade_item_name, r.price, r.other_party,
    ].map(cell).join(','));
    res.set('Content-Type', 'text/csv');
    res.set('Content-Disposition', 'attachment; filename="bitmarket-orders.csv"');
    res.send(['transaction_id,date,type,item,traded_item,price,other_party', ...lines].join('\n'));
  }));

  // One order: the MS3 select_transaction, plus who bought and sold what.
  async function loadTransaction(id) {
    const { rows } = await pool.query(Q.select_transaction, [id]);
    if (!rows.length) return null;
    const parties = await pool.query(Q.transaction_parties, [rows[0].offer_id]);
    return { ...rows[0], ...parties.rows[0] };
  }

  app.get('/api/orders/:id', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const tx = await loadTransaction(req.params.id);
    // Only the buyer and seller may see an order; anyone else gets "not found".
    if (!tx || (tx.buyer_id !== me && tx.seller_id !== me)) return res.status(404).json({ error: 'Order not found.' });
    const review = await pool.query(Q.review_for_transaction, [tx.transaction_id]);
    res.json({ ...tx, is_buyer: tx.buyer_id === me, review: review.rows[0] || null });
  }));

  // The buyer reviews the seller
  app.post('/api/orders/:id/review', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const rating = Number(req.body.rating);
    const comment = (req.body.comment || '').trim() || null;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Choose a rating from 1 to 5 stars.' });
    }
    const tx = await loadTransaction(req.params.id);
    if (!tx || tx.buyer_id !== me) return res.status(403).json({ error: 'Only the buyer can review this order.' });
    const existing = await pool.query(Q.review_for_transaction, [tx.transaction_id]);
    if (existing.rows.length) return res.status(409).json({ error: 'You already reviewed this order.' });
    await pool.query(Q.insert_review, [tx.transaction_id, me, tx.seller_id, comment, rating]);
    res.status(201).json({ ok: true });
  }));

  app.delete('/api/reviews/:id', requireLogin, wrap(async (req, res) => {
    const result = await pool.query(Q.delete_review, [req.params.id, req.session.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Review not found.' });
    res.json({ ok: true });
  }));

  // ======================================================== PROFILES

  app.get('/api/users/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    const isMe = req.session.userId === id;
    const { rows } = await pool.query(Q.select_user, [id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found.' });

    const user = { ...rows[0] };
    if (!isMe) delete user.platform_currency;           // your balance is only shown to you
    if (user.is_private && !isMe) { user.email = null; user.phone = null; }   // private profiles hide contact details

    const [listings, reviews, events] = await Promise.all([
      pool.query(Q.select_active_listings, [id]),
      pool.query(Q.select_reviews, [id]),
      pool.query(Q.hosted_events, [id]),
    ]);
    user.review_count = reviews.rows.length;
    res.json({
      user,
      isMe,
      listings: listings.rows,
      reviews: [...reviews.rows].sort((a, b) => b.review_id - a.review_id),
      events: await withEventDetails(events.rows),
    });
  }));

  // ======================================================== EVENTS

  // Validate the create/edit form. Times arrive as "2026-12-20T14:00".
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

  // Upcoming events, soonest first
  app.get('/api/events', wrap(async (req, res) => {
    const { rows } = await pool.query(Q.select_upcoming);
    rows.sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
    res.json(await withEventDetails(rows));
  }));

  app.get('/api/events/:id', wrap(async (req, res) => {
    const me = req.session.userId || null;
    const { rows } = await pool.query(Q.select_one_event, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Event not found.' });
    const event = rows[0];
    const [host, attendees, started] = await Promise.all([
      pool.query(Q.user_names, [[event.user_id]]),
      pool.query(Q.event_attendees, [event.event_id]),
      pool.query(Q.event_has_started, [event.event_id]),
    ]);
    res.json({
      ...event,
      host_name: host.rows[0].name,
      has_started: started.rows[0].has_started,
      attendees: attendees.rows,
      is_host: me === event.user_id,
      is_registered: attendees.rows.some((a) => a.user_id === me),
    });
  }));

  app.post('/api/events', requireLogin, wrap(async (req, res) => {
    const { v, error } = readEvent(req.body);
    if (error) return res.status(400).json({ error });
    const client = await pool.connect();
    try {
      const eventId = await insertAndGetId(client, Q.insert_event,
        [req.session.userId, v.location, v.capacity, v.start, v.end, v.name, v.description]);
      res.status(201).json({ event_id: eventId });
    } finally {
      client.release();
    }
  }));

  app.put('/api/events/:id', requireLogin, wrap(async (req, res) => {
    const { v, error } = readEvent(req.body);
    if (error) return res.status(400).json({ error });
    const result = await pool.query(Q.update_event,
      [req.params.id, req.session.userId, v.location, v.capacity, v.start, v.end, v.name, v.description]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'You can only edit events you host.' });
    res.json({ ok: true });
  }));

  // Registrations point at the event, so they are removed first, in one transaction.
  app.delete('/api/events/:id', requireLogin, wrap(async (req, res) => {
    const me = req.session.userId;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(Q.delete_event_registrations, [req.params.id, me]);
      const result = await client.query(Q.delete_event, [req.params.id, me]);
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

  // Register, with a capacity check. The event row is locked so two people
  // can't take the last spot at the same moment.
  app.post('/api/events/:id/register', requireLogin, wrap(async (req, res) => {
    const id = req.params.id;
    const me = req.session.userId;
    const client = await pool.connect();
    const stop = async (status, error) => { await client.query('ROLLBACK'); return res.status(status).json({ error }); };
    try {
      await client.query('BEGIN');
      const ev = (await client.query(Q.lock_event, [id])).rows[0];
      if (!ev) return stop(404, 'Event not found.');
      if (ev.has_started) return stop(400, 'This event has already started.');
      if ((await client.query(Q.is_registered, [id, me])).rows.length) return stop(409, 'You are already registered.');
      const count = Number((await client.query(Q.select_attendee_count, [id])).rows[0].attendee_count);
      if (count >= ev.capacity) return stop(409, 'Sorry, this event is full.');
      await client.query(Q.register, [id, me]);
      await client.query('COMMIT');
      res.status(201).json({ ok: true });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }));

  app.delete('/api/events/:id/register', requireLogin, wrap(async (req, res) => {
    await pool.query(Q.unregister, [req.params.id, req.session.userId]);
    res.json({ ok: true });
  }));
};
