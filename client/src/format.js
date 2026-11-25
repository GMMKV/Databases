// Small display helpers shared by the pages.

export function money(v) {
  if (v === null || v === undefined) return '';
  return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function rating(v) {
  return v === null || v === undefined ? 'No ratings yet' : Number(v).toFixed(1);
}

// Works for both "2026-12-20 14:00:00" (event times) and ISO strings.
export function dateTime(v) {
  if (!v) return '';
  const d = new Date(String(v).replace(' ', 'T'));
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function date(v) {
  if (!v) return '';
  const d = new Date(String(v).replace(' ', 'T'));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// "2026-12-20 14:00:00" -> "2026-12-20T14:00" for <input type="datetime-local">
export function toInput(v) {
  return v ? String(v).replace(' ', 'T').slice(0, 16) : '';
}

export function txCode(id) {
  return 'BM-' + String(id).padStart(6, '0');
}

export function stars(n) {
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

// fetch() helper: sends JSON, returns parsed JSON, throws with the server's message.
export async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
