import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../format';
import { BackIcon } from '../components/Icons';

export default function NewItem() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', company: '', description: '' });
  const [error, setError] = useState('');
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/items', 'POST', form);
      navigate(`/users/${user.user_id}?tab=inventory`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap page">
      <div className="page-head">
        <div>
          <h1>Add Item to Inventory</h1>
          <p className="muted small" style={{ margin: 0 }}>Keep track of an item privately. Adding it here does not create a public listing.</p>
        </div>
        {user && <Link className="btn ghost sm" to={`/users/${user.user_id}?tab=inventory`}><BackIcon /> Back to inventory</Link>}
      </div>

      <form className="split" onSubmit={handleSubmit}>
        <div className="panel">
          <h3>Item details</h3>
          <div className="field"><label htmlFor="name">Item name *</label>
            <input type="text" id="name" placeholder="Pikachu plush - 1998 movie edition" maxLength={255} value={form.name} onChange={update('name')} required /></div>
          <div className="field"><label htmlFor="company">Brand / maker</label>
            <input type="text" id="company" placeholder="Nintendo" maxLength={255} value={form.company} onChange={update('company')} /></div>
          <div className="field"><label htmlFor="description">Description</label>
            <textarea id="description" placeholder="Condition, model, what's included..." value={form.description} onChange={update('description')} /></div>
          {error && <p className="error-text">{error}</p>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link className="btn ghost" to="/">Cancel</Link>
            <button className="btn" type="submit">Add to inventory</button>
          </div>
        </div>
        <div className="panel soft">
          <h3>Only visible to you</h3>
          <p className="small muted" style={{ marginTop: 0 }}>
            Your inventory is private. Other users only see an item once you list it.
          </p>
          <h3 style={{ marginTop: 18 }}>List it when you're ready</h3>
          <p className="small muted" style={{ margin: 0 }}>Choose it on the Create a Listing page to set a price and publish it.</p>
        </div>
      </form>
    </main>
  );
}
