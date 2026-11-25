import { useState } from 'react';
import { useAuth } from '../AuthContext';
import { api, money } from '../format';

const PRESETS = [500, 1000];

export default function Cash() {
  const { user, refresh } = useAuth();
  const [amount, setAmount] = useState('500');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const value = Math.max(0, Number(amount) || 0);
  const balance = Number(user?.platform_currency || 0);

  async function purchase(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/cash', 'POST', { amount: value });
      await refresh();   // nav bar balance updates right away
      setMessage({ type: 'success', text: `Added ${money(value)} in Market Cash.` });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
    setBusy(false);
  }

  return (
    <main className="wrap page">
      <form onSubmit={purchase} style={{ maxWidth: 720, margin: '0 auto' }}>
        <h1 style={{ fontSize: 36 }}>Purchase Market Cash</h1>
        <p className="muted small">Buy a custom amount of Market Cash. Your existing balance will not be used for this purchase.</p>
        {message && <div className={`flash ${message.type}`}>{message.text}</div>}

        <div className="spread small" style={{ marginTop: 18 }}>
          <div><strong>Conversion</strong><br /><span className="muted">1 USD = 1 Market Cash</span></div>
          <div style={{ textAlign: 'right' }}><strong>Current balance</strong><br /><span className="muted">{balance.toLocaleString('en-US')} Market Cash</span></div>
        </div>

        <h3 style={{ marginTop: 22, marginBottom: 6 }}>Amount</h3>
        <label htmlFor="amount" className="small" style={{ fontWeight: 500 }}>Custom amount</label>
        <div className="row" style={{ alignItems: 'stretch' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', fontWeight: 600 }}>$</span>
            <input type="number" id="amount" min="1" max="10000" step="0.01" value={amount}
                   onChange={(e) => setAmount(e.target.value)} required style={{ paddingLeft: 26, fontWeight: 600 }} />
          </div>
          <div className="amount-pills">
            {PRESETS.map((p) => (
              <button key={p} type="button" className={`btn ghost sm ${value === p ? 'active' : ''}`} onClick={() => setAmount(String(p))}>${p}</button>
            ))}
            <button type="button" className={`btn ghost sm ${!PRESETS.includes(value) ? 'active' : ''}`}
                    onClick={() => document.getElementById('amount').focus()}>Custom</button>
          </div>
        </div>

        <h3 style={{ marginTop: 22, marginBottom: 8 }}>Summary</h3>
        <div className="panel soft">
          <div className="summary-row"><span>You pay</span><strong>{money(value)}</strong></div>
          <div className="summary-row"><span>You receive</span><strong>{value.toLocaleString('en-US')} Market Cash</strong></div>
          <div className="summary-row"><span>New balance</span><strong>{(balance + value).toLocaleString('en-US')} Market Cash</strong></div>
          <div className="summary-row total" style={{ borderTopColor: 'var(--line)' }}><span>Total</span><span>{money(value)}</span></div>
        </div>

        <button className="btn" type="submit" style={{ marginTop: 18 }} disabled={busy || value < 1}>Purchase Market Cash</button>
        <p className="small muted">Demo checkout: no real payment is taken. Your balance is updated right away.</p>
      </form>
    </main>
  );
}
