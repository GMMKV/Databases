import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api, money } from '../format';
import { LockIcon, BackIcon } from '../components/Icons';

export default function Checkout() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [ready, setReady] = useState(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', street: '', city: '', postal: '' });
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  useEffect(() => {
    api('/api/cart')
      .then((rows) => setReady(rows.filter((i) => i.status === 'accepted' && i.listing_status === 'active')))
      .catch(() => setReady([]));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setPlacing(true);
    try {
      const { transactionIds } = await api('/api/checkout', 'POST', form);
      await refresh();   // update the balance in the nav bar
      navigate(transactionIds.length === 1 ? `/orders/${transactionIds[0]}` : '/orders');
    } catch (err) {
      setError(err.message);
      setPlacing(false);
    }
  }

  if (!ready) return <main className="wrap page"><p>Loading...</p></main>;
  if (!ready.length) {
    return (
      <main className="wrap page">
        <h1>Checkout</h1>
        <div className="empty">Nothing in your cart is ready to check out. <Link to="/cart">Back to cart</Link></div>
      </main>
    );
  }

  const total = ready.reduce((sum, i) => sum + Number(i.price || 0), 0);
  const balance = Number(user?.platform_currency || 0);
  const trades = ready.filter((i) => i.give_item);

  return (
    <main className="wrap page">
      <h1>Checkout</h1>
      <form className="split narrow-side" style={{ marginTop: 24 }} onSubmit={handleSubmit}>
        <div className="stack">
          <div className="panel soft">
            <h3>Contact details</h3>
            <div className="field" style={{ marginBottom: 0 }}>
              <label>Email address</label>
              <input type="email" value={user?.email || ''} readOnly />
              <div className="hint">Your receipt goes to the email on your account.</div>
            </div>
          </div>

          <div className="panel soft">
            <h3>Shipping address</h3>
            <div className="cols">
              <div className="field"><label htmlFor="firstName">First name</label>
                <input type="text" id="firstName" placeholder="First name" value={form.firstName} onChange={update('firstName')} required /></div>
              <div className="field"><label htmlFor="lastName">Last name</label>
                <input type="text" id="lastName" placeholder="Last name" value={form.lastName} onChange={update('lastName')} required /></div>
            </div>
            <div className="field"><label htmlFor="street">Street address</label>
              <input type="text" id="street" placeholder="Street address, apartment or suite" maxLength={255} value={form.street} onChange={update('street')} required /></div>
            <div className="cols">
              <div className="field" style={{ marginBottom: 0 }}><label htmlFor="city">City</label>
                <input type="text" id="city" placeholder="City" maxLength={100} value={form.city} onChange={update('city')} required /></div>
              <div className="field" style={{ marginBottom: 0 }}><label htmlFor="postal">Postal code</label>
                <input type="text" id="postal" placeholder="Postal code" maxLength={20} value={form.postal} onChange={update('postal')} required /></div>
            </div>
          </div>

          <div className="panel soft">
            <h3>Payment method</h3>
            <div className="radio-card">
              <input type="radio" checked readOnly />
              <div><strong>BitMarket balance</strong><br /><span className="small muted">Available balance: {money(balance)}</span></div>
            </div>
          </div>
          <Link className="small" to="/cart" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><BackIcon /> Back to Shopping Cart</Link>
        </div>

        <div className="stack">
          <div className="panel gray">
            <h3 style={{ fontSize: 20 }}>Order summary</h3>
            {ready.map((i) => (
              <div key={i.offer_id} className="summary-row">
                <span>{i.receive_item}</span><span>{i.price !== null ? money(i.price) : 'No cash due'}</span>
              </div>
            ))}
            <div className="summary-row total"><span>Total</span><span>{money(total)}</span></div>
            <div className="summary-row small"><span>Balance after order</span><span>{money(balance - total)}</span></div>
            {error && <p className="error-text">{error}</p>}
            <button className="btn block lg" type="submit" style={{ marginTop: 12 }} disabled={placing || total > balance}>
              {placing ? 'Placing order...' : 'Place order'}
            </button>
            {total > balance && <p className="error-text">Not enough Market Cash. <Link to="/cash">Add funds</Link></p>}
            <p className="fine">By placing your order, you agree to BitMarket's Terms of Service.</p>
            <div className="secure"><LockIcon /> Secure checkout</div>
          </div>
          {trades.length > 0 && (
            <div className="panel gray">
              <h3>Item Trade Information</h3>
              {trades.map((i, n) => (
                <div key={i.offer_id} className="summary-row"><span>Trade {n + 1}</span><span>No cash due</span></div>
              ))}
              <p className="small" style={{ marginBottom: 0 }}>You will need to contact the seller to coordinate trades.</p>
            </div>
          )}
        </div>
      </form>
    </main>
  );
}
