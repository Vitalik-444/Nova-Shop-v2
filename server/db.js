const { Pool } = require('pg');
require('dotenv').config();

// Застосунок підключається до бази даних (підтримує локальний Docker та хмарні Postgres: Render, Neon тощо)
const isProd = process.env.NODE_ENV === 'production';
const connectionString = process.env.DATABASE_URL || (isProd ? '' : 'postgres://app_user:app_pass@localhost:5433/myproject');
if (!connectionString) {
    throw new Error('DATABASE_URL must be set in production');
}
const ssl = (connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'))
    ? { rejectUnauthorized: false }
    : false;

const pool = new Pool({
    connectionString,
    ssl,
    max: 10
});

pool.on('error', err => console.error('PG pool error:', err.message));

/** Виконує fn(client) в одній транзакції (BEGIN/COMMIT, при помилці — ROLLBACK). */
async function withTransaction(fn) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
    } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
    } finally {
        client.release();
    }
}

module.exports = { pool, query: (...a) => pool.query(...a), withTransaction };
