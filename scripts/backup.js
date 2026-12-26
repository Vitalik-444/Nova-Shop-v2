// Створює бінарний дамп PostgreSQL (pg_dump -Fc) і фіксує кількість рядків до бекапу.
// Запуск: npm run db:backup
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { Client } = require('pg');
require('dotenv').config();

const DUMPS_DIR = path.join(__dirname, '..', 'db', 'backup', 'dumps');
const isProd = process.env.NODE_ENV === 'production';
const url = process.env.DATABASE_MIGRATOR_URL || process.env.DATABASE_URL || (isProd ? '' : 'postgres://postgres:postgres@localhost:5433/myproject');
if (!url) {
    throw new Error('DATABASE_MIGRATOR_URL or DATABASE_URL must be set in production');
}
const isCloudDb = url && !url.includes('localhost') && !url.includes('127.0.0.1');
const ssl = isCloudDb ? { rejectUnauthorized: false } : false;

const TABLES = [
    'users',
    'categories',
    'products',
    'orders',
    'order_items',
    'user_cart',
    'user_favorites',
    'user_viewed_products',
    'product_reviews',
    'password_reset_tokens',
    'assistant_logs',
    'orders_audit',
    'product_discounts_audit',
];

async function getRowCounts(connectionString) {
    const client = new Client({ connectionString, ssl });
    await client.connect();
    try {
        const counts = {};
        for (const tbl of TABLES) {
            try {
                const res = await client.query(`SELECT COUNT(*)::int AS cnt FROM ${tbl}`);
                counts[tbl] = res.rows[0].cnt;
            } catch {
                counts[tbl] = null;
            }
        }
        return counts;
    } finally {
        await client.end();
    }
}

function hasLocalBinary(bin) {
    const res = spawnSync(bin, ['--version'], { stdio: 'ignore' });
    return res.status === 0;
}

(async () => {
    fs.mkdirSync(DUMPS_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outFile = path.join(DUMPS_DIR, `novashop_${stamp}.dump`);

    console.log('1. Підрахунок рядків у таблицях ДО бекапу...');
    const counts = await getRowCounts(url);
    console.table(counts);

    console.log(`2. Створення дампу -> ${path.relative(process.cwd(), outFile)}`);
    let result;
    if (hasLocalBinary('pg_dump')) {
        result = spawnSync('pg_dump', ['--format=custom', '--file', outFile, url], {
            stdio: ['ignore', 'inherit', 'inherit'],
        });
    } else {
        const parsed = new URL(url);
        const dbName = decodeURIComponent(parsed.pathname.slice(1)) || 'myproject';
        const user = decodeURIComponent(parsed.username || 'postgres');
        const outStream = fs.openSync(outFile, 'w');
        result = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', user, '-d', dbName, '-Fc'], {
            stdio: ['ignore', outStream, 'inherit'],
        });
        fs.closeSync(outStream);
    }

    if (result.status !== 0) {
        if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
        console.error('Помилка створення дампу. Переконайтесь, що PostgreSQL/Docker запущений.');
        process.exit(result.status || 1);
    }

    const metaFile = `${outFile}.meta.json`;
    fs.writeFileSync(metaFile, JSON.stringify({
        createdAt: new Date().toISOString(),
        dumpFile: path.basename(outFile),
        counts,
    }, null, 2));

    const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
    console.log(`Готово! Розмір файлу: ${sizeKb} KB (метадані: ${path.relative(process.cwd(), metaFile)})`);
})().catch((err) => {
    console.error('Backup failed:', err.message);
    process.exit(1);
});
