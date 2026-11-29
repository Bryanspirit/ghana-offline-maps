import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://godseye:godseye@localhost:5436/godseye',
  // pg's default is no timeout at all — a DB outage would hang every
  // request indefinitely instead of failing fast into the routes' catch.
  connectionTimeoutMillis: 5000,
});

// Without this, an error on an idle pooled client (dropped connection,
// Postgres restart) is an uncaught exception that crashes the process.
pool.on('error', (err) => {
  console.error('Unexpected error on idle Postgres client:', err);
});
