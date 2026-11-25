import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../format';
import { ListingCard, EventCard, Grid } from '../components/Cards';

export default function Home() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'events' ? 'events' : 'listings';
  const sort = params.get('sort') || 'newest';
  const [listings, setListings] = useState(null);
  const [events, setEvents] = useState(null);

  useEffect(() => {
    api(`/api/browse?sort=${sort}`).then(setListings).catch(() => setListings([]));
  }, [sort]);
  useEffect(() => {
    api('/api/events').then(setEvents).catch(() => setEvents([]));
  }, []);

  const setTab = (t) => setParams(t === 'events' ? { tab: 'events' } : {});

  return (
    <main className="wrap" style={{ paddingBottom: 80 }}>
      <div className="switch">
        <button className={tab === 'listings' ? 'active' : ''} onClick={() => setTab('listings')}>Listings</button>
        <button className={tab === 'events' ? 'active' : ''} onClick={() => setTab('events')}>Events</button>
      </div>

      {tab === 'listings' ? (
        <>
          <div className="page-head">
            <h1>Listings</h1>
            <div className="row">
              <select value={sort} aria-label="Sort listings" style={{ width: 'auto', borderRadius: 999 }}
                      onChange={(e) => setParams({ sort: e.target.value })}>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
              </select>
              {user && <Link className="btn ghost sm" to="/listings/new">+ Sell</Link>}
            </div>
          </div>
          {listings === null ? <p>Loading...</p> : (
            <Grid empty="No active listings yet.">
              {listings.map((l) => <ListingCard key={l.listing_id} l={l} />)}
            </Grid>
          )}
        </>
      ) : (
        <>
          <div className="page-head">
            <h1>Events</h1>
            {user && <Link className="btn ghost sm" to="/events/new">+ New event</Link>}
          </div>
          {events === null ? <p>Loading...</p> : (
            <Grid empty="No upcoming events.">
              {events.map((e) => <EventCard key={e.event_id} e={e} />)}
            </Grid>
          )}
        </>
      )}
    </main>
  );
}
