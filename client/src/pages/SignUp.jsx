import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../format';
import { EyeIcon } from '../components/Icons';

export default function SignUp() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/signup', 'POST', form);
      await refresh();
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap">
      <div className="auth">
        <h1>Sign Up</h1>
        <p className="muted small">Create an account to list items, save favorites, and join BitMarket.</p>
        <form className="panel" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Name</label>
            <input type="text" id="name" placeholder="Enter your name" value={form.name} onChange={update('name')} maxLength={100} required />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" placeholder="you@example.com" value={form.email} onChange={update('email')} required />
          </div>
          <div className="field">
            <label htmlFor="phone">Phone</label>
            <input type="tel" id="phone" placeholder="555-555-0100" value={form.phone} onChange={update('phone')} maxLength={16} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="pw">
              <input type={show ? 'text' : 'password'} id="password" placeholder="Create a password (8+ characters)"
                     value={form.password} onChange={update('password')} minLength={8} required />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><EyeIcon /></button>
            </div>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn block" type="submit">Sign up</button>
          <p className="small muted" style={{ textAlign: 'center', marginBottom: 0 }}>
            Already have an account? <Link to="/signin">Sign in</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
