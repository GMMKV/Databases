import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money, date, txCode } from '../format';

function OrderTable({ rows, otherLabel, empty }) {
  if (!rows.length) return <div className="empty">{empty}</div>;
  return (
    <div className="panel" style={{ padding: '4px 12px' }}>
      <table className="list">
        <thead>
          <tr><th>Order</th><th>Item</th><th>{otherLabel}</th><th>Date</th><th>Paid</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.transaction_id}>
              <td><Link to={`/orders/${r.transaction_id}`}>{txCode(r.transaction_id)}</Link></td>
              <td>
                {r.item_name}
                {r.trade_item_name && <span className="muted small"> (traded for {r.trade_item_name})</span>}
              </td>
              <td>{r.other_party}</td>
              <td className="muted">{date(r.created_at)}</td>
              <td>{r.price !== null ? money(r.price) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/orders').then(setOrders).catch((e) => setError(e.message));
  }, []);

  if (error) return <main className="wrap page"><div className="flash error">{error}</div></main>;
  if (!orders) return <main className="wrap page"><p>Loading...</p></main>;

  return (
    <main className="wrap page">
      <div className="page-head">
        <h1>Orders &amp; Sales</h1>
        {/* A normal link, so the browser downloads the file */}
        <a className="btn ghost sm" href="/api/orders/export.csv">Download CSV</a>
      </div>
      <h2>Purchases</h2>
      <OrderTable rows={orders.filter((o) => o.role === 'purchase')} otherLabel="Seller" empty="You haven't bought anything yet." />
      <h2>Sales</h2>
      <OrderTable rows={orders.filter((o) => o.role === 'sale')} otherLabel="Buyer" empty="You haven't sold anything yet." />
    </main>
  );
}
