const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const pool = require('./db');
const Q = require('./queries');

const app = express();
app.set('trust proxy', 1);          // Render sits behind a proxy
app.use(express.json());

// Login sessions
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                                  // page scripts can't read the cookie
    sameSite: 'lax',                                 // other sites can't send requests as the user
    secure: process.env.NODE_ENV === 'production',   // HTTPS only on the live site
    maxAge: 7 * 24 * 60 * 60 * 1000,                 // stay signed in for 7 days
  },
}));

// Use on any route that needs a logged-in user
function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in.' });
  next();
}

// Any unexpected error returns a 500 instead of crashing the server.
const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
  }
};

// Run an MS3 INSERT and get back the id it generated (our MS3 INSERTs don't
// have RETURNING, so lastval() reads the id on the same connection).
async function insertAndGetId(client, sql, params) {
  await client.query(sql, params);
  const { rows } = await client.query(Q.last_insert_id);
  return Number(rows[0].id);
}

// ======================================================== ACCOUNTS

app.post('/api/signup', wrap(async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) return res.status(400).json({ error: 'Please fill in every field.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  const hash = await bcrypt.hash(password, 10);   // only the hash is stored
  const client = await pool.connect();
  try {
    req.session.userId = await insertAndGetId(client, Q.insert_user,
      [name.trim(), phone.trim(), email.trim().toLowerCase(), hash]);
    res.status(201).json({ ok: true });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'An account with that email already exists.' });
    throw err;
  } finally {
    client.release();
  }
}));

app.post('/api/signin', wrap(async (req, res) => {
  const { email, password, keep } = req.body;
  const { rows } = await pool.query(Q.select_login, [(email || '').trim().toLowerCase()]);
  // Same message for a wrong email or a wrong password
  const ok = rows.length > 0 && await bcrypt.compare(password || '', rows[0].password_hashed);
  if (!ok) return res.status(401).json({ error: 'Incorrect email or password.' });
  req.session.userId = rows[0].user_id;
  if (!keep) req.session.cookie.expires = false;   // without "Keep me signed in", sign out when the browser closes
  res.json({ ok: true });
}));

app.post('/api/signout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// Who is logged in (nav bar)
app.get('/api/me', wrap(async (req, res) => {
  if (!req.session.userId) return res.json(null);
  const { rows } = await pool.query(Q.select_user, [req.session.userId]);
  if (!rows.length) return res.json(null);
  const { user_id, name, email, platform_currency } = rows[0];
  res.json({ user_id, name, email, platform_currency });
}));

// ======================================================== LISTINGS

app.get('/api/listings', wrap(async (req, res) => {
  const { rows } = await pool.query(Q.select_all_active_listings);
  res.json(rows);
}));

// One listing: the MS3 query, plus its item and its seller
app.get('/api/listings/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(Q.select_one_listing, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Listing not found.' });
  const listing = rows[0];
  const [item, seller, reviews] = await Promise.all([
    pool.query(Q.item_details, [listing.item_id]),
    pool.query(Q.select_user, [listing.seller_id]),
    pool.query(Q.select_reviews, [listing.seller_id]),
  ]);
  res.json({
    ...listing,
    item_name: item.rows[0].name,
    company: item.rows[0].company,
    description: item.rows[0].description,
    seller_name: seller.rows[0].name,
    seller_rating: seller.rows[0].avg_rating,
    seller_review_count: reviews.rows.length,
  });
}));

// Create a listing from one of my items
app.post('/api/listings', requireLogin, wrap(async (req, res) => {
  const me = req.session.userId;
  const itemId = Number(req.body.item_id);
  const price = req.body.asking_price === '' || req.body.asking_price == null ? null : Number(req.body.asking_price);
  const askingItem = (req.body.asking_item || '').trim() || null;
  if (price !== null && (Number.isNaN(price) || price < 0)) return res.status(400).json({ error: 'Enter a valid price.' });
  if (price === null && !askingItem) return res.status(400).json({ error: 'Set a price, a trade request, or both.' });

  const inventory = await pool.query(Q.select_inventory, [me]);
  if (!inventory.rows.some((i) => i.item_id === itemId)) return res.status(403).json({ error: 'You can only list your own items.' });
  const listed = await pool.query(Q.item_has_active_listing, [itemId]);
  if (listed.rows.length) return res.status(409).json({ error: 'That item is already listed.' });

  const client = await pool.connect();
  try {
    const listingId = await insertAndGetId(client, Q.insert_listing,
      [itemId, me, price, askingItem, new Date(), null, 'active']);
    res.status(201).json({ listing_id: listingId });
  } finally {
    client.release();
  }
}));

