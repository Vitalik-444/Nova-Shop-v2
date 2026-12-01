// Відновлює дамп (pg_restore) у чисту БД та перевіряє кількість рядків після відновлення.
// Запуск: npm run db:restore [-- path/to/file.dump] [--target=myproject_restore]
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { Client } = require('pg');
require('dotenv').config();

const DUMPS_DIR = path.join(__dirname, '..', 'db', 'backup', 'dumps');
const baseUrl = process.env.DATABASE_MIGRATOR_URL || process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/myproject';
const isCloudDb = baseUrl && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1');
const ssl = isCloudDb ? { rejectUnauthorized: false } : false;

const TABLES = [
    'users',
    'categories',
    'products',
    'orders',
    'order_items',
    'product_reviews',
    'orders_audit',
    'product_discounts_audit',
];

function resolveDumpFile() {
    const argFile = process.argv.slice(2).find((a) => !a.startsWith('--'));
    if (argFile) return path.resolve(argFile);
    if (!fs.existsSync(DUMPS_DIR)) return null;
    const files = fs.readdirSync(DUMPS_DIR)
        .filter((f) => f.endsWith('.dump'))
        .sort()
        .reverse();
    return files.length ? path.join(DUMPS_DIR, files[0]) : null;
}

function hasLocalBinary(bin) {
    const res = spawnSync(bin, ['--version'], { stdio: 'ignore' });
    return res.status === 0;
}

async function recreateTargetDb(adminUrl, targetDb) {
    const client = new Client({ connectionString: adminUrl, ssl });
    await client.connect();
    try {
        const safeName = targetDb.replace(/"/g, '""');
        await client.query(`DROP DATABASE IF EXISTS "${safeName}"`);
        await client.query(`CREATE DATABASE "${safeName}"`);
    } finally {
        await client.end();
    }
}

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

(async () => {
    const dumpFile = resolveDumpFile();
    if (!dumpFile || !fs.existsSync(dumpFile)) {
        console.error('Дамп не знайдено. Спочатку запустіть: npm run db:backup');
        process.exit(1);
    }

    const targetArg = process.argv.find((a) => a.startsWith('--target='));
    const targetDb = targetArg ? targetArg.split('=')[1] : 'myproject_restore';

    const parsed = new URL(baseUrl);
    const adminUrl = new URL(baseUrl);
    adminUrl.pathname = '/postgres';
    const targetUrl = new URL(baseUrl);
    targetUrl.pathname = `/${targetDb}`;
    const user = decodeURIComponent(parsed.username || 'postgres');

    console.log(`1. Створення чистої БД "${targetDb}"...`);
    await recreateTargetDb(adminUrl.toString(), targetDb);

    console.log(`2. Відновлення з ${path.relative(process.cwd(), dumpFile)}...`);
    let result;
    if (hasLocalBinary('pg_restore')) {
        result = spawnSync('pg_restore', ['--no-owner', '--dbname', targetUrl.toString(), dumpFile], {
            stdio: 'inherit',
        });
    } else {
        const dumpBytes = fs.readFileSync(dumpFile);
        result = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_restore', '-U', user, '-d', targetDb, '--no-owner'], {
            input: dumpBytes,
            stdio: ['pipe', 'inherit', 'inherit'],
        });
    }

    if (result.status !== 0) {
        console.warn(`pg_restore завершився зі статусом ${result.status} (перевірте вивід вище).`);
    }

    console.log(`3. Перевірка кількості рядків у "${targetDb}" ПІСЛЯ відновлення...`);
    const counts = await getRowCounts(targetUrl.toString());
    console.table(counts);
})().catch((err) => {
    console.error('Restore failed:', err.message);
    process.exit(1);
});
