import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../format';
import { EyeIcon } from '../components/Icons';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keep, setKeep] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const { refresh } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await api('/api/signin', 'POST', { email, password, keep });
      await refresh();
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap">
      <div className="auth">
        <h1>Sign In</h1>
        <p className="muted small">Welcome back to BitMarket. Enter your details to continue.</p>
        <form className="panel" onSubmit={handleSubmit}>
          <p className="switch-line">Don't have an account? <Link to="/signup">Create One!</Link></p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input type="email" id="email" placeholder="Enter your email" value={email}
                   onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="pw">
              <input type={show ? 'text' : 'password'} id="password" placeholder="Enter your password"
                     value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><EyeIcon /></button>
            </div>
          </div>
          <label className="check field">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Keep me signed in
          </label>
          {error && <p className="error-text">{error}</p>}
          <button className="btn block" type="submit">Sign in</button>
        </form>
      </div>
    </main>
  );
}