// Edit my listing's price or status
app.put('/api/listings/:id', requireLogin, wrap(async (req, res) => {
  const status = req.body.status === 'cancelled' ? 'cancelled' : 'active';
  const price = req.body.asking_price === '' || req.body.asking_price == null ? null : Number(req.body.asking_price);
  if (price !== null && (Number.isNaN(price) || price < 0)) return res.status(400).json({ error: 'Enter a valid price.' });
  try {
    const result = await pool.query(Q.update_status_price, [req.params.id, req.session.userId, status, price]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'You can only edit your own listings.' });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === '23514') return res.status(400).json({ error: 'A listing needs a price or a trade request.' });
    throw err;
  }
}));

// Delete my listing. If offers point at it, cancel it instead.
app.delete('/api/listings/:id', requireLogin, wrap(async (req, res) => {
  const me = req.session.userId;
  try {
    const result = await pool.query(Q.delete_listing, [req.params.id, me]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'You can only delete your own listings.' });
    res.json({ ok: true, deleted: true });
  } catch (err) {
    if (err.code !== '23503') throw err;
    const { rows } = await pool.query(Q.select_one_listing, [req.params.id]);
    await pool.query(Q.update_status_price, [req.params.id, me, 'cancelled', rows[0].asking_price]);
    res.json({ ok: true, deleted: false, message: 'This listing has offers, so it was cancelled instead of deleted.' });
  }
}));

// ======================================================== OFFERS & CART

// "Add to Cart" (no price sent = asking price) or "Negotiate" (lower price)
app.post('/api/listings/:id/offer', requireLogin, wrap(async (req, res) => {
  const me = req.session.userId;
  const listingId = Number(req.params.id);
  const { rows } = await pool.query(Q.select_one_listing, [listingId]);
  const listing = rows[0];
  if (!listing) return res.status(404).json({ error: 'Listing not found.' });
  if (listing.seller_id === me) return res.status(400).json({ error: "You can't buy your own listing." });
  if (listing.status !== 'active') return res.status(400).json({ error: 'This listing is no longer available.' });

  const open = await pool.query(Q.open_offer, [me, listingId]);
  if (open.rows.length) return res.status(409).json({ error: 'This item is already in your cart.' });

  // Trade offer: the buyer offers one of their own unlisted items (offer.item_id),
  // optionally with some cash on top.
  const tradeItemId = req.body.item_id ? Number(req.body.item_id) : null;
  if (tradeItemId) {
    const owned = await pool.query(Q.owns_item, [tradeItemId, me]);
    if (!owned.rows.length) return res.status(403).json({ error: 'You can only offer items in your own inventory.' });
    const listed = await pool.query(Q.item_has_active_listing, [tradeItemId]);
    if (listed.rows.length) return res.status(400).json({ error: 'That item is listed for sale. Remove its listing before trading it.' });
  }

  const hasPrice = req.body.price !== undefined && req.body.price !== null && req.body.price !== '';
  const price = hasPrice ? Number(req.body.price) : (tradeItemId ? null : listing.asking_price);
  if (price === null && !tradeItemId) return res.status(400).json({ error: 'Enter a valid price.' });
  if (price !== null && (Number.isNaN(price) || price < 0)) return res.status(400).json({ error: 'Enter a valid price.' });

  // A full-price cash offer needs no approval, so it is marked accepted right away.
  // Trade offers always wait for the seller to accept.
  const fullPrice = !tradeItemId && listing.asking_price !== null && Number(price) >= Number(listing.asking_price);

  // insert_offer saves the offer as 'pending' (the column default).
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const offerId = await insertAndGetId(client, Q.insert_offer, [me, listingId, tradeItemId, price]);
    if (fullPrice) await client.query(Q.set_offer_accepted, [offerId]);
    await client.query('COMMIT');
    res.status(201).json({ ok: true, status: fullPrice ? 'accepted' : 'pending' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}));

// My cart: the MS3 select_cart, plus each offer's status and seller
app.get('/api/cart', requireLogin, wrap(async (req, res) => {
  const [cart, status] = await Promise.all([
    pool.query(Q.select_cart, [req.session.userId]),
    pool.query(Q.cart_status, [req.session.userId]),
  ]);
  const byOffer = new Map(status.rows.map((s) => [s.offer_id, s]));
  res.json(cart.rows.map((row) => ({ ...row, ...byOffer.get(row.offer_id) })));
}));

app.delete('/api/cart/:offerId', requireLogin, wrap(async (req, res) => {
  try {
    const result = await pool.query(Q.delete_offer, [req.params.offerId, req.session.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Not found in your cart.' });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === '23503') return res.status(409).json({ error: 'This offer was already checked out.' });
    throw err;
  }
}));

// Offers on my listing (only the seller gets results)
app.get('/api/listings/:id/offers', requireLogin, wrap(async (req, res) => {
  const { rows } = await pool.query(Q.offers_on_listing, [req.params.id, req.session.userId]);
  res.json(rows);
}));

// The seller accepts or declines a pending offer
app.post('/api/offers/:id/:decision', requireLogin, wrap(async (req, res) => {
  const { decision } = req.params;
  if (decision !== 'accept' && decision !== 'decline') return res.status(404).json({ error: 'Not found.' });
  const result = await pool.query(Q.seller_decides_offer,
    [req.params.id, req.session.userId, decision === 'accept' ? 'accepted' : 'declined']);
  if (result.rowCount === 0) return res.status(400).json({ error: 'That offer can no longer be changed.' });
  res.json({ ok: true });
}));

// Checkout: the advanced function runs once per ready offer, all inside one
// database transaction, so the order succeeds or fails as a whole.
app.post('/api/checkout', requireLogin, wrap(async (req, res) => {
  const me = req.session.userId;
  const { firstName, lastName, street, city, postal } = req.body;
  if (!firstName || !lastName || !street || !city || !postal) {
    return res.status(400).json({ error: 'Please fill in your full shipping address.' });
  }
  const billingName = `${firstName.trim()} ${lastName.trim()}`;

  const client = await pool.connect();
  try {
    const { rows: ready } = await client.query(Q.ready_to_checkout, [me]);
    if (!ready.length) return res.status(400).json({ error: 'Nothing in your cart is ready to check out.' });

    await client.query('BEGIN');
    const transactionIds = [];
    for (const offer of ready) {
      // A traded item must still be yours and not listed, or the trade can't happen.
      if (offer.trade_item_id) {
        const owned = await client.query(Q.owns_item, [offer.trade_item_id, me]);
        const listed = await client.query(Q.item_has_active_listing, [offer.trade_item_id]);
        if (!owned.rows.length || listed.rows.length) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'An item you offered in a trade is no longer available. Remove that offer from your cart and try again.' });
        }
      }
      const { rows } = await client.query(Q.accept_offer_and_transact,
        [offer.offer_id, offer.seller_id, billingName, street.trim(), city.trim(), postal.trim()]);
      transactionIds.push(rows[0].transaction_id);
    }
    await client.query('COMMIT');
    res.json({ ok: true, transactionIds });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === 'P0001') return res.status(400).json({ error: err.message });   // RAISE EXCEPTION from the function
    throw err;
  } finally {
    client.release();
  }
}));

