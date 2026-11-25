const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const pool = require('./db');

const app = express();
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}));

// Use on any route that needs a logged-in user.
function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in.' });
  next();
}

require('./features')(app, pool, requireLogin);


// Your select_all_active_listings query from Milestone 3
app.get('/api/listings', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT l.listing_id, l.asking_price, l.asking_item, l.listing_date_time,
             i.name AS item_name, u.name AS seller_name
      FROM listing l
      INNER JOIN item i ON i.item_id = l.item_id
      INNER JOIN app_user u ON u.user_id = l.seller_id
      WHERE l.status = 'active'
      ORDER BY l.listing_date_time DESC`);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ---------- Sign up ----------
app.post('/api/signup', async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ error: 'Please fill in every field.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO app_user(name, phone, email, password_hashed)
       VALUES ($1, $2, $3, $4)
       RETURNING user_id`,
      [name.trim(), phone.trim(), email.trim().toLowerCase(), hash]
    );
    req.session.userId = rows[0].user_id;
    res.status(201).json({ ok: true });
  } catch (err) {
    if (err.code === '23505') {   // UNIQUE violation on email
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Sign in ----------
app.post('/api/signin', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { rows } = await pool.query(
      `SELECT user_id, password_hashed FROM app_user WHERE email = $1`,
      [(email || '').trim().toLowerCase()]
    );
    const ok = rows.length > 0 && await bcrypt.compare(password || '', rows[0].password_hashed);
    if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });
    req.session.userId = rows[0].user_id;
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Sign out ----------
app.post('/api/signout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// ---------- Who is logged in? ----------
app.get('/api/me', async (req, res) => {
  if (!req.session.userId) return res.json(null);
  const { rows } = await pool.query(
    `SELECT user_id, name, email, platform_currency FROM app_user WHERE user_id = $1`,
    [req.session.userId]
  );
  res.json(rows[0] || null);
});

// ---------- One listing (listing page) ----------
app.get('/api/listings/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT l.*, i.name AS item_name, i.company, i.description,
              u.name AS seller_name,
              (SELECT AVG(rating) FROM review WHERE recipient_user_id = l.seller_id) AS seller_rating,
              (SELECT COUNT(*)    FROM review WHERE recipient_user_id = l.seller_id) AS seller_review_count
       FROM listing l
       JOIN item i ON i.item_id = l.item_id
       JOIN app_user u ON u.user_id = l.seller_id
       WHERE l.listing_id = $1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Listing not found.' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Add to cart / make an offer ----------
app.post('/api/listings/:id/offer', requireLogin, async (req, res) => {
  const me = req.session.userId;
  const listingId = Number(req.params.id);
  try {
    const { rows } = await pool.query(
      `SELECT seller_id, asking_price, status FROM listing WHERE listing_id = $1`,
      [listingId]
    );
    const listing = rows[0];
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    if (listing.seller_id === me) return res.status(400).json({ error: "You can't buy your own listing." });
    if (listing.status !== 'active') return res.status(400).json({ error: 'This listing is no longer available.' });

    // No duplicate: an offer by me on this listing that hasn't been checked out yet
    const open = await pool.query(
      `SELECT 1 FROM offer o
       LEFT JOIN transaction t ON t.offer_id = o.offer_id
       WHERE o.user_id = $1 AND o.listing_id = $2 AND t.transaction_id IS NULL`,
      [me, listingId]
    );
    if (open.rows.length) return res.status(409).json({ error: 'This item is already in your cart.' });

    // No price sent = "Add to Cart" at the asking price
    const price = req.body.price !== undefined && req.body.price !== '' ? Number(req.body.price) : listing.asking_price;
    if (price === null || Number.isNaN(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ error: 'Enter a valid price.' });
    }

    // Full asking price = no approval needed. A lower price waits for the seller.
    const status = listing.asking_price !== null && Number(price) >= Number(listing.asking_price)
    ? 'accepted'
    : 'pending';

    await pool.query(
    `INSERT INTO offer(user_id, listing_id, item_id, price, status) VALUES ($1, $2, $3, $4, $5)`,
    [me, listingId, null, price, status]
    );
    res.status(201).json({ ok: true, status });
  }
  catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- My cart ----------
app.get('/api/cart', requireLogin, async (req, res) => {
  try {
    // Your select_cart from Milestone 3, plus seller name and listing status
    const { rows } = await pool.query(
      `SELECT o.offer_id, o.price, o.status, l.listing_id, l.asking_price, l.status AS listing_status,
              asked.name AS receive_item, offered.name AS give_item, s.name AS seller_name
       FROM offer o
       INNER JOIN listing l ON l.listing_id = o.listing_id
       INNER JOIN item asked ON asked.item_id = l.item_id
       LEFT JOIN item offered ON offered.item_id = o.item_id
       LEFT JOIN transaction t ON t.offer_id = o.offer_id
       JOIN app_user s ON s.user_id = l.seller_id
       WHERE o.user_id = $1 AND t.transaction_id IS NULL
       ORDER BY o.date_time DESC`,
      [req.session.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Remove from cart ----------
app.delete('/api/cart/:offerId', requireLogin, async (req, res) => {
  try {
    // Your delete_offer: the user_id check means people can only delete their own offers
    const result = await pool.query(
      `DELETE FROM offer WHERE offer_id = $1 AND user_id = $2`,
      [req.params.offerId, req.session.userId]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Not found in your cart.' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Offers on my listing (seller only) ----------
app.get('/api/listings/:id/offers', requireLogin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.offer_id, o.price, o.status, o.date_time,
              b.user_id AS buyer_id, b.name AS buyer_name, ti.name AS trade_item_name
       FROM offer o
       JOIN listing l ON l.listing_id = o.listing_id
       JOIN app_user b ON b.user_id = o.user_id
       LEFT JOIN item ti ON ti.item_id = o.item_id
       LEFT JOIN transaction t ON t.offer_id = o.offer_id
       WHERE o.listing_id = $1 AND l.seller_id = $2 AND t.transaction_id IS NULL
       ORDER BY o.date_time DESC`,
      [req.params.id, req.session.userId]
    );
    res.json(rows);   // empty for anyone who isn't the seller
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Seller accepts or declines ----------
app.post('/api/offers/:id/:decision', requireLogin, async (req, res) => {
  const { decision } = req.params;
  if (decision !== 'accept' && decision !== 'decline') return res.status(404).json({ error: 'Not found.' });
  try {
    // Only the listing's seller can change it, and only while it's pending
    const result = await pool.query(
      `UPDATE offer o
       SET status = $3
       FROM listing l
       WHERE o.offer_id = $1 AND o.listing_id = l.listing_id
         AND l.seller_id = $2 AND l.status = 'active' AND o.status = 'pending'`,
      [req.params.id, req.session.userId, decision === 'accept' ? 'accepted' : 'declined']
    );
    if (result.rowCount === 0) return res.status(400).json({ error: 'That offer can no longer be changed.' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

// ---------- Checkout ----------
app.post('/api/checkout', requireLogin, async (req, res) => {
  const me = req.session.userId;
  const { firstName, lastName, street, city, postal } = req.body;
  if (!firstName || !lastName || !street || !city || !postal) {
    return res.status(400).json({ error: 'Please fill in your full shipping address.' });
  }
  const billingName = `${firstName.trim()} ${lastName.trim()}`;

  const client = await pool.connect();   // one connection for the whole transaction
  try {
    // Everything in my cart that is accepted and still for sale
    const { rows: ready } = await client.query(
      `SELECT o.offer_id, l.seller_id
       FROM offer o
       JOIN listing l ON l.listing_id = o.listing_id
       LEFT JOIN transaction t ON t.offer_id = o.offer_id
       WHERE o.user_id = $1 AND o.status = 'accepted'
         AND l.status = 'active' AND t.transaction_id IS NULL`,
      [me]
    );
    if (!ready.length) return res.status(400).json({ error: 'Nothing in your cart is ready to check out.' });

    await client.query('BEGIN');
    const transactionIds = [];
    for (const offer of ready) {
      // Your advanced function from Milestone 3
      const { rows } = await client.query(
        `SELECT accept_offer_and_transact($1, $2, $3, $4, $5, $6) AS transaction_id`,
        [offer.offer_id, offer.seller_id, billingName, street.trim(), city.trim(), postal.trim()]
      );
      transactionIds.push(rows[0].transaction_id);
    }
    await client.query('COMMIT');
    res.json({ ok: true, transactionIds });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === 'P0001') {   // a RAISE EXCEPTION from your function
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Checkout failed. Nothing was charged.' });
  } finally {
    client.release();
  }
});

// ---------- My inventory ----------
app.get('/api/items/mine', requireLogin, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT i.*, EXISTS (SELECT 1 FROM listing l
                         WHERE l.item_id = i.item_id AND l.status = 'active') AS is_listed
     FROM item i WHERE i.user_id = $1 ORDER BY i.item_id DESC`,
    [req.session.userId]
  );
  res.json(rows);
});

// ---------- Add an item to my inventory ----------
app.post('/api/items', requireLogin, async (req, res) => {
  const { name, company, description } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Item name is required.' });
  const { rows } = await pool.query(
    `INSERT INTO item(user_id, name, company, description) VALUES ($1, $2, $3, $4) RETURNING item_id`,
    [req.session.userId, name.trim(), company || null, description || null]
  );
  res.status(201).json({ item_id: rows[0].item_id });
});

// ---------- Create a listing from one of my items ----------
app.post('/api/listings', requireLogin, async (req, res) => {
  const me = req.session.userId;
  const { item_id, asking_price, asking_item } = req.body;
  const price = asking_price === '' || asking_price == null ? null : Number(asking_price);
  if (price !== null && (Number.isNaN(price) || price < 0)) return res.status(400).json({ error: 'Enter a valid price.' });
  if (price === null && !asking_item) return res.status(400).json({ error: 'Set a price, a trade request, or both.' });
  try {
    // The item must be mine and not already listed
    const owned = await pool.query(`SELECT 1 FROM item WHERE item_id = $1 AND user_id = $2`, [item_id, me]);
    if (!owned.rows.length) return res.status(403).json({ error: 'You can only list your own items.' });
    const listed = await pool.query(`SELECT 1 FROM listing WHERE item_id = $1 AND status = 'active'`, [item_id]);
    if (listed.rows.length) return res.status(409).json({ error: 'That item is already listed.' });

    const { rows } = await pool.query(
      `INSERT INTO listing(item_id, seller_id, asking_price, asking_item, listing_date_time, end_time, status)
       VALUES ($1, $2, $3, $4, now(), NULL, 'active')
       RETURNING listing_id`,
      [item_id, me, price, asking_item || null]
    );
    res.status(201).json({ listing_id: rows[0].listing_id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

app.listen(process.env.PORT || 3001, () => console.log('API running on port 3001'));