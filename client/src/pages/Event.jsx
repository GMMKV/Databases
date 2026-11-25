import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api, dateTime } from '../format';
import { BackIcon, ChevronLeft, ChevronRight, SearchIcon } from '../components/Icons';

export default function Event() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    api(`/api/events/${id}`).then(setEvent).catch((e) => setError(e.message));
  }
  useEffect(load, [id, user]);

  // Register or unregister, then reload so the count and button update in place.
  async function toggleRegistration() {
    setBusy(true);
    setMessage('');
    try {
      await api(`/api/events/${id}/register`, event.is_registered ? 'DELETE' : 'POST');
      setMessage(event.is_registered ? 'You are no longer registered.' : "You're registered!");
      load();
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  }

  async function deleteEvent() {
    if (!window.confirm('Delete this event? Registrations will be removed too.')) return;
    try {
      await api(`/api/events/${id}`, 'DELETE');
      navigate('/?tab=events');
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (error) return <main className="wrap page"><div className="flash error">{error}</div></main>;
  if (!event) return <main className="wrap page"><p>Loading...</p></main>;

  const title = event.event_name || 'Event';
  const isFull = event.attendees.length >= event.capacity;

  return (
    <main className="wrap page">
      <div className="page-head">
        <h1>Event</h1>
        <Link className="btn ghost sm" to="/?tab=events"><BackIcon /> Back to events</Link>
      </div>

      <div className="detail">
        <div className="media">
          <div className="hero">
            {title.charAt(0).toUpperCase()}
            <span className="arrow left" aria-hidden="true"><ChevronLeft /></span>
            <span className="arrow right" aria-hidden="true"><ChevronRight /></span>
            <span className="zoom" aria-hidden="true"><SearchIcon /></span>
          </div>
          <div className="media-body">
            <div className="name">{title}</div>
            <div className="muted small">{event.location}</div>
            <div className="small" style={{ marginTop: 4 }}>{dateTime(event.start_time)} – {dateTime(event.end_time)}</div>
            {event.event_description && <p style={{ fontWeight: 600, marginBottom: 0 }}>{event.event_description}</p>}
          </div>
        </div>

        <div className="side">
          <Link className="person" to={`/users/${event.user_id}`}>
            <span className="avatar">{event.host_name.charAt(0).toUpperCase()}</span>
            <span><strong>Listed by {event.host_name}</strong></span>
          </Link>
          <div className="label">Location</div>
          <div className="big-text">{event.location}</div>
          <div className="label">Attendees</div>
          <div className="row" style={{ gap: 12 }}>
            <span>{event.attendees.length} attending <span className="muted">· {event.capacity} spots</span></span>
            <span style={{ display: 'flex', paddingLeft: 6 }}>
              {event.attendees.slice(0, 5).map((a) => (
                <span key={a.user_id} className="avatar sm" title={a.name}>{a.name.charAt(0)}</span>
              ))}
            </span>
          </div>

          <div style={{ marginTop: 26 }}>
            {event.has_started ? (
              <button className="btn block lg" disabled>This event has started</button>
            ) : !user ? (
              <Link className="btn block lg" to="/signin">Sign in to register</Link>
            ) : (
              <button className={`btn block lg ${event.is_registered ? 'ghost' : ''}`} onClick={toggleRegistration}
                      disabled={busy || (!event.is_registered && isFull)}>
                {event.is_registered ? 'Cancel registration' : isFull ? 'Event is full' : 'Register for Event'}
              </button>
            )}
            {message && <p className="small muted" style={{ marginBottom: 0 }}>{message}</p>}
          </div>

          {event.is_host && (
            <div style={{ marginTop: 26, paddingTop: 20, borderTop: '1px solid var(--line)' }}>
              <h3>Manage your event</h3>
              <div className="row">
                <Link className="btn sm" to={`/events/${id}/edit`}>Edit event</Link>
                <button className="btn danger sm" onClick={deleteEvent}>Delete event</button>
              </div>
              {event.attendees.length > 0 && (
                <p className="small" style={{ marginBottom: 0 }}>
                  <span className="muted">Who's coming: </span>{event.attendees.map((a) => a.name).join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
