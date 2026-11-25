import { Link } from 'react-router-dom';
import { money, dateTime } from '../format';

const initial = (s) => (s || '?').trim().charAt(0).toUpperCase();

export function ListingCard({ l }) {
  return (
    <Link className="card" to={`/listings/${l.listing_id}`}>
      <div className="thumb">{initial(l.item_name)}</div>
      <div className="card-body">
        <div className="card-title">{l.item_name}</div>
        <div className="card-meta">{[l.company, l.seller_name].filter(Boolean).join(' · ') || ' '}</div>
        <div className="card-price">
          {l.asking_price !== null ? money(l.asking_price) : `Trade for: ${l.asking_item}`}
        </div>
      </div>
    </Link>
  );
}

export function EventCard({ e }) {
  return (
    <Link className="card" to={`/events/${e.event_id}`}>
      <div className="thumb">{initial(e.event_name || e.location)}</div>
      <div className="card-body">
        <div className="card-title">{e.event_name || 'Event'}</div>
        <div className="card-meta">{e.location}</div>
        <div className="card-meta">
          {dateTime(e.start_time)}
          {e.attendee_count !== undefined && ` · ${e.attendee_count}/${e.capacity} going`}
        </div>
      </div>
    </Link>
  );
}

export function Grid({ children, empty }) {
  const list = Array.isArray(children) ? children : [children];
  if (!list.length) return <div className="empty">{empty}</div>;
  return <div className="grid">{children}</div>;
}
