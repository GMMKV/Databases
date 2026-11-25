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

  useEffect(() => {
    api(`/api/listings/${id}`).then(setListing).catch((e) => setError(e.message));
  }, [id]);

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
              : isSeller ? <p className="muted">This is your listing.</p>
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
                    <button className="btn ghost block lg" onClick={() => setNegotiating(true)}>Negotiate price</button>
                  )}
                </div>
              )}
            {message && <p className="error-text">{message}</p>}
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
                      <td>{o.price !== null ? money(o.price) : ''}{o.trade_item_name && ` + ${o.trade_item_name}`}</td>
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
