import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, toInput } from '../format';
import { BackIcon } from '../components/Icons';

// Used for both /events/new and /events/:id/edit
export default function EventForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    event_name: '', event_description: '', location: '', capacity: '', start_time: '', end_time: '',
  });
  const [error, setError] = useState('');

  // When editing, fill the form with the current values.
  useEffect(() => {
    if (!isEdit) return;
    api(`/api/events/${id}`).then((e) => setForm({
      event_name: e.event_name || '',
      event_description: e.event_description || '',
      location: e.location || '',
      capacity: e.capacity,
      start_time: toInput(e.start_time),
      end_time: toInput(e.end_time),
    })).catch((err) => setError(err.message));
  }, [id, isEdit]);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isEdit) {
        await api(`/api/events/${id}`, 'PUT', form);
        navigate(`/events/${id}`);
      } else {
        const { event_id } = await api('/api/events', 'POST', form);
        navigate(`/events/${event_id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="wrap page">
      <div className="page-head">
        <div>
          <h1>{isEdit ? 'Edit Event' : 'Create Event'}</h1>
          <p className="muted small" style={{ margin: 0 }}>Bring the community together. Your event will be public once published.</p>
        </div>
        <Link className="btn ghost sm" to={isEdit ? `/events/${id}` : '/?tab=events'}><BackIcon /> Back to events</Link>
      </div>

      <form className="split" onSubmit={handleSubmit}>
        <div className="stack">
          <div className="panel">
            <h3>Event details</h3>
            <div className="field"><label htmlFor="event_name">Event title *</label>
              <input type="text" id="event_name" maxLength={255} placeholder="Pokémon Collectors Market" value={form.event_name} onChange={update('event_name')} required /></div>
            <div className="field"><label htmlFor="event_description">Description</label>
              <textarea id="event_description" placeholder="Meet fellow collectors to buy, sell, and trade..." value={form.event_description} onChange={update('event_description')} /></div>
            <div className="cols">
              <div className="field" style={{ marginBottom: 0 }}><label htmlFor="location">Location *</label>
                <input type="text" id="location" maxLength={255} placeholder="13th Street" value={form.location} onChange={update('location')} required /></div>
              <div className="field" style={{ marginBottom: 0 }}><label htmlFor="capacity">Capacity *</label>
                <input type="number" id="capacity" min="1" placeholder="150" value={form.capacity} onChange={update('capacity')} required /></div>
            </div>
          </div>
          <div className="panel">
            <h3>Date &amp; time</h3>
            <div className="cols">
              <div className="field"><label htmlFor="start_time">Start *</label>
                <input type="datetime-local" id="start_time" value={form.start_time} onChange={update('start_time')} required /></div>
              <div className="field"><label htmlFor="end_time">End *</label>
                <input type="datetime-local" id="end_time" value={form.end_time} onChange={update('end_time')} required /></div>
            </div>
            <p className="hint" style={{ margin: 0 }}>Time zone: (GMT−05:00) Eastern Time — New York</p>
          </div>
          {error && <p className="error-text">{error}</p>}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Link className="btn ghost" to={isEdit ? `/events/${id}` : '/?tab=events'}>Cancel</Link>
            <button className="btn" type="submit">{isEdit ? 'Save changes' : 'Publish event'}</button>
          </div>
        </div>

        <div className="panel soft">
          <h3>Ready to host?</h3>
          <p className="small muted" style={{ marginTop: 0 }}>
            Your event appears on the Events tab and in search. People can register until it starts, up to your capacity.
          </p>
          <div className="summary-row"><span>Admission</span><strong>Free</strong></div>
          <div className="summary-row"><span>Capacity</span><strong>{form.capacity ? `${form.capacity} attendees` : '—'}</strong></div>
        </div>
      </form>
    </main>
  );
}
