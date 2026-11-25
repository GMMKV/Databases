import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../format';
import { LockIcon } from '../components/Icons';

export default function Cart() {
  const [items, setItems] = useState(null);

  useEffect(() => {
    api('/api/cart').then(setItems).catch(() => setItems([]));
  }, []);

  async function remove(offerId) {
    await api(`/api/cart/${offerId}`, 'DELETE');
    setItems(items.filter((i) => i.offer_id !== offerId));   // update without reloading
  }

  if (!items) return <main className="wrap page"><p>Loading...</p></main>;

  const ready = items.filter((i) => i.status === 'accepted' && i.listing_status === 'active');
  const waiting = items.filter((i) => i.status === 'pending' && i.listing_status === 'active');
  const closed = items.filter((i) => i.status === 'declined' || i.listing_status !== 'active');
  const total = ready.reduce((sum, i) => sum + Number(i.price || 0), 0);

  function LineItem({ i, note }) {
    const isTrade = Boolean(i.give_item);
    return (
      <div className="line-item">
        <div className="top">
          <span className="badge">{isTrade ? 'Trade' : 'Purchase'}</span>
          <span className="muted">{isTrade ? 'Item for item' : `from ${i.seller_name}`}</span>
          <span className="amount">{i.price !== null ? money(i.price) : 'No cash due'}</span>
        </div>
        <div className="main">
          <div className="pic"><span>{i.receive_item.charAt(0)}</span></div>
          <div className="grow">
            <Link className="title" to={`/listings/${i.listing_id}`} style={{ textDecoration: 'none' }}>{i.receive_item}</Link>
            {isTrade ? (
              <>
                <div className="meta">You will give: {i.give_item}</div>
                <div className="meta">You will receive: {i.receive_item}</div>
              </>
            ) : (
              <div className="meta">
                Price: {money(i.price)}
                {i.asking_price !== null && Number(i.price) !== Number(i.asking_price) && ` (asking ${money(i.asking_price)})`}
              </div>
            )}
            {note && <div className="meta" style={{ marginTop: 4 }}><span className={`badge ${note.red ? 'red' : ''}`}>{note.text}</span></div>}
          </div>
          <button className="btn ghost sm" onClick={() => remove(i.offer_id)}>Remove</button>
        </div>
      </div>
    );
  }

  return (
    <main className="wrap page">
      <h1>Shopping Cart</h1>
      <div className="split narrow-side" style={{ marginTop: 24 }}>
        <div>
          {items.length === 0 && <div className="empty">Your cart is empty. <Link to="/">Browse listings</Link></div>}
          {ready.map((i) => <LineItem key={i.offer_id} i={i} />)}
          {waiting.length > 0 && <h2>Waiting for the seller</h2>}
          {waiting.map((i) => <LineItem key={i.offer_id} i={i} note={{ text: 'Waiting for the seller to accept' }} />)}
          {closed.length > 0 && <h2>Closed</h2>}
          {closed.map((i) => (
            <LineItem key={i.offer_id} i={i}
                      note={{ text: i.status === 'declined' ? 'Declined by the seller' : 'No longer available', red: true }} />
          ))}
        </div>

        <div className="panel gray">
          <h3 style={{ fontSize: 20 }}>Order summary</h3>
          {ready.length === 0 && <div className="summary-row muted"><span>Nothing ready yet</span></div>}
          {ready.map((i) => (
            <div key={i.offer_id} className="summary-row">
              <span>{i.receive_item} {i.give_item ? 'trade' : 'purchase'}</span>
              <span>{i.price !== null ? money(i.price) : 'No cash due'}</span>
            </div>
          ))}
          <div className="summary-row total"><span>Total</span><span>{money(total)}</span></div>
          {ready.length > 0
            ? <Link className="btn block lg" to="/checkout" style={{ marginTop: 12 }}>Checkout</Link>
            : <button className="btn block lg" style={{ marginTop: 12 }} disabled>Checkout</button>}
          <p className="fine">By placing your order, you agree to BitMarket's Terms of Service.</p>
          <div className="secure"><LockIcon /> Secure checkout</div>
        </div>
      </div>
    </main>
  );
}
