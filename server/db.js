const { Pool, types } = require('pg');
require('dotenv').config();

// Event times are stored without a time zone (TIMESTAMP). Return them as the
// exact text that was saved, e.g. "2026-12-20 14:00:00", instead of letting
// Node shift them by the server's time zone.
types.setTypeParser(1114, (value) => value);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // Supabase requires SSL
});

// Compare event times against New York time, the time zone users type them in.
pool.on('connect', (client) => {
  client.query(`SET TIME ZONE 'America/New_York'`).catch(() => {});
});

// A dropped idle connection shouldn't crash the server.
pool.on('error', (err) => console.error('Database connection error:', err.message));

module.exports = pool;
