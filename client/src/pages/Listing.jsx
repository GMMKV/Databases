import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api, money, rating, date } from '../format';
import { BackIcon, ChevronLeft, ChevronRight, SearchIcon } from '../components/Icons';

export default function Listing() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [offers, setOffers] = useState([]);
  const [negotiating, setNegotiating] = useState(false);
  const [offerPrice, setOfferPrice] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [edit, setEdit] = useState({ price: '', status: 'active' });

  // Trade offers: pick one of my unlisted inventory items (+ optional cash)
  const [trading, setTrading] = useState(false);
  const [myItems, setMyItems] = useState([]);
  const [trade, setTrade] = useState({ itemId: '', cash: '' });

  function loadListing() {
    api(`/api/listings/${id}`)
      .then((l) => {
        setListing(l);
        setEdit({ price: l.asking_price ?? '', status: l.status === 'cancelled' ? 'cancelled' : 'active' });
      })
      .catch((e) => setError(e.message));
  }
  useEffect(loadListing, [id]);

  // Seller: save a new price or status (update_status_price)
  async function saveListing(e) {
    e.preventDefault();
    setMessage('');
    try {
      await api(`/api/listings/${id}`, 'PUT', { asking_price: edit.price, status: edit.status });
      setMessage('Listing updated.');
      loadListing();
    } catch (err) {
      setMessage(err.message);
    }
  }

  // Seller: delete the listing (delete_listing), or cancel it if it has offers
  async function deleteListing() {
    if (!window.confirm('Delete this listing?')) return;
    try {
      const result = await api(`/api/listings/${id}`, 'DELETE');
      if (result.deleted) navigate(`/users/${user.user_id}`);
      else { setMessage(result.message); loadListing(); }
    } catch (err) {
      setMessage(err.message);
    }
  }

  const isSeller = user && listing && user.user_id === listing.seller_id;

  function loadOffers() {
    api(`/api/listings/${id}/offers`).then(setOffers).catch(() => setOffers([]));
  }
  useEffect(() => { if (isSeller) loadOffers(); }, [isSeller, id]);

  async function sendOffer(price) {
    setMessage('');
    try {
      await api(`/api/listings/${id}/offer`, 'POST', price === undefined ? {} : { price });
      navigate('/cart');
    } catch (err) {
      setMessage(err.message);
    }
  }

  function startTrade() {
    setTrading(true);
    setNegotiating(false);
    api('/api/items/mine').then((items) => setMyItems(items.filter((i) => !i.is_listed))).catch(() => setMyItems([]));
  }

  async function sendTrade(e) {
    e.preventDefault();
    setMessage('');
    try {
      await api(`/api/listings/${id}/offer`, 'POST', { item_id: trade.itemId, price: trade.cash });
      navigate('/cart');
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function decide(offerId, decision) {
    try {
      await api(`/api/offers/${offerId}/${decision}`, 'POST');
      loadOffers();
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (error) return <main className="wrap page"><div className="flash error">{error}</div></main>;
  if (!listing) return <main className="wrap page"><p>Loading...</p></main>;

  const active = listing.status === 'active';
  const reviewCount = Number(listing.seller_review_count);

  return (
    <main className="wrap page">
      <div className="page-head">
        <h1>Listing</h1>
        <Link className="btn ghost sm" to="/"><BackIcon /> Back to listings</Link>
      </div>
      {!active && <div className="flash info">This listing is <strong>{listing.status}</strong> and can no longer be bought.</div>}

      <div className="detail">
        <div className="media">
          <div className="hero">
            {listing.item_name.charAt(0).toUpperCase()}
            <span className="arrow left" aria-hidden="true"><ChevronLeft /></span>
            <span className="arrow right" aria-hidden="true"><ChevronRight /></span>
            <span className="zoom" aria-hidden="true"><SearchIcon /></span>
          </div>
          <div className="media-body">
            <div className="name">{listing.item_name}</div>
            <div className="muted small">{[listing.company, `Listed ${date(listing.listing_date_time)}`].filter(Boolean).join(' · ')}</div>
            <div style={{ fontWeight: 600, marginTop: 4 }}>
              {listing.asking_price !== null ? money(listing.asking_price) : `Trade for: ${listing.asking_item}`}
            </div>
          </div>
        </div>

        <div className="side">
          <Link className="person" to={`/users/${listing.seller_id}`}>
            <span className="avatar">{listing.seller_name.charAt(0).toUpperCase()}</span>
            <span>
              <strong>Listed by {listing.seller_name}</strong><br />
              <span className="small muted">Rating: </span>
              <strong className="small">{rating(listing.seller_rating)}{reviewCount > 0 && ` (${reviewCount})`}</strong>
            </span>
          </Link>

          {listing.asking_price !== null && (<><div className="label">Price</div><div className="big-price">{money(listing.asking_price)}</div></>)}
          {listing.asking_item && (<><div className="label">Will trade for</div><div style={{ fontWeight: 600 }}>{listing.asking_item}</div></>)}
          {listing.description && (<><div className="label">Description</div><p style={{ margin: 0 }}>{listing.description}</p></>)}

          <div style={{ marginTop: 26 }}>
            {!active ? null
              : !user ? <Link className="btn block lg" to="/signin">Sign in to buy</Link>
              : isSeller ? <p className="muted" style={{ margin: 0 }}>This is your listing.</p>
              : (
                <div className="stack">
                  {listing.asking_price !== null && (
                    <button className="btn block lg" onClick={() => sendOffer()}>Add to Cart</button>
                  )}
                  {negotiating ? (
                    <form className="row" onSubmit={(e) => { e.preventDefault(); sendOffer(offerPrice); }}>
                      <input type="number" min="0" step="0.01" placeholder="Your price" value={offerPrice}
                             onChange={(e) => setOfferPrice(e.target.value)} required autoFocus style={{ flex: 1 }} />
                      <button className="btn" type="submit">Send offer</button>
                    </form>
                  ) : (
                    <button className="btn ghost block lg" onClick={() => { setNegotiating(true); setTrading(false); }}>Negotiate price</button>
                  )}
                  {listing.asking_item && (trading ? (
                    <form className="stack" onSubmit={sendTrade}>
                      {myItems.length === 0 ? (
                        <p className="small muted" style={{ margin: 0 }}>
                          You have no unlisted items to trade. <Link to="/items/new">Add an item</Link> to your inventory first.
                        </p>
                      ) : (
                        <>
                          <div className="field" style={{ margin: 0 }}>
                            <label htmlFor="trade-item">Item to offer</label>
                            <select id="trade-item" value={trade.itemId} required
                                    onChange={(e) => setTrade({ ...trade, itemId: e.target.value })}>
                              <option value="">Choose from your inventory</option>
                              {myItems.map((i) => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}
                            </select>
                          </div>
                          <div className="field" style={{ margin: 0 }}>
                            <label htmlFor="trade-cash">Add cash (optional)</label>
                            <input type="number" id="trade-cash" min="0" step="0.01" placeholder="0.00" value={trade.cash}
                                   onChange={(e) => setTrade({ ...trade, cash: e.target.value })} />
                          </div>
                          <button className="btn block" type="submit">Send trade offer</button>
                        </>
                      )}
                    </form>
                  ) : (
                    <button className="btn ghost block lg" onClick={startTrade}>Offer a trade</button>
                  ))}
                </div>
              )}
            {isSeller && listing.status !== 'sold' && (
              <form onSubmit={saveListing} style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--line)' }}>
                <h3>Edit listing</h3>
                <div className="cols">
                  <div className="field">
                    <label htmlFor="edit-price">Price (USD)</label>
                    <input type="number" id="edit-price" min="0" step="0.01" value={edit.price}
                           onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="edit-status">Status</label>
                    <select id="edit-status" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                      <option value="active">Active</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
                <div className="row">
                  <button className="btn sm" type="submit">Save changes</button>
                  <button className="btn danger sm" type="button" onClick={deleteListing}>Delete listing</button>
                </div>
              </form>
            )}
            {message && <p className={message === 'Listing updated.' ? 'small muted' : 'error-text'}>{message}</p>}
          </div>
        </div>
      </div>

      {isSeller && (
        <>
          <h2>Offers received</h2>
          {offers.length === 0 ? <div className="empty">No offers yet.</div> : (
            <div className="panel" style={{ padding: '4px 14px' }}>
              <table className="list">
                <thead><tr><th>Buyer</th><th>Offer</th><th>Date</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {offers.map((o) => (
                    <tr key={o.offer_id}>
                      <td><Link to={`/users/${o.buyer_id}`}>{o.buyer_name}</Link></td>
                      <td>{[o.trade_item_name && `Trade: ${o.trade_item_name}`, o.price !== null && money(o.price)].filter(Boolean).join(' + ')}</td>
                      <td className="muted">{date(o.date_time)}</td>
                      <td><span className={`badge ${o.status === 'accepted' ? 'green' : o.status === 'declined' ? 'red' : ''}`}>{o.status}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        {o.status === 'pending' && active && (
                          <span className="row" style={{ justifyContent: 'flex-end' }}>
                            <button className="btn sm" onClick={() => decide(o.offer_id, 'accept')}>Accept</button>
                            <button className="btn ghost sm" onClick={() => decide(o.offer_id, 'decline')}>Decline</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