// ======================================================== INVENTORY

// My inventory: the MS3 select_inventory, plus whether each item is listed
app.get('/api/items/mine', requireLogin, wrap(async (req, res) => {
  const [items, listed] = await Promise.all([
    pool.query(Q.select_inventory, [req.session.userId]),
    pool.query(Q.listed_item_ids, [req.session.userId]),
  ]);
  const listedIds = new Set(listed.rows.map((r) => r.item_id));
  res.json(items.rows
    .map((i) => ({ ...i, is_listed: listedIds.has(i.item_id) }))
    .sort((a, b) => b.item_id - a.item_id));
}));

app.post('/api/items', requireLogin, wrap(async (req, res) => {
  const { name, company, description } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Item name is required.' });
  const client = await pool.connect();
  try {
    const itemId = await insertAndGetId(client, Q.insert_item,
      [req.session.userId, name.trim(), company || null, description || null]);
    res.status(201).json({ item_id: itemId });
  } finally {
    client.release();
  }
}));

app.delete('/api/items/:id', requireLogin, wrap(async (req, res) => {
  try {
    const result = await pool.query(Q.delete_item, [req.params.id, req.session.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'You can only remove items in your own inventory.' });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'This item has been listed or traded, so it is kept for the record.' });
    }
    throw err;
  }
}));

// ======================================================== EVERYTHING ELSE

require('./features')(app, pool, requireLogin, wrap, insertAndGetId);

// Serve the built React app
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));

// Any other non-API address goes to React, so /listings/5 still works on refresh
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found.' });
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.listen(process.env.PORT || 3001, () => console.log(`API running on port ${process.env.PORT || 3001}`));
