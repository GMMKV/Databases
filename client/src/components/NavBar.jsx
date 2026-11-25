import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { money } from '../format';
import { SearchIcon, UserIcon, CartIcon, PlusIcon } from './Icons';

// A round icon button that opens a small dropdown menu.
function Menu({ icon, label, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location]);          // close after navigating
  useEffect(() => {                                       // close when clicking elsewhere
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  return (
    <div className="menu" ref={ref}>
      <button className="icon-btn" aria-label={label} onClick={() => setOpen(!open)}>{icon}</button>
      {open && <div className="menu-list">{children}</div>}
    </div>
  );
}

export default function NavBar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');

  // Keep the box in sync when arriving on a search results page.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQ(location.pathname === '/search' ? params.get('q') || '' : '');
  }, [location]);

  function search(e) {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <header className="nav">
      <div className="wrap">
        <Link className="brand" to="/"><span className="brand-mark">M</span><span>BitMarket</span></Link>

        <form className="search" onSubmit={search} role="search">
          <SearchIcon />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search listings, profiles, or events" aria-label="Search" />
        </form>

        {user ? (
          <>
            <Menu icon={<PlusIcon />} label="Create">
              <Link to="/listings/new">Create a listing</Link>
              <Link to="/items/new">Add item to inventory</Link>
              <Link to="/events/new">Create an event</Link>
            </Menu>
            <Menu icon={<UserIcon />} label="Account">
              <Link to={`/users/${user.user_id}`}>
                <strong>{user.name}</strong><br /><span className="muted small">View profile</span>
              </Link>
              <hr />
              <Link to="/orders">Orders &amp; sales</Link>
              <Link to="/profile/edit">Edit profile</Link>
              <Link to="/cash">Purchase Market Cash</Link>
              <hr />
              <button onClick={async () => { await signOut(); navigate('/signin'); }}>Sign out</button>
            </Menu>
            <Link className="icon-btn" to="/cart" aria-label="Cart"><CartIcon /></Link>
            <Link className="balance" to="/cash" title="Add Market Cash">
              <small>Balance</small><strong>{money(user.platform_currency)}</strong>
            </Link>
          </>
        ) : (
          <>
            <Link className="btn ghost sm" to="/signin">Sign in</Link>
            <Link className="btn sm" to="/signup">Sign up</Link>
          </>
        )}
      </div>
    </header>
  );
}
