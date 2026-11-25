import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, rating } from '../format';
import { ListingCard, EventCard, Grid } from '../components/Cards';

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const sort = params.get('sort') || 'newest';
  const [results, setResults] = useState(null);

  useEffect(() => {
    setResults(null);
    api(`/api/search?q=${encodeURIComponent(q)}&sort=${sort}`)
      .then(setResults)
      .catch(() => setResults({ listings: [], users: [], events: [] }));
  }, [q, sort]);

  if (!results) return <main className="wrap page"><p>Searching...</p></main>;
  const { listings, users, events } = results;

  return (
    <main className="wrap page">
      <div className="page-head">
        <div>
          <h1>Results for “{q}”</h1>
          <p className="muted" style={{ margin: 0 }}>
            {listings.length} listings · {users.length} profiles · {events.length} events
          </p>
        </div>
        <select value={sort} aria-label="Sort listings" style={{ width: 'auto', borderRadius: 999 }}
                onChange={(e) => setParams({ q, sort: e.target.value })}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </div>

      <h2>Listings</h2>
      <Grid empty="No listings match.">{listings.map((l) => <ListingCard key={l.listing_id} l={l} />)}</Grid>

      <h2>Profiles</h2>
      <Grid empty="No profiles match.">
        {users.map((u) => (
          <Link key={u.user_id} className="card" to={`/users/${u.user_id}`}>
            <div className="card-body row" style={{ padding: 16 }}>
              <span className="avatar">{u.name.charAt(0).toUpperCase()}</span>
              <div>
                <div className="card-title">{u.name}</div>
                <div className="card-meta">Rating: {rating(u.avg_rating)}</div>
              </div>
            </div>
          </Link>
        ))}
      </Grid>

      <h2>Events</h2>
      <Grid empty="No upcoming events match.">{events.map((e) => <EventCard key={e.event_id} e={e} />)}</Grid>
    </main>
  );
}
