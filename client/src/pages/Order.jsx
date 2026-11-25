import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, money, dateTime, txCode, stars } from '../format';

export default function Order() {
  const { id } = useParams();
  const [tx, setTx] = useState(null);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');

  function load() {
    api(`/api/orders/${id}`).then(setTx).catch((e) => setError(e.message));
  }
  useEffect(load, [id]);

  async function submitReview(e) {
    e.preventDefault();
    setReviewError('');
    try {
      await api(`/api/orders/${id}/review`, 'POST', { rating, comment });
      load(); // show the posted review in place of the form
    } catch (err) {
      setReviewError(err.message);
    }
  }

  async function deleteReview() {
    if (!window.confirm('Delete your review?')) return;
    await api(`/api/reviews/${tx.review.review_id}`, 'DELETE');
    load();
  }

  if (error) return <main className="wrap page"><div className="flash error">{error}</div></main>;
  if (!tx) return <main className="wrap page"><p>Loading...</p></main>;

  const other = tx.is_buyer
    ? { label: 'Seller contact', name: tx.seller_name, email: tx.seller_email }
    : { label: 'Buyer information', name: tx.buyer_name, email: tx.buyer_email };

  return (
    <main className="wrap page">
      <div className="check-head">
        <div className="check-icon">✓</div>
        <h1 style={{ margin: 0 }}>{tx.is_buyer ? 'Thank you for your order!' : 'Your item has sold!'}</h1>
      </div>
      <p className="sub" style={{ marginTop: 6 }}>
        {tx.is_buyer
          ? 'Your order has been placed. Keep your transaction ID for your records.'
          : "Payment is complete. Ship the item to the buyer's address below."}
      </p>

      <div className="split">
        <div className="stack">
          <div className="panel">
            <div className="label" style={{ marginTop: 0 }}>Transaction ID</div>
            <div className="big-price" style={{ fontSize: 26 }}>{txCode(tx.transaction_id)}</div>
            <div className="muted small">{dateTime(tx.created_at)}</div>
          </div>

          <div className="panel">
            <h3>{tx.is_buyer ? 'Order details' : 'Ship to the buyer'}</h3>
            <div className="cols">
              <div>
                <div className="label" style={{ marginTop: 0 }}>Shipping address</div>
                <div>{tx.billing_name}<br />{tx.shipping_address_line1}<br />{tx.shipping_city}, {tx.shipping_postal_code}</div>
              </div>
              <div>
                <div className="label" style={{ marginTop: 0 }}>Item</div>
                <div><Link to={`/listings/${tx.listing_id}`}>{tx.item_name}</Link></div>
                {tx.trade_item_name && (<><div className="label">Traded item</div><div>{tx.trade_item_name}</div></>)}
              </div>
            </div>
          </div>

          {tx.is_buyer && (
            <div className="panel">
              <h3>Review the seller</h3>
              {tx.review ? (
                <>
                  <div className="stars">{stars(tx.review.rating)}</div>
                  {tx.review.comment && <p>{tx.review.comment}</p>}
                  <button className="btn ghost sm" onClick={deleteReview}>Delete review</button>
                </>
              ) : (
                <form onSubmit={submitReview}>
                  <div className="field">
                    <label htmlFor="rating">Rating</label>
                    <select id="rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)} ({n})</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <textarea placeholder={`How was your experience with ${tx.seller_name}?`}
                              value={comment} onChange={(e) => setComment(e.target.value)} />
                  </div>
                  {reviewError && <p className="error-text">{reviewError}</p>}
                  <button className="btn" type="submit">Post review</button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="stack">
          <div className="panel gray">
            <h3>Order summary</h3>
            <div className="summary-row"><span>{tx.item_name}</span><span>{tx.price !== null ? money(tx.price) : 'No cash due'}</span></div>
            <div className="summary-row total"><span>{tx.is_buyer ? 'Total paid' : 'You received'}</span><span>{money(tx.price || 0)}</span></div>
          </div>
          <div className="panel gray">
            <h3>{other.label}</h3>
            <div><strong>{other.name}</strong></div>
            <div className="small">{other.email}</div>
          </div>
          <Link className="btn ghost block" to="/orders">All orders &amp; sales</Link>
        </div>
      </div>
    </main>
  );
}
