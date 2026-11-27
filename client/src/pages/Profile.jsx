import { useEffect, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { api, rating, stars } from '../format';
import { ListingCard, EventCard, Grid } from '../components/Cards';
import { EditIcon } from '../components/Icons';

export default function Profile() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api(`/api/users/${id}`)
      .then((d) => {
        setData(d);
        // Inventory is private, so it's only loaded on your own profile.
        if (d.isMe) api('/api/items/mine').then(setInventory).catch(() => {});
      })
      .catch((e) => setError(e.message));
  }, [id]);

  // Remove an unlisted item from my inventory (delete_item)
  async function removeItem(itemId) {
    if (!window.confirm('Remove this item from your inventory?')) return;
    try {
      await api(`/api/items/${itemId}`, 'DELETE');
      setInventory(inventory.filter((i) => i.item_id !== itemId));
    } catch (err) {
      window.alert(err.message);
    }
  }

  if (error) return <main className="wrap page"><div className="flash error">{error}</div></main>;
  if (!data) return <main className="wrap page"><p>Loading...</p></main>;

  const { user, isMe, listings, reviews, events } = data;
  const tabs = isMe ? ['listings', 'inventory', 'events'] : ['listings', 'events'];
  const tab = tabs.includes(params.get('tab')) ? params.get('tab') : 'listings';
  const reviewCount = Number(user.review_count);

  return (
    <main className="wrap page">
      <div className="panel spread" style={{ padding: '18px 22px' }}>
        <div className="profile-head">
          <div className="avatar xl" aria-hidden="true" />
          <div>
            <h1>{user.name} {user.is_company && <span className="badge">Business</span>}</h1>
            <div className="muted">
              {user.email ? `${user.email}, ` : ''}Average Rating: {rating(user.avg_rating)}
              {reviewCount > 0 && ` (${reviewCount})`}
            </div>
          </div>
        </div>
        {isMe && <Link className="icon-btn" to="/profile/edit" aria-label="Edit profile" style={{ border: 0 }}><EditIcon /></Link>}
      </div>

      <div className="spread" style={{ marginTop: 22 }}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {tabs.map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setParams(t === 'listings' ? {} : { tab: t })}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        {isMe && tab === 'listings' && <Link className="btn ghost sm" to="/listings/new">+ New listing</Link>}
        {isMe && tab === 'inventory' && <Link className="btn ghost sm" to="/items/new">+ Add item</Link>}
        {isMe && tab === 'events' && <Link className="btn ghost sm" to="/events/new">+ New event</Link>}
      </div>

      <div style={{ marginTop: 18 }}>
        {tab === 'listings' && (
          <Grid empty="No active listings.">
            {listings.map((l) => <ListingCard key={l.listing_id} l={l} />)}
          </Grid>
        )}
        {tab === 'inventory' && (
          <Grid empty="Your inventory is empty.">
            {inventory.map((i) => (
              <div key={i.item_id} className="card">
                <div className="thumb">{i.name.charAt(0).toUpperCase()}</div>
                <div className="card-body">
                  <div className="card-title">{i.name}</div>
                  <div className="card-meta">{i.company || ' '}</div>
                  <div style={{ marginTop: 8 }}>
                    {i.is_listed
                      ? <span className="badge green">Listed</span>
                      : (
                        <span className="row">
                          <Link className="btn ghost sm" to={`/listings/new?item=${i.item_id}`}>List it</Link>
                          <button className="btn ghost sm" onClick={() => removeItem(i.item_id)}>Remove</button>
                        </span>
                      )}
                  </div>
                </div>
              </div>
            ))}
          </Grid>
        )}
        {tab === 'events' && (
          <Grid empty="Not hosting any events.">
            {events.map((e) => <EventCard key={e.event_id} e={e} />)}
          </Grid>
        )}
      </div>

      <h2 style={{ fontSize: 30, marginTop: 40 }}>Reviews</h2>
      {reviews.length ? (
        <div className="panel" style={{ padding: '4px 22px' }}>
          {reviews.map((r) => (
            <div key={r.review_id} className="review">
              <div className="spread">
                <Link className="person" to={`/users/${r.author_user_id}`}>
                  <span className="avatar">{r.author_name.charAt(0).toUpperCase()}</span><strong>{r.author_name}</strong>
                </Link>
                <span className="stars">{stars(r.rating)}</span>
              </div>
              {r.comment && <p style={{ margin: '8px 0 0' }}>{r.comment}</p>}
            </div>
          ))}
        </div>
      ) : <div className="empty">No reviews yet.</div>}
    </main>
  );
}
