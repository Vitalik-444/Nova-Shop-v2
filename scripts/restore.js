// Відновлює дамп (pg_restore) у чисту БД та перевіряє кількість рядків після відновлення.
// Запуск: npm run db:restore [-- path/to/file.dump] [--target=myproject_restore]
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { Client } = require('pg');
require('dotenv').config();

const DUMPS_DIR = path.join(__dirname, '..', 'db', 'backup', 'dumps');
const isProd = process.env.NODE_ENV === 'production';
const baseUrl = process.env.DATABASE_MIGRATOR_URL || process.env.DATABASE_URL || (isProd ? '' : 'postgres://postgres:postgres@localhost:5433/myproject');
if (!baseUrl) {
    throw new Error('DATABASE_MIGRATOR_URL or DATABASE_URL must be set in production');
}
const isCloudDb = baseUrl && !baseUrl.includes('localhost') && !baseUrl.includes('127.0.0.1');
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

const EXPECTED_VIEWS = [
    'order_totals',
    'cart_summary',
    'admin_stats_overview',
    'admin_stats_category_sales',
];

const EXPECTED_FUNCTIONS = [
    'product_reviews_history',
    'check_and_reserve_stock',
    'update_product_discount',
    'delete_user_account',
    'audit_orders',
    'enforce_order_status_transition',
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

    const metaFile = `${dumpFile}.meta.json`;
    const expectedCounts = fs.existsSync(metaFile)
        ? JSON.parse(fs.readFileSync(metaFile, 'utf8')).counts || null
        : null;

    let hasMismatch = false;
    const comparison = {};
    for (const tbl of TABLES) {
        const after = counts[tbl];
        const before = expectedCounts ? expectedCounts[tbl] : undefined;
        const match = expectedCounts ? before === after : after !== null;
        if (!match) hasMismatch = true;
        comparison[tbl] = expectedCounts
            ? { before, after, match: match ? 'OK' : 'MISMATCH' }
            : { after, status: after !== null ? 'OK' : 'MISSING' };
    }
    console.table(comparison);

    console.log(`4. Перевірка наявності views та функцій у "${targetDb}"...`);
    const checkClient = new Client({ connectionString: targetUrl.toString(), ssl });
    await checkClient.connect();
    try {
        const { rows: viewRows } = await checkClient.query(
            `SELECT viewname FROM pg_views WHERE schemaname = 'public' AND viewname = ANY($1::text[])`,
            [EXPECTED_VIEWS]
        );
        const foundViews = new Set(viewRows.map(r => r.viewname));
        const missingViews = EXPECTED_VIEWS.filter(v => !foundViews.has(v));

        const { rows: fnRows } = await checkClient.query(
            `SELECT DISTINCT p.proname
             FROM pg_proc p
             JOIN pg_namespace n ON n.oid = p.pronamespace
             WHERE n.nspname = 'public' AND p.proname = ANY($1::text[])`,
            [EXPECTED_FUNCTIONS]
        );
        const foundFns = new Set(fnRows.map(r => r.proname));
        const missingFns = EXPECTED_FUNCTIONS.filter(f => !foundFns.has(f));

        if (missingViews.length) {
            console.error('Відсутні views після відновлення:', missingViews.join(', '));
            hasMismatch = true;
        }
        if (missingFns.length) {
            console.error('Відсутні функції після відновлення:', missingFns.join(', '));
            hasMismatch = true;
        }
        if (!missingViews.length && !missingFns.length) {
            console.log(`Views (${EXPECTED_VIEWS.length}) та функції (${EXPECTED_FUNCTIONS.length}) перевірено — усе на місці.`);
        }
    } finally {
        await checkClient.end();
    }

    if (result.status !== 0 || hasMismatch) {
        console.error('Перевірка відновлення виявила помилки або розбіжності!');
        process.exit(1);
    }

    console.log('Відновлення та верифікація пройшли успішно.');
})().catch((err) => {
    console.error('Restore failed:', err.message);
    process.exit(1);
});
