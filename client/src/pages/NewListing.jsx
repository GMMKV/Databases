import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, money } from '../format';
import { BackIcon } from '../components/Icons';

export default function NewListing() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [items, setItems] = useState([]);
  const [itemId, setItemId] = useState(params.get('item') || 'new');
  const [newItem, setNewItem] = useState({ name: '', company: '', description: '' });
  const [price, setPrice] = useState('');
  const [askingItem, setAskingItem] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/items/mine').then((rows) => setItems(rows.filter((i) => !i.is_listed))).catch(() => {});
  }, []);

  const updateItem = (field) => (e) => setNewItem({ ...newItem, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      let id = itemId;
      if (itemId === 'new') id = (await api('/api/items', 'POST', newItem)).item_id;   // add to inventory first
      const { listing_id } = await api('/api/listings', 'POST', { item_id: id, asking_price: price, asking_item: askingItem });
      navigate(`/listings/${listing_id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap page">
      <div className="page-head">
        <div>
          <h1>Create a Listing</h1>
          <p className="muted small" style={{ margin: 0 }}>Put your item on BitMarket. Your listing will be public once published.</p>
        </div>
        <Link className="btn ghost sm" to="/"><BackIcon /> Back to listings</Link>
      </div>

      <form className="split" onSubmit={handleSubmit}>
        <div className="panel">
          <h3>Listing details</h3>
          <div className="field">
            <label htmlFor="item">Item *</label>
            <select id="item" value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="new">+ New item</option>
              {items.map((i) => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}
            </select>
          </div>
          {itemId === 'new' && (
            <>
              <div className="field"><label htmlFor="name">Item title *</label>
                <input type="text" id="name" placeholder="Pikachu plush - 1998 movie edition" value={newItem.name} onChange={updateItem('name')} required /></div>
              <div className="field"><label htmlFor="company">Brand / maker</label>
                <input type="text" id="company" placeholder="Nintendo" value={newItem.company} onChange={updateItem('company')} /></div>
              <div className="field"><label htmlFor="description">Description *</label>
                <textarea id="description" placeholder="Condition, model, what's included..." value={newItem.description} onChange={updateItem('description')} required /></div>
            </>
          )}
          <div className="cols">
            <div className="field"><label htmlFor="price">Price (USD)</label>
              <input type="number" id="price" min="0" step="0.01" placeholder="240.00" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
            <div className="field"><label htmlFor="asking">Asking item</label>
              <input type="text" id="asking" maxLength={50} placeholder="e.g. Any Pokemon card" value={askingItem} onChange={(e) => setAskingItem(e.target.value)} /></div>
          </div>
          <p className="hint" style={{ marginTop: -6 }}>Set a price, an item you'd trade for, or both.</p>
          {error && <p className="error-text">{error}</p>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link className="btn ghost" to="/">Cancel</Link>
            <button className="btn" type="submit">Publish listing</button>
          </div>
        </div>

        <div className="panel soft">
          <h3>Ready to sell?</h3>
          <p className="small muted" style={{ marginTop: 0 }}>
            Buyers can add your item to their cart at your price, or send you a lower offer for you to accept.
          </p>
          <div className="summary-row"><span>Item price</span><strong>{price ? money(price) : '—'}</strong></div>
          {askingItem && <div className="summary-row"><span>Will trade for</span><strong>{askingItem}</strong></div>}
        </div>
      </form>
    </main>
  );
}
