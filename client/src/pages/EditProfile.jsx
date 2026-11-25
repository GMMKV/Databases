import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../format';
import { BackIcon } from '../components/Icons';

export default function EditProfile() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    api(`/api/users/${user.user_id}`).then(({ user: u }) => setForm({
      name: u.name, email: u.email, phone: u.phone, is_private: u.is_private, is_company: u.is_company,
    }));
  }, [user]);

  if (!form) return <main className="wrap page"><p>Loading...</p></main>;

  const update = (field) => (e) =>
    setForm({ ...form, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/me', 'PUT', form);
      await refresh();
      navigate(`/users/${user.user_id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap page">
      <div className="page-head">
        <h1>Edit Profile</h1>
        <Link className="btn ghost sm" to={`/users/${user.user_id}`}><BackIcon /> Back to profile</Link>
      </div>
      <form className="panel" onSubmit={handleSubmit} style={{ maxWidth: 600 }}>
        <div className="field"><label htmlFor="name">Name</label>
          <input type="text" id="name" maxLength={100} value={form.name} onChange={update('name')} required /></div>
        <div className="field"><label htmlFor="email">Email</label>
          <input type="email" id="email" value={form.email} onChange={update('email')} required /></div>
        <div className="field"><label htmlFor="phone">Phone</label>
          <input type="tel" id="phone" maxLength={16} value={form.phone} onChange={update('phone')} required /></div>
        <label className="check field"><input type="checkbox" checked={form.is_private} onChange={update('is_private')} />
          Private profile <span className="muted small">(hide my email and phone from other users)</span></label>
        <label className="check field"><input type="checkbox" checked={form.is_company} onChange={update('is_company')} /> Business account</label>
        {error && <p className="error-text">{error}</p>}
        <button className="btn" type="submit">Save changes</button>
      </form>
    </main>
  );
}
